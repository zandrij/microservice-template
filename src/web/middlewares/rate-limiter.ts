import { FastifyRequest, FastifyReply } from "fastify";
import { redis } from "../../infra/cache/redis.js";
import { env } from "../../config/env.js";

const WINDOW_SECONDS = env.RATE_LIMIT_WINDOW_MINUTES * 60;
const MAX_ATTEMPTS = env.RATE_LIMIT_MAX;

/**
 * Rate limiter middleware using Redis with atomic SET NX + INCR.
 * Avoids the race condition of a two-step INCR + EXPIRE approach.
 */
export async function rateLimiterByIp(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const key = `rate_limit:ip:${request.ip}`;
  const result = await incrementAndCheck(key);

  if (!result.allowed) {
    reply.status(429).send({
      success: false,
      error: "TOO_MANY_REQUESTS",
      message: `Rate limit exceeded. Try again in ${result.retryAfter}s.`,
      retryAfter: result.retryAfter,
    });
    return;
  }

  reply.header("X-RateLimit-Limit", MAX_ATTEMPTS);
  reply.header("X-RateLimit-Remaining", result.remaining);
  reply.header("X-RateLimit-Reset", result.resetAt);
}

async function incrementAndCheck(key: string): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfter?: number;
  resetAt?: number;
}> {
  // SET key 0 EX window NX: atomic — only sets if key doesn't exist yet
  await redis.set(key, 0, "EX", WINDOW_SECONDS, "NX");
  const current = await redis.incr(key);
  const ttl = await redis.ttl(key);
  const remaining = Math.max(0, MAX_ATTEMPTS - current);

  if (current > MAX_ATTEMPTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: ttl > 0 ? ttl : WINDOW_SECONDS,
      resetAt: Math.floor(Date.now() / 1000) + (ttl > 0 ? ttl : WINDOW_SECONDS),
    };
  }

  return {
    allowed: true,
    remaining,
    resetAt: Math.floor(Date.now() / 1000) + (ttl > 0 ? ttl : WINDOW_SECONDS),
  };
}

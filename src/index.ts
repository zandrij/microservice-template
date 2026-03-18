import Fastify from "fastify";
import cors from "@fastify/cors";
import crypto from "crypto";
import { sql } from "drizzle-orm";
import { env } from "./config/env.js";
import { db } from "./infra/db/index.js";
import { redis } from "./infra/cache/redis.js";
import { DrizzleItemRepository } from "./infra/repositories/item.repository.impl.js";
import { CreateItem } from "./core/use-cases/create-item.js";
import { GetItems } from "./core/use-cases/get-items.js";
import { itemRoutes } from "./web/routes/item.routes.js";

async function bootstrap() {
  // ─── DI: Instantiate everything here ─────────────────────────────────────
  // Add your repos, adapters, and use-cases below.
  const itemRepo = new DrizzleItemRepository(db);
  const createItem = new CreateItem(itemRepo);
  const getItems = new GetItems(itemRepo);

  const fastify = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug",
      transport:
        env.NODE_ENV === "development"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
    trustProxy: true,
    bodyLimit: 1_048_576, // 1MB
    genReqId: () => crypto.randomUUID(),
  });

  // ─── CORS ─────────────────────────────────────────────────────────────────
  await fastify.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    credentials: true,
  });

  // ─── Security headers ─────────────────────────────────────────────────────
  fastify.addHook("onSend", async (_request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("X-XSS-Protection", "0");
    reply.header("X-DNS-Prefetch-Control", "off");
    reply.header("X-Permitted-Cross-Domain-Policies", "none");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    if (env.NODE_ENV === "production") {
      reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
  });

  // ─── Request-ID propagation ───────────────────────────────────────────────
  fastify.addHook("onRequest", async (request, reply) => {
    const requestId = (request.headers["x-request-id"] as string) || request.id;
    reply.header("X-Request-Id", requestId);
  });

  // ─── Global error handler ─────────────────────────────────────────────────
  fastify.setErrorHandler((error, request, reply) => {
    const err = error as Error & { statusCode?: number };
    request.log.error(err, "Unhandled error");
    reply.status(err.statusCode ?? 500).send({
      success: false,
      error: "INTERNAL_ERROR",
      message: env.NODE_ENV === "production" ? "An unexpected error occurred" : err.message,
      ...(env.NODE_ENV !== "production" && { stack: err.stack }),
    });
  });

  // ─── Health check ─────────────────────────────────────────────────────────
  fastify.get("/health", async () => {
    const checks: Record<string, string> = {};
    try { await db.execute(sql`SELECT 1`); checks.postgres = "ok"; } catch { checks.postgres = "error"; }
    try { await redis.ping(); checks.redis = "ok"; } catch { checks.redis = "error"; }
    const allOk = Object.values(checks).every((v) => v === "ok");
    return { status: allOk ? "ok" : "degraded", timestamp: new Date().toISOString(), uptime: process.uptime(), checks };
  });

  // ─── Routes — pass deps as plugin options ─────────────────────────────────
  await fastify.register(itemRoutes, {
    prefix: "/api/v1",
    createItem,
    getItems,
  });

  // ─── Redis ────────────────────────────────────────────────────────────────
  await redis.connect();

  // ─── Graceful shutdown ────────────────────────────────────────────────────
  const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];
  for (const signal of signals) {
    process.on(signal, async () => {
      fastify.log.info(`Received ${signal}, shutting down gracefully...`);
      await fastify.close();
      await redis.quit();
      process.exit(0);
    });
  }

  // ─── Start server ─────────────────────────────────────────────────────────
  try {
    const address = await fastify.listen({ port: env.PORT, host: env.HOST });
    fastify.log.info(`🚀 Server running at ${address}`);
    fastify.log.info(`📋 Environment: ${env.NODE_ENV}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

bootstrap();

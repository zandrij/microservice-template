import { FastifyRequest, FastifyReply } from "fastify";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";

export interface JwtPayload {
  sub: string;   // userId
  phone: string; // from microservice-auth
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends FastifyRequest {
  user: JwtPayload;
}

/**
 * Verifies the JWT access token issued by microservice-auth.
 * Both services share the same JWT_ACCESS_SECRET.
 */
export async function jwtAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    reply.status(401).send({
      success: false,
      error: "UNAUTHORIZED",
      message: "Missing or invalid Authorization header",
    });
    return;
  }

  const token = authHeader.substring(7);

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    (request as AuthenticatedRequest).user = payload;
  } catch {
    reply.status(401).send({
      success: false,
      error: "INVALID_TOKEN",
      message: "Access token is invalid or expired",
    });
  }
}

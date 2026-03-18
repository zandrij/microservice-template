import { FastifyInstance, FastifyRequest, FastifyReply, FastifyPluginOptions } from "fastify";
import { jwtAuthMiddleware, AuthenticatedRequest } from "../middlewares/jwt-auth.js";
import { rateLimiterByIp } from "../middlewares/rate-limiter.js";
import { createItemSchema, paginationSchema } from "../schemas/item.schemas.js";
import { CreateItem } from "../../core/use-cases/create-item.js";
import { GetItems } from "../../core/use-cases/get-items.js";

// ─── Dependency injection types ───────────────────────────────────────────────
export interface ItemRouteDeps extends FastifyPluginOptions {
  createItem: CreateItem;
  getItems: GetItems;
}

export async function itemRoutes(fastify: FastifyInstance, opts: ItemRouteDeps): Promise<void> {
  const { createItem, getItems } = opts;

  // ─── GET /items ────────────────────────────────────────────────────────────
  fastify.get(
    "/items",
    { preHandler: [jwtAuthMiddleware] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const queryParsed = paginationSchema.safeParse(request.query);
        if (!queryParsed.success) {
          return reply.status(400).send({
            success: false,
            error: "VALIDATION_ERROR",
            details: queryParsed.error.flatten().fieldErrors,
          });
        }

        const { limit, offset } = queryParsed.data;
        const items = await getItems.execute({ limit, offset });

        return reply.status(200).send({
          success: true,
          data: items,
          pagination: { limit, offset },
        });
      } catch (error) {
        fastify.log.error(error, "Error in GET /items");
        return reply.status(500).send({ success: false, error: "INTERNAL_ERROR", message: "An unexpected error occurred" });
      }
    },
  );

  // ─── POST /items ───────────────────────────────────────────────────────────
  fastify.post(
    "/items",
    { preHandler: [rateLimiterByIp] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const parsed = createItemSchema.safeParse(request.body);
        if (!parsed.success) {
          return reply.status(400).send({
            success: false,
            error: "VALIDATION_ERROR",
            details: parsed.error.flatten().fieldErrors,
          });
        }

        const item = await createItem.execute(parsed.data);
        return reply.status(201).send({ success: true, data: item });
      } catch (error) {
        const err = error as Error;
        fastify.log.error(err, "Error in POST /items");

        const errorMap: Record<string, { status: number; message: string }> = {
          ITEM_NAME_REQUIRED: { status: 400, message: "Item name is required" },
        };

        const mapped = errorMap[err.message];
        if (mapped) {
          return reply.status(mapped.status).send({ success: false, error: err.message, message: mapped.message });
        }

        return reply.status(500).send({ success: false, error: "INTERNAL_ERROR", message: "An unexpected error occurred" });
      }
    },
  );
}

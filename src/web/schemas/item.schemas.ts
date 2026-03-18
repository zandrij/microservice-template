import { z } from "zod";

// ─── Pagination (reusable) ────────────────────────────────────────────────────
export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

// ─── Item schemas ─────────────────────────────────────────────────────────────
export const createItemSchema = z.object({
  name: z.string().min(1, "name is required").max(255),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;

import { eq } from "drizzle-orm";
import { Database } from "../db/index.js";
import { items } from "../db/schema.js";
import { IItemRepository, PaginationOpts } from "../../core/domain/item.repository.js";
import { Item, CreateItemInput } from "../../core/domain/item.entity.js";

export class DrizzleItemRepository implements IItemRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Item | null> {
    const result = await this.db
      .select()
      .from(items)
      .where(eq(items.id, id))
      .limit(1);

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async findAll(pagination?: PaginationOpts): Promise<Item[]> {
    const limit = pagination?.limit ?? 20;
    const offset = pagination?.offset ?? 0;

    const result = await this.db
      .select()
      .from(items)
      .limit(limit)
      .offset(offset);

    return result.map((r) => this.toDomain(r));
  }

  async create(input: CreateItemInput): Promise<Item> {
    const result = await this.db
      .insert(items)
      .values({ name: input.name })
      .returning();

    return this.toDomain(result[0]);
  }

  async update(id: string, data: Partial<Item>): Promise<Item | null> {
    const result = await this.db
      .update(items)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(items.id, id))
      .returning();

    return result[0] ? this.toDomain(result[0]) : null;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(items).where(eq(items.id, id));
  }

  private toDomain(record: typeof items.$inferSelect): Item {
    return {
      id: record.id,
      name: record.name,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}

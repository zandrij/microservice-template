import { Item, CreateItemInput } from "./item.entity.js";

export interface PaginationOpts {
  limit: number;
  offset: number;
}

export interface IItemRepository {
  findById(id: string): Promise<Item | null>;
  findAll(pagination?: PaginationOpts): Promise<Item[]>;
  create(input: CreateItemInput): Promise<Item>;
  update(id: string, data: Partial<Item>): Promise<Item | null>;
  delete(id: string): Promise<void>;
}

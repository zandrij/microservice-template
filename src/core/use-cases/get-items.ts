import { IItemRepository, PaginationOpts } from "../domain/item.repository.js";
import { Item } from "../domain/item.entity.js";

export interface GetItemsInput {
  limit?: number;
  offset?: number;
}

export class GetItems {
  constructor(private readonly itemRepo: IItemRepository) {}

  async execute(input: GetItemsInput): Promise<Item[]> {
    const opts: PaginationOpts = {
      limit: Math.min(input.limit ?? 20, 100),
      offset: input.offset ?? 0,
    };
    return this.itemRepo.findAll(opts);
  }
}

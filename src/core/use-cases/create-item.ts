import { IItemRepository } from "../domain/item.repository.js";
import { Item, CreateItemInput } from "../domain/item.entity.js";

export interface CreateItemOutput extends Item {}

export class CreateItem {
  constructor(private readonly itemRepo: IItemRepository) {}

  async execute(input: CreateItemInput): Promise<CreateItemOutput> {
    if (!input.name.trim()) {
      throw new Error("ITEM_NAME_REQUIRED");
    }

    return this.itemRepo.create(input);
  }
}

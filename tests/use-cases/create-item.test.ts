import { describe, it, expect, vi } from "vitest";
import { CreateItem } from "../../src/core/use-cases/create-item.js";
import type { IItemRepository } from "../../src/core/domain/item.repository.js";
import type { Item } from "../../src/core/domain/item.entity.js";

// ─── Fixture ─────────────────────────────────────────────────────────────────

const mockItem: Item = {
  id: "item-uuid-1",
  name: "Test Item",
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeRepo(overrides: Partial<IItemRepository> = {}): IItemRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(mockItem),
    update: vi.fn().mockResolvedValue(mockItem),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("CreateItem", () => {
  it("creates an item and returns it", async () => {
    const repo = makeRepo();
    const useCase = new CreateItem(repo);

    const result = await useCase.execute({ name: "Test Item" });

    expect(result.id).toBe(mockItem.id);
    expect(result.name).toBe("Test Item");
    expect(repo.create).toHaveBeenCalledWith({ name: "Test Item" });
  });

  it("throws ITEM_NAME_REQUIRED when name is empty", async () => {
    const useCase = new CreateItem(makeRepo());
    await expect(useCase.execute({ name: "   " })).rejects.toThrow("ITEM_NAME_REQUIRED");
  });

  it("throws ITEM_NAME_REQUIRED when name is an empty string", async () => {
    const useCase = new CreateItem(makeRepo());
    await expect(useCase.execute({ name: "" })).rejects.toThrow("ITEM_NAME_REQUIRED");
  });
});

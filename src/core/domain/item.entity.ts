// ─── Example Entity ───────────────────────────────────────────────────────────
// Replace with your actual domain entity

export interface Item {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateItemInput = Pick<Item, "name">;

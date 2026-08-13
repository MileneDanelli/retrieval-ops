import type { documents } from "@/infrastructure/database/schema";

export type Document = typeof documents.$inferSelect;

export type NewDocument = Pick<
  typeof documents.$inferInsert,
  "name" | "mimeType" | "size" | "storageKey"
>;

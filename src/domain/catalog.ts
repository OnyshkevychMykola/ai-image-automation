import { z } from "zod";

const TYPE_ID = /^[a-zA-Z0-9._-]+$/;

export const catalogTypeSchema = z.object({
  id: z.string().regex(TYPE_ID, "id must be a safe directory name"),
  prompt: z.string().min(1),
  fields: z.array(z.string().min(1)).default(["notes"]),
  defaults: z.record(z.string(), z.string()).default({}),
});

export type CatalogType = z.infer<typeof catalogTypeSchema>;

export function parseCatalogType(input: unknown): CatalogType {
  return catalogTypeSchema.parse(input);
}

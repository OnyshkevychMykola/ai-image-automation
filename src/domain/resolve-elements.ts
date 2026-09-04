import type { CatalogType } from "./catalog.ts";

export type ElementRow = { id: string; description: string; isCatalog: boolean };
export type ResolvedElement = { id: string; description: string };

export function resolveElements(rows: ElementRow[], catalog: CatalogType[]): ResolvedElement[] {
  if (rows.length === 0) {
    throw new Error("No elements provided.");
  }

  return rows.map((row) => {
    const id = row.id.trim();
    if (!id) {
      throw new Error("Element id is required.");
    }

    if (!row.isCatalog) {
      const description = row.description.trim();
      if (!description) {
        throw new Error(`New element "${id}" needs a description.`);
      }
      return { id, description };
    }

    const entry = catalog.find((candidate) => candidate.id === id);
    if (!entry) {
      throw new Error(`Unknown catalog id "${id}".`);
    }
    const refinement = row.description.trim();
    return { id, description: refinement ? `${entry.prompt}, ${refinement}` : entry.prompt };
  });
}

import type { CatalogType } from "./catalog.ts";

export type ShorthandElement = { id: string; description: string };

function levenshtein(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist = Array.from({ length: rows }, (_, i) => [i, ...new Array(cols - 1).fill(0)]);
  for (let j = 1; j < cols; j++) dist[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost);
    }
  }
  return dist[rows - 1][cols - 1];
}

function closestCatalogId(id: string, catalog: CatalogType[]): string | undefined {
  let best: { id: string; distance: number } | undefined;
  for (const entry of catalog) {
    const distance = levenshtein(id, entry.id);
    if (!best || distance < best.distance) best = { id: entry.id, distance };
  }
  if (best && best.distance <= Math.max(2, Math.ceil(id.length / 3))) return best.id;
  return undefined;
}

function unknownCatalogIdError(id: string, catalog: CatalogType[]): Error {
  const suggestion = closestCatalogId(id, catalog);
  const available = catalog.length ? catalog.map((entry) => entry.id).join(", ") : "(catalog is empty)";
  const hint = suggestion ? `Did you mean "${suggestion}"? ` : "";
  return new Error(
    `Unknown catalog id "${id}". ${hint}Available: ${available}. ` +
      `To generate it anyway as a one-off, write "+${id}:description".`,
  );
}

export function parseElementShorthand(text: string, catalog: CatalogType[]): ShorthandElement[] {
  const tokens = text
    .split(";")
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) {
    throw new Error("No elements provided. Use catalog-id or catalog-id:refinement, separated by ';'.");
  }

  return tokens.map((token) => {
    const isNew = token.startsWith("+");
    const body = isNew ? token.slice(1) : token;
    const colonIndex = body.indexOf(":");
    const id = (colonIndex === -1 ? body : body.slice(0, colonIndex)).trim();
    const refinement = colonIndex === -1 ? "" : body.slice(colonIndex + 1).trim();

    if (!id) {
      throw new Error(`Empty element id in "${token}".`);
    }

    if (isNew) {
      if (!refinement) {
        throw new Error(`New element "+${id}" needs a description after ':', e.g. "+${id}:description".`);
      }
      return { id, description: refinement };
    }

    const entry = catalog.find((candidate) => candidate.id === id);
    if (!entry) {
      throw unknownCatalogIdError(id, catalog);
    }
    return { id, description: refinement ? `${entry.prompt}, ${refinement}` : entry.prompt };
  });
}

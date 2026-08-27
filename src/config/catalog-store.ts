import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseCatalogType, type CatalogType } from "../domain/catalog.ts";

export async function listCatalogTypes(catalogDir: string): Promise<CatalogType[]> {
  if (!existsSync(catalogDir)) return [];
  const entries = await readdir(catalogDir, { withFileTypes: true });
  const types: CatalogType[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const file = path.join(catalogDir, entry.name, "type.json");
    if (!existsSync(file)) continue;
    types.push(parseCatalogType(JSON.parse(await readFile(file, "utf8"))));
  }
  return types.sort((a, b) => a.id.localeCompare(b.id));
}

export async function saveCatalogType(
  catalogDir: string,
  type: CatalogType,
  referencePngPath?: string,
): Promise<string> {
  const parsed = parseCatalogType(type);
  const dir = path.join(catalogDir, parsed.id);
  await mkdir(dir, { recursive: true });
  const typePath = path.join(dir, "type.json");
  await writeFile(typePath, JSON.stringify(parsed, null, 2), "utf8");
  if (referencePngPath) {
    await copyFile(referencePngPath, path.join(dir, "reference.png"));
  }
  return typePath;
}

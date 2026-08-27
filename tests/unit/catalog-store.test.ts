import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { saveCatalogType, listCatalogTypes } from "../../src/config/catalog-store.ts";

describe("catalog-store", () => {
  const temps: string[] = [];

  afterEach(async () => {
    await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("writes type.json under catalog/<id>", async () => {
    const catalogDir = await mkdtemp(path.join(tmpdir(), "catalog-"));
    temps.push(catalogDir);
    await saveCatalogType(catalogDir, {
      id: "gift-box",
      prompt: "a single gift box",
      fields: ["color", "notes"],
      defaults: {},
    });
    const types = await listCatalogTypes(catalogDir);
    expect(types).toHaveLength(1);
    expect(types[0]?.id).toBe("gift-box");
    const raw = JSON.parse(await readFile(path.join(catalogDir, "gift-box", "type.json"), "utf8"));
    expect(raw.prompt).toBe("a single gift box");
  });

  it("copies an optional reference PNG next to type.json", async () => {
    const catalogDir = await mkdtemp(path.join(tmpdir(), "catalog-"));
    temps.push(catalogDir);
    const pngPath = path.join(catalogDir, "src.png");
    await mkdir(catalogDir, { recursive: true });
    await (await import("node:fs/promises")).writeFile(pngPath, Buffer.from([137, 80, 78, 71]));
    await saveCatalogType(
      catalogDir,
      { id: "chips", prompt: "poker chips", fields: ["notes"], defaults: {} },
      pngPath,
    );
    const copied = await readFile(path.join(catalogDir, "chips", "reference.png"));
    expect(copied[0]).toBe(137);
  });
});

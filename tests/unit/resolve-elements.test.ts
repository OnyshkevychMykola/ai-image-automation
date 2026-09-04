import { describe, expect, it } from "vitest";
import { resolveElements } from "../../src/domain/resolve-elements.ts";
import type { CatalogType } from "../../src/domain/catalog.ts";

const catalog: CatalogType[] = [
  { id: "padlock-keys", prompt: "a black padlock with two keys", fields: ["notes"], defaults: {} },
  { id: "gift-box", prompt: "a green gift box with a gold ribbon", fields: ["notes"], defaults: {} },
];

describe("resolveElements", () => {
  it("uses the catalog prompt verbatim when a catalog row has no refinement", () => {
    const elements = resolveElements([{ id: "padlock-keys", description: "", isCatalog: true }], catalog);
    expect(elements).toEqual([{ id: "padlock-keys", description: "a black padlock with two keys" }]);
  });

  it("appends the refinement after the catalog prompt", () => {
    const elements = resolveElements(
      [{ id: "padlock-keys", description: "brushed steel finish", isCatalog: true }],
      catalog,
    );
    expect(elements).toEqual([
      { id: "padlock-keys", description: "a black padlock with two keys, brushed steel finish" },
    ]);
  });

  it("uses a custom row's description as-is", () => {
    const elements = resolveElements(
      [{ id: "ribbon-box", description: "teal ribbon with gold trim", isCatalog: false }],
      catalog,
    );
    expect(elements).toEqual([{ id: "ribbon-box", description: "teal ribbon with gold trim" }]);
  });

  it("resolves multiple rows in order", () => {
    const elements = resolveElements(
      [
        { id: "padlock-keys", description: "", isCatalog: true },
        { id: "gift-box", description: "extra large", isCatalog: true },
      ],
      catalog,
    );
    expect(elements).toEqual([
      { id: "padlock-keys", description: "a black padlock with two keys" },
      { id: "gift-box", description: "a green gift box with a gold ribbon, extra large" },
    ]);
  });

  it("rejects a custom row without a description", () => {
    expect(() => resolveElements([{ id: "ribbon-box", description: "", isCatalog: false }], catalog)).toThrow(
      /needs a description/,
    );
  });

  it("rejects a catalog row whose id is not in the catalog", () => {
    expect(() => resolveElements([{ id: "padlok-keys", description: "", isCatalog: true }], catalog)).toThrow(
      /Unknown catalog id "padlok-keys"/,
    );
  });

  it("rejects a row with an empty id", () => {
    expect(() => resolveElements([{ id: "", description: "x", isCatalog: false }], catalog)).toThrow(
      /id is required/,
    );
  });

  it("rejects an empty list of rows", () => {
    expect(() => resolveElements([], catalog)).toThrow(/No elements provided/);
  });
});

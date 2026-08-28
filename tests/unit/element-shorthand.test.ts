import { describe, expect, it } from "vitest";
import { parseElementShorthand } from "../../src/domain/element-shorthand.ts";
import type { CatalogType } from "../../src/domain/catalog.ts";

const catalog: CatalogType[] = [
  { id: "padlock-keys", prompt: "a black padlock with two keys", fields: ["notes"], defaults: {} },
  { id: "gift-box", prompt: "a green gift box with a gold ribbon", fields: ["notes"], defaults: {} },
];

describe("parseElementShorthand", () => {
  it("uses the catalog prompt verbatim for a plain id", () => {
    const elements = parseElementShorthand("padlock-keys", catalog);
    expect(elements).toEqual([{ id: "padlock-keys", description: "a black padlock with two keys" }]);
  });

  it("appends the refinement after the catalog prompt", () => {
    const elements = parseElementShorthand("padlock-keys:brushed steel finish", catalog);
    expect(elements).toEqual([
      { id: "padlock-keys", description: "a black padlock with two keys, brushed steel finish" },
    ]);
  });

  it("splits multiple elements on ';', ignoring stray whitespace and a trailing separator", () => {
    const elements = parseElementShorthand(" padlock-keys ; gift-box:extra large ; ", catalog);
    expect(elements).toEqual([
      { id: "padlock-keys", description: "a black padlock with two keys" },
      { id: "gift-box", description: "a green gift box with a gold ribbon, extra large" },
    ]);
  });

  it("accepts an explicit new element with '+' even when it is not in the catalog", () => {
    const elements = parseElementShorthand("+ribbon-box:teal ribbon with gold trim", catalog);
    expect(elements).toEqual([{ id: "ribbon-box", description: "teal ribbon with gold trim" }]);
  });

  it("rejects a new element marker without a description", () => {
    expect(() => parseElementShorthand("+ribbon-box", catalog)).toThrow(/needs a description/);
  });

  it("fails fast on an unknown catalog id, hinting at the '+' escape hatch", () => {
    expect(() => parseElementShorthand("padlok-keys", catalog)).toThrow(/Unknown catalog id "padlok-keys"/);
    expect(() => parseElementShorthand("padlok-keys", catalog)).toThrow(/\+padlok-keys:description/);
  });

  it("suggests the closest catalog id on a likely typo", () => {
    expect(() => parseElementShorthand("padlock-key", catalog)).toThrow(/Did you mean "padlock-keys"/);
  });

  it("rejects an empty elements string", () => {
    expect(() => parseElementShorthand("", catalog)).toThrow(/No elements provided/);
  });
});

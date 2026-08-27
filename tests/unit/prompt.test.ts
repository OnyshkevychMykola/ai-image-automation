import { describe, expect, it } from "vitest";
import { buildElementPrompt } from "../../src/pipeline/prompt.ts";

describe("buildElementPrompt", () => {
  it("builds a deterministic prompt from template and element fields", () => {
    const prompt = buildElementPrompt({
      description: "a blue 3D shield with floating charts",
      stylePrompt: "clean premium 3D editorial illustration",
      matteColor: "#FFFFFF",
      negativePrompt: "text, letters, logo",
      supportsNegativePrompt: false,
    });

    expect(prompt.positive).toContain("a blue 3D shield with floating charts");
    expect(prompt.positive).toContain("clean premium 3D editorial illustration");
    expect(prompt.positive).toContain("#FFFFFF");
    expect(prompt.positive).toContain("transparent PNG asset");
    expect(prompt.positive).toContain("text, letters, logo");
    expect(prompt.negative).toBeUndefined();
  });

  it("passes negative prompt separately when the provider supports it", () => {
    const prompt = buildElementPrompt({
      description: "a plant",
      stylePrompt: "editorial",
      matteColor: "#FFFFFF",
      negativePrompt: "text, letters",
      supportsNegativePrompt: true,
    });

    expect(prompt.positive).not.toContain("Do not include: text, letters");
    expect(prompt.negative).toBe("text, letters");
  });
});

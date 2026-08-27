import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { composeOutput } from "../../src/imaging/compose-output.ts";
import { createVisualDiff } from "../../src/imaging/visual-diff.ts";
import { pixelAt, readRgba } from "./helpers.ts";

const RED = { r: 255, g: 0, b: 0, alpha: 255 };
const GREEN = { r: 0, g: 255, b: 0, alpha: 255 };
const YELLOW = { r: 255, g: 255, b: 0, alpha: 255 };
const BLUE = { r: 0, g: 0, b: 255, alpha: 255 };

describe("composeOutput", () => {
  it("keeps protected source pixels identical after overlapping elements", async () => {
    const { source, mask, back, front } = await buildOverlapFixtures();

    const result = await composeOutput({
      sourcePng: source,
      protectedMaskPng: mask,
      elements: [
        { id: "back-green", png: back, left: 10, top: 10 },
        { id: "front-yellow", png: front, left: 30, top: 10 },
      ],
    });

    const raw = await readRgba(result.png);
    const sourceRaw = await readRgba(source);
    const maskRaw = await sharp(mask).removeAlpha().raw().toBuffer({ resolveWithObject: true });

    expect(raw.width).toBe(80);
    expect(raw.height).toBe(80);

    for (let y = 0; y < raw.height; y += 1) {
      for (let x = 0; x < raw.width; x += 1) {
        if (maskRaw.data[y * maskRaw.info.width + x] !== 255) continue;
        expect(pixelAt(raw, x, y), `protected pixel ${x},${y}`).toEqual(pixelAt(sourceRaw, x, y));
      }
    }
  });

  it("composites overlapping transparent elements in array order", async () => {
    const { source, mask, back, front } = await buildOverlapFixtures();

    const result = await composeOutput({
      sourcePng: source,
      protectedMaskPng: mask,
      elements: [
        { id: "back-green", png: back, left: 10, top: 10 },
        { id: "front-yellow", png: front, left: 30, top: 10 },
      ],
    });

    const raw = await readRgba(result.png);
    expect(pixelAt(raw, 0, 0)).toEqual(RED);
    expect(pixelAt(raw, 15, 15)).toEqual(GREEN);
    expect(pixelAt(raw, 40, 15)).toEqual(YELLOW);
    expect(pixelAt(raw, 40, 40)).toEqual(BLUE);
  });

  it("writes a visual diff that marks changed pixels", async () => {
    const { source, mask, back, front } = await buildOverlapFixtures();
    const result = await composeOutput({
      sourcePng: source,
      protectedMaskPng: mask,
      elements: [
        { id: "back-green", png: back, left: 10, top: 10 },
        { id: "front-yellow", png: front, left: 30, top: 10 },
      ],
    });

    const diff = await createVisualDiff(result.sourceRaw, result.composedRaw, result.width, result.height);
    const raw = await readRgba(diff);
    expect(pixelAt(raw, 0, 0)).toEqual({ r: 0, g: 0, b: 0, alpha: 255 });
    expect(pixelAt(raw, 40, 40)).toEqual({ r: 0, g: 0, b: 0, alpha: 255 });
    expect(pixelAt(raw, 15, 15).r).toBeGreaterThan(200);
  });
});

async function buildOverlapFixtures() {
  const width = 80;
  const height = 80;
  const source = Buffer.alloc(width * height * 4);
  const mask = Buffer.alloc(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const insideLaptop = x >= 20 && x < 60 && y >= 20 && y < 60;
      if (insideLaptop) {
        source[i] = BLUE.r;
        source[i + 1] = BLUE.g;
        source[i + 2] = BLUE.b;
        source[i + 3] = BLUE.alpha;
        mask[y * width + x] = 255;
      } else {
        source[i] = RED.r;
        source[i + 1] = RED.g;
        source[i + 2] = RED.b;
        source[i + 3] = RED.alpha;
        mask[y * width + x] = 0;
      }
    }
  }

  const sourcePng = await sharp(source, { raw: { width, height, channels: 4 } }).png().toBuffer();
  const maskPng = await sharp(mask, { raw: { width, height, channels: 1 } }).png().toBuffer();
  const back = await solidPng(40, 40, GREEN);
  const front = await solidPng(40, 40, YELLOW);
  return { source: sourcePng, mask: maskPng, back, front };
}

async function solidPng(
  width: number,
  height: number,
  color: { r: number; g: number; b: number; alpha: number },
) {
  return sharp({
    create: { width, height, channels: 4, background: color },
  })
    .png()
    .toBuffer();
}

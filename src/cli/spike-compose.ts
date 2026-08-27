import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { composeOutput } from "../imaging/compose-output.ts";
import { createVisualDiff } from "../imaging/visual-diff.ts";

const WIDTH = 400;
const HEIGHT = 210;
const OUTPUT_DIR = path.resolve("outputs/spike");

async function main() {
  const fixtures = await buildSyntheticFixtures();
  const result = await composeOutput({
    sourcePng: fixtures.sourcePng,
    protectedMaskPng: fixtures.maskPng,
    elements: [
      { id: "back-green", png: fixtures.backPng, left: 40, top: 20 },
      { id: "front-yellow", png: fixtures.frontPng, left: 160, top: 20 },
    ],
  });

  const diffPng = await createVisualDiff(result.sourceRaw, result.composedRaw, result.width, result.height);
  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(path.join(OUTPUT_DIR, "source.png"), fixtures.sourcePng);
  await writeFile(path.join(OUTPUT_DIR, "protected-mask.png"), fixtures.maskPng);
  await writeFile(path.join(OUTPUT_DIR, "element-back.png"), fixtures.backPng);
  await writeFile(path.join(OUTPUT_DIR, "element-front.png"), fixtures.frontPng);
  await writeFile(path.join(OUTPUT_DIR, "final.png"), result.png);
  await writeFile(path.join(OUTPUT_DIR, "diff.png"), diffPng);

  console.log(`Wrote lossless master and visual diff to ${OUTPUT_DIR}`);
}

async function buildSyntheticFixtures() {
  const source = Buffer.alloc(WIDTH * HEIGHT * 4);
  const mask = Buffer.alloc(WIDTH * HEIGHT);
  const laptop = { x: 110, y: 45, width: 180, height: 120 };

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const i = (y * WIDTH + x) * 4;
      const inside =
        x >= laptop.x && x < laptop.x + laptop.width && y >= laptop.y && y < laptop.y + laptop.height;
      source[i] = inside ? 30 : 180;
      source[i + 1] = inside ? 90 : 40;
      source[i + 2] = inside ? 200 : 40;
      source[i + 3] = 255;
      mask[y * WIDTH + x] = inside ? 255 : 0;
    }
  }

  return {
    sourcePng: await sharp(source, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } }).png().toBuffer(),
    maskPng: await sharp(mask, { raw: { width: WIDTH, height: HEIGHT, channels: 1 } }).png().toBuffer(),
    backPng: await solidPng(180, 140, { r: 40, g: 200, b: 80, alpha: 255 }),
    frontPng: await solidPng(180, 140, { r: 240, g: 200, b: 40, alpha: 255 }),
  };
}

async function solidPng(
  width: number,
  height: number,
  background: { r: number; g: number; b: number; alpha: number },
) {
  return sharp({ create: { width, height, channels: 4, background } }).png().toBuffer();
}

await main();

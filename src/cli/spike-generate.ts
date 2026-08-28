import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { loadCloudflareEnv, loadDotEnv, loadRembgEnv } from "../config/env.ts";
import { composeOutput } from "../imaging/compose-output.ts";
import { removeMatteBackground } from "../imaging/matte-remove.ts";
import { createVisualDiff } from "../imaging/visual-diff.ts";
import { buildElementPrompt } from "../pipeline/prompt.ts";
import { CloudflareFluxProvider } from "../providers/cloudflare-flux-provider.ts";
import { LocalRembgProvider } from "../providers/local-rembg-provider.ts";

const WIDTH = 400;
const HEIGHT = 210;
const MATTE = "#808080";
const OUTPUT_DIR = path.resolve("outputs/spike-generate");

async function main() {
  loadDotEnv();
  const env = loadCloudflareEnv();
  const prompt = buildElementPrompt({
    description: "a blue 3D shield with subtle floating analytics charts",
    stylePrompt: "clean premium 3D editorial illustration, soft studio lighting, cohesive blue and violet palette, smooth materials",
    matteColor: MATTE,
    negativePrompt: "text, letters, numbers, words, logo, watermark, laptop, phone, tablet, monitor, UI, screenshot",
    supportsNegativePrompt: false,
  });

  const reusePath = path.join(OUTPUT_DIR, "candidate.jpg");
  const reuse = process.argv.includes("--reuse");
  const candidate = reuse
    ? {
        provider: "cloudflare",
        model: "@cf/black-forest-labs/flux-1-schnell",
        seed: 42,
        bytes: await readFile(reusePath),
        mimeType: "image/jpeg",
        estimatedCostUsd: 0,
        durationMs: 0,
      }
    : (
        await new CloudflareFluxProvider({ accountId: env.accountId, apiToken: env.apiToken }).generate({
          prompt: prompt.positive,
          candidateCount: 1,
          seed: 42,
        })
      )[0];

  const rembg = loadRembgEnv();
  let transparent: Buffer;
  let backgroundRemoval = "rembg";
  try {
    transparent = await new LocalRembgProvider({
      pythonPath: rembg.pythonPath,
      scriptPath: rembg.scriptPath,
      model: rembg.model,
    }).removeBackground(candidate.bytes);
  } catch (error) {
    backgroundRemoval = "matte-key-fallback";
    console.warn(`rembg failed, using matte key: ${error instanceof Error ? error.message : error}`);
    transparent = await removeMatteBackground(candidate.bytes, MATTE);
  }
  const placed = await fitElement(transparent, 340, 200);
  const fixtures = await buildSyntheticSource();
  const result = await composeOutput({
    sourcePng: fixtures.sourcePng,
    protectedMaskPng: fixtures.maskPng,
    elements: [{ id: "shield-cluster", png: placed.png, left: placed.left, top: placed.top }],
  });
  const diffPng = await createVisualDiff(result.sourceRaw, result.composedRaw, result.width, result.height);

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(path.join(OUTPUT_DIR, "prompt.txt"), prompt.positive);
  await writeFile(path.join(OUTPUT_DIR, "candidate.jpg"), candidate.bytes);
  await writeFile(path.join(OUTPUT_DIR, "transparent.png"), transparent);
  await writeFile(path.join(OUTPUT_DIR, "placed.png"), placed.png);
  await writeFile(path.join(OUTPUT_DIR, "source.png"), fixtures.sourcePng);
  await writeFile(path.join(OUTPUT_DIR, "protected-mask.png"), fixtures.maskPng);
  await writeFile(path.join(OUTPUT_DIR, "final.png"), result.png);
  await writeFile(path.join(OUTPUT_DIR, "diff.png"), diffPng);

  console.log(
    JSON.stringify(
      {
        outputDir: OUTPUT_DIR,
        model: candidate.model,
        seed: candidate.seed,
        durationMs: candidate.durationMs,
        estimatedCostUsd: candidate.estimatedCostUsd,
        requestId: candidate.providerRequestId ?? null,
        backgroundRemoval,
      },
      null,
      2,
    ),
  );
}

async function fitElement(png: Buffer, maxWidth: number, maxHeight: number) {
  const resized = await sharp(png)
    .resize({ width: maxWidth, height: maxHeight, fit: "inside" })
    .png()
    .toBuffer();
  const info = await sharp(resized).metadata();
  const width = info.width ?? maxWidth;
  const height = info.height ?? maxHeight;
  return {
    png: resized,
    left: Math.round((WIDTH - width) / 2),
    top: Math.round((HEIGHT - height) / 2),
  };
}

async function buildSyntheticSource() {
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
  };
}

await main();

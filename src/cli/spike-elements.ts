import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { loadCloudflareEnv, loadDotEnv, loadRembgEnv } from "../config/env.ts";
import { removeMatteBackground } from "../imaging/matte-remove.ts";
import { buildElementPrompt } from "../pipeline/prompt.ts";
import { CloudflareFluxProvider } from "../providers/cloudflare-flux-provider.ts";
import { LocalRembgProvider } from "../providers/local-rembg-provider.ts";

const MATTE = "#FFFFFF";
const OUTPUT_DIR = path.resolve("outputs/spike-elements");
const STYLE =
  "glossy premium 3D product icon, smooth studio lighting, clean materials, isolated object, high contrast";
const NEGATIVE =
  "watermark, caption, poster, website UI, laptop, phone, scenery, room, frame, border, blurry";

const ELEMENTS = [
  {
    id: "gift-box",
    description: "a single purple gift box with a bright pink ribbon and bow, three-quarter view, no other objects",
  },
  {
    id: "soccer-ball",
    description: "a single realistic classic black and white soccer ball, studio product shot, no other objects",
  },
  {
    id: "padlock",
    description:
      "a single open padlock with rounded metal body, teal light on the left and warm orange light on the right, no other objects",
  },
];

async function main() {
  loadDotEnv();
  const env = loadCloudflareEnv();
  const rembgEnv = loadRembgEnv();
  const provider = new CloudflareFluxProvider({ accountId: env.accountId, apiToken: env.apiToken });
  const rembg = new LocalRembgProvider({
    pythonPath: rembgEnv.pythonPath,
    scriptPath: rembgEnv.scriptPath,
    model: rembgEnv.model,
  });

  await mkdir(OUTPUT_DIR, { recursive: true });
  const summaries = [];

  for (const element of ELEMENTS) {
    const prompt = buildElementPrompt({
      description: element.description,
      stylePrompt: STYLE,
      matteColor: MATTE,
      negativePrompt: NEGATIVE,
      supportsNegativePrompt: false,
    });
    const [candidate] = await provider.generate({
      prompt: prompt.positive,
      candidateCount: 1,
    });

    let png: Buffer;
    let backgroundRemoval = "rembg";
    try {
      png = await rembg.removeBackground(candidate.bytes);
    } catch (error) {
      backgroundRemoval = "matte-key-fallback";
      console.warn(`rembg failed for ${element.id}: ${error instanceof Error ? error.message : error}`);
      png = await removeMatteBackground(candidate.bytes, MATTE);
    }
    png = await toTransparentPng(png);

    const dir = path.join(OUTPUT_DIR, element.id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "prompt.txt"), prompt.positive);
    await writeFile(path.join(dir, "candidate.jpg"), candidate.bytes);
    await writeFile(path.join(dir, "element.png"), png);

    summaries.push({
      id: element.id,
      path: path.join(dir, "element.png"),
      durationMs: candidate.durationMs,
      estimatedCostUsd: candidate.estimatedCostUsd,
      backgroundRemoval,
      hasAlpha: (await sharp(png).metadata()).hasAlpha === true,
    });
  }

  console.log(JSON.stringify({ outputDir: OUTPUT_DIR, elements: summaries }, null, 2));
}

async function toTransparentPng(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input).ensureAlpha().trim({ threshold: 8 }).png().toBuffer();
  } catch {
    return sharp(input).ensureAlpha().png().toBuffer();
  }
}

await main();

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { ElementJob } from "../domain/job.ts";
import { removeMatteBackground } from "../imaging/matte-remove.ts";
import { toTransparentPng } from "../imaging/png.ts";
import { buildElementPrompt } from "./prompt.ts";
import type { ElementGenerationProvider } from "../providers/generation-provider.ts";
import type { BackgroundRemovalProvider } from "../providers/local-rembg-provider.ts";

export type ProcessElementJobDeps = {
  generation: ElementGenerationProvider;
  rembg: BackgroundRemovalProvider;
  outputRoot?: string;
  onProgress?: (message: string) => void;
};

export async function processElementJob(job: ElementJob, deps: ProcessElementJobDeps) {
  const outputDir = path.resolve(deps.outputRoot ?? "outputs", job.jobId);
  await mkdir(outputDir, { recursive: true });
  const results = [];

  for (const element of job.elements) {
    deps.onProgress?.(`Generating ${element.id}`);
    const prompt = buildElementPrompt({
      description: element.description,
      stylePrompt: job.stylePrompt,
      matteColor: job.matteColor,
      negativePrompt: job.negativePrompt,
      supportsNegativePrompt: false,
    });
    const [candidate] = await deps.generation.generate({
      prompt: prompt.positive,
      candidateCount: 1,
    });

    let png: Buffer;
    let backgroundRemoval = "rembg";
    try {
      png = await deps.rembg.removeBackground(candidate.bytes);
    } catch (error) {
      backgroundRemoval = "matte-key-fallback";
      console.warn(`rembg failed for ${element.id}: ${error instanceof Error ? error.message : error}`);
      png = await removeMatteBackground(candidate.bytes, job.matteColor);
    }
    png = await toTransparentPng(png);

    const dir = path.join(outputDir, element.id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "prompt.txt"), prompt.positive);
    await writeFile(path.join(dir, "candidate.jpg"), candidate.bytes);
    await writeFile(path.join(dir, "element.png"), png);

    results.push({
      id: element.id,
      path: path.join(dir, "element.png"),
      durationMs: candidate.durationMs,
      estimatedCostUsd: candidate.estimatedCostUsd,
      backgroundRemoval,
      hasAlpha: (await sharp(png).metadata()).hasAlpha === true,
    });
    deps.onProgress?.(`Wrote ${element.id} (${backgroundRemoval})`);
  }

  const summary = { jobId: job.jobId, outputDir, elements: results };
  await writeFile(path.join(outputDir, "result.json"), JSON.stringify(summary, null, 2));
  return summary;
}

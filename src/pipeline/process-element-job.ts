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

function outputIdsFor(elements: ElementJob["elements"]): string[] {
  const total = new Map<string, number>();
  for (const element of elements) total.set(element.id, (total.get(element.id) ?? 0) + 1);

  const seen = new Map<string, number>();
  return elements.map((element) => {
    if ((total.get(element.id) ?? 0) <= 1) return element.id;
    const n = (seen.get(element.id) ?? 0) + 1;
    seen.set(element.id, n);
    return `${element.id}-${n}`;
  });
}

export async function processElementJob(job: ElementJob, deps: ProcessElementJobDeps) {
  const outputDir = path.resolve(deps.outputRoot ?? "outputs", job.jobId);
  await mkdir(outputDir, { recursive: true });
  const results = [];
  const outputIds = outputIdsFor(job.elements);

  for (const [index, element] of job.elements.entries()) {
    const outputId = outputIds[index];
    deps.onProgress?.(`Generating ${outputId}`);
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
      console.warn(`rembg failed for ${outputId}: ${error instanceof Error ? error.message : error}`);
      png = await removeMatteBackground(candidate.bytes, job.matteColor);
    }
    png = await toTransparentPng(png);

    const dir = path.join(outputDir, outputId);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "prompt.txt"), prompt.positive);
    await writeFile(path.join(dir, "candidate.jpg"), candidate.bytes);
    await writeFile(path.join(dir, "element.png"), png);

    results.push({
      id: outputId,
      path: path.join(dir, "element.png"),
      durationMs: candidate.durationMs,
      estimatedCostUsd: candidate.estimatedCostUsd,
      backgroundRemoval,
      hasAlpha: (await sharp(png).metadata()).hasAlpha === true,
    });
    deps.onProgress?.(`Wrote ${outputId} (${backgroundRemoval})`);
  }

  const summary = { jobId: job.jobId, outputDir, elements: results };
  await writeFile(path.join(outputDir, "result.json"), JSON.stringify(summary, null, 2));
  return summary;
}

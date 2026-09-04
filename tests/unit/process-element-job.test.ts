import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { processElementJob } from "../../src/pipeline/process-element-job.ts";
import type { ElementJob } from "../../src/domain/job.ts";
import type { ElementGenerationProvider } from "../../src/providers/generation-provider.ts";
import type { BackgroundRemovalProvider } from "../../src/providers/local-rembg-provider.ts";

const baseJob = {
  stylePrompt: "glossy premium 3D product icon",
  negativePrompt: "watermark",
  matteColor: "#808080",
} as const;

async function fakePng(): Promise<Buffer> {
  return sharp({ create: { width: 4, height: 4, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 255 } } })
    .png()
    .toBuffer();
}

function fakeDeps(outputRoot: string): { generation: ElementGenerationProvider; rembg: BackgroundRemovalProvider; outputRoot: string } {
  return {
    outputRoot,
    generation: {
      generate: async () => [
        {
          provider: "fake",
          model: "fake",
          bytes: await fakePng(),
          mimeType: "image/png",
          durationMs: 1,
        },
      ],
    },
    rembg: {
      removeBackground: async (input) => input,
    },
  };
}

describe("processElementJob", () => {
  let outputRoot: string;

  afterEach(async () => {
    if (outputRoot) await rm(outputRoot, { recursive: true, force: true });
  });

  it("keeps a unique element id as the output directory name", async () => {
    outputRoot = await mkdtemp(path.join(tmpdir(), "element-job-"));
    const job: ElementJob = { ...baseJob, jobId: "job-1", elements: [{ id: "lock", description: "a lock" }] };

    const summary = await processElementJob(job, fakeDeps(outputRoot));

    expect(summary.elements.map((e) => e.id)).toEqual(["lock"]);
    const dirs = await readdir(path.join(outputRoot, "job-1"));
    expect(dirs).toContain("lock");
  });

  it("suffixes output directories with -1, -2 when an element id repeats", async () => {
    outputRoot = await mkdtemp(path.join(tmpdir(), "element-job-"));
    const job: ElementJob = {
      ...baseJob,
      jobId: "job-2",
      elements: [
        { id: "key", description: "silver key" },
        { id: "key", description: "gold key" },
      ],
    };

    const summary = await processElementJob(job, fakeDeps(outputRoot));

    expect(summary.elements.map((e) => e.id)).toEqual(["key-1", "key-2"]);
    const dirs = await readdir(path.join(outputRoot, "job-2"));
    expect(dirs.sort()).toEqual(["key-1", "key-2", "result.json"]);
  });
});

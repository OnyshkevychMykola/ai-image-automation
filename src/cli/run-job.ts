import { readFile } from "node:fs/promises";
import { loadCloudflareEnv, loadRembgEnv, layoutFromCwd } from "../config/env.ts";
import { ensureAppDirectories } from "../config/folders.ts";
import type { AppLayout } from "../config/paths.ts";
import { parseElementJob, type ElementJob } from "../domain/job.ts";
import { processElementJob } from "../pipeline/process-element-job.ts";
import { CloudflareFluxProvider } from "../providers/cloudflare-flux-provider.ts";
import { LocalRembgProvider } from "../providers/local-rembg-provider.ts";

export async function runJob(
  job: ElementJob,
  layout: AppLayout = layoutFromCwd(),
  onProgress?: (message: string) => void,
) {
  await ensureAppDirectories(layout);
  const env = loadCloudflareEnv(layout);
  const rembg = loadRembgEnv(layout);
  onProgress?.(`Job ${job.jobId}: ${job.elements.length} element(s)`);
  return processElementJob(job, {
    generation: new CloudflareFluxProvider({ accountId: env.accountId, apiToken: env.apiToken, model: env.model }),
    rembg: new LocalRembgProvider({
      pythonPath: rembg.pythonPath,
      scriptPath: rembg.scriptPath,
      model: rembg.model,
    }),
    outputRoot: layout.outputsDir,
    onProgress,
  });
}

export async function runJobFile(
  jobPath: string,
  layout: AppLayout = layoutFromCwd(),
  onProgress?: (message: string) => void,
) {
  onProgress?.(`Reading ${jobPath}`);
  const job = parseElementJob(JSON.parse(await readFile(jobPath, "utf8")));
  return runJob(job, layout, onProgress);
}

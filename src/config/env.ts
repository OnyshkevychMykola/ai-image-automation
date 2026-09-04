import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { resolveRuntimeLayout } from "./runtime-layout.ts";
import { parseSecrets, type AppSecrets } from "./secrets.ts";
import type { AppLayout } from "./paths.ts";
import type { CloudflareEnv, RembgEnv } from "./env-types.ts";

export type { CloudflareEnv, RembgEnv } from "./env-types.ts";

export function loadDotEnv(filePath = path.resolve(".env")): void {
  let text: string;
  try {
    text = readFileSync(filePath, "utf8");
  } catch {
    return;
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function layoutFromCwd(): AppLayout {
  const appRoot = process.env.ELEMENTGEN_ROOT ? path.resolve(process.env.ELEMENTGEN_ROOT) : path.resolve(".");
  const resourcesDir = process.env.ELEMENTGEN_RESOURCES
    ? path.resolve(process.env.ELEMENTGEN_RESOURCES)
    : path.join(appRoot, "resources");
  return resolveRuntimeLayout({ appRoot, resourcesDir });
}

export function loadSecretsFromLayout(layout: AppLayout): AppSecrets {
  if (existsSync(layout.secretsPath)) {
    try {
      return parseSecrets(JSON.parse(readFileSync(layout.secretsPath, "utf8")));
    } catch {
      // incomplete secrets.json; fall back to .env for CLI
    }
  }
  loadDotEnv(path.join(layout.appRoot, ".env"));
  return parseSecrets({
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID ?? "",
    CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN ?? "",
    REMBG_MODEL: process.env.REMBG_MODEL ?? "isnet-general-use",
    IMAGE_MODEL: process.env.IMAGE_MODEL,
  });
}

export function loadCloudflareEnv(layout: AppLayout = layoutFromCwd()): CloudflareEnv {
  const secrets = loadSecretsFromLayout(layout);
  return { accountId: secrets.accountId, apiToken: secrets.apiToken, model: secrets.imageModel };
}

export function loadRembgEnv(layout: AppLayout = layoutFromCwd()): RembgEnv {
  let model = "isnet-general-use";
  if (existsSync(layout.secretsPath)) {
    try {
      const raw = JSON.parse(readFileSync(layout.secretsPath, "utf8")) as { REMBG_MODEL?: string };
      if (raw.REMBG_MODEL?.trim()) model = raw.REMBG_MODEL.trim();
    } catch {
      model = "isnet-general-use";
    }
  } else {
    loadDotEnv(path.join(layout.appRoot, ".env"));
    model = process.env.REMBG_MODEL?.trim() || "isnet-general-use";
  }
  return {
    pythonPath: process.env.REMBG_PYTHON?.trim() || layout.pythonPath,
    scriptPath: process.env.REMBG_SCRIPT?.trim() || layout.rembgScriptPath,
    model: process.env.REMBG_MODEL?.trim() || model,
  };
}

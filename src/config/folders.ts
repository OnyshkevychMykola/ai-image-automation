import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { AppLayout } from "./paths.ts";
import { DEFAULT_IMAGE_MODEL, parseSecrets, toSecretsFile, type AppSecrets, type SecretsFile } from "./secrets.ts";

function exampleSecretsPath(layout: AppLayout): string | undefined {
  if (existsSync(layout.secretsExamplePath)) return layout.secretsExamplePath;
  const bundled = path.join(layout.resourcesDir, "secrets.example.json");
  if (existsSync(bundled)) return bundled;
  return undefined;
}

export async function ensureAppDirectories(layout: AppLayout): Promise<void> {
  await mkdir(layout.catalogDir, { recursive: true });
  await mkdir(layout.jobsDir, { recursive: true });
  await mkdir(layout.outputsDir, { recursive: true });
  await mkdir(layout.configDir, { recursive: true });
}

export async function ensureSecretsFile(layout: AppLayout): Promise<{ created: boolean }> {
  await ensureAppDirectories(layout);
  if (existsSync(layout.secretsPath)) return { created: false };
  const examplePath = exampleSecretsPath(layout);
  if (examplePath) {
    await copyFile(examplePath, layout.secretsPath);
  } else {
    const blank: SecretsFile = {
      CLOUDFLARE_ACCOUNT_ID: "",
      CLOUDFLARE_API_TOKEN: "",
      REMBG_MODEL: "isnet-general-use",
      IMAGE_MODEL: DEFAULT_IMAGE_MODEL,
    };
    await writeFile(layout.secretsPath, JSON.stringify(blank, null, 2), "utf8");
  }
  return { created: true };
}

export async function readSecretsFile(layout: AppLayout): Promise<SecretsFile> {
  const raw = JSON.parse(await readFile(layout.secretsPath, "utf8")) as SecretsFile;
  return {
    CLOUDFLARE_ACCOUNT_ID: raw.CLOUDFLARE_ACCOUNT_ID ?? "",
    CLOUDFLARE_API_TOKEN: raw.CLOUDFLARE_API_TOKEN ?? "",
    REMBG_MODEL: raw.REMBG_MODEL ?? "isnet-general-use",
    IMAGE_MODEL: raw.IMAGE_MODEL ?? DEFAULT_IMAGE_MODEL,
  };
}

export async function loadAppSecrets(layout: AppLayout): Promise<AppSecrets> {
  return parseSecrets(await readSecretsFile(layout));
}

export async function saveSecretsFile(layout: AppLayout, secrets: AppSecrets): Promise<void> {
  await mkdir(layout.configDir, { recursive: true });
  await writeFile(layout.secretsPath, JSON.stringify(toSecretsFile(secrets), null, 2), "utf8");
}

export async function writeSecretsFile(layout: AppLayout, secrets: SecretsFile): Promise<void> {
  await mkdir(layout.configDir, { recursive: true });
  const file: SecretsFile = {
    CLOUDFLARE_ACCOUNT_ID: secrets.CLOUDFLARE_ACCOUNT_ID ?? "",
    CLOUDFLARE_API_TOKEN: secrets.CLOUDFLARE_API_TOKEN ?? "",
    REMBG_MODEL: secrets.REMBG_MODEL?.trim() || "isnet-general-use",
    IMAGE_MODEL: secrets.IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL,
  };
  await writeFile(layout.secretsPath, JSON.stringify(file, null, 2), "utf8");
}

import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ensureSecretsFile, readSecretsFile, writeSecretsFile } from "../../src/config/folders.ts";
import { resolveAppLayout } from "../../src/config/paths.ts";

describe("ensureSecretsFile", () => {
  const temps: string[] = [];

  afterEach(async () => {
    await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("copies secrets.example.json on first run", async () => {
    const appRoot = await mkdtemp(path.join(tmpdir(), "elementgen-"));
    temps.push(appRoot);
    const resourcesDir = path.join(appRoot, "resources");
    await mkdir(path.join(appRoot, "config"), { recursive: true });
    await mkdir(resourcesDir, { recursive: true });
    await writeFile(
      path.join(appRoot, "config", "secrets.example.json"),
      JSON.stringify({ CLOUDFLARE_ACCOUNT_ID: "", CLOUDFLARE_API_TOKEN: "", REMBG_MODEL: "isnet-general-use" }),
      "utf8",
    );
    const layout = resolveAppLayout({ appRoot, resourcesDir });
    const first = await ensureSecretsFile(layout);
    expect(first.created).toBe(true);
    const raw = JSON.parse(await readFile(layout.secretsPath, "utf8"));
    expect(raw.REMBG_MODEL).toBe("isnet-general-use");
    const second = await ensureSecretsFile(layout);
    expect(second.created).toBe(false);
  });

  it("writes secrets without baking tokens into code", async () => {
    const appRoot = await mkdtemp(path.join(tmpdir(), "elementgen-"));
    temps.push(appRoot);
    const layout = resolveAppLayout({ appRoot, resourcesDir: path.join(appRoot, "resources") });
    await writeSecretsFile(layout, {
      CLOUDFLARE_ACCOUNT_ID: "acc",
      CLOUDFLARE_API_TOKEN: "tok",
      REMBG_MODEL: "isnet-general-use",
    });
    const raw = JSON.parse(await readFile(layout.secretsPath, "utf8"));
    expect(raw.CLOUDFLARE_ACCOUNT_ID).toBe("acc");
  });

  it("defaults IMAGE_MODEL to flux-1-schnell when not set", async () => {
    const appRoot = await mkdtemp(path.join(tmpdir(), "elementgen-"));
    temps.push(appRoot);
    const layout = resolveAppLayout({ appRoot, resourcesDir: path.join(appRoot, "resources") });
    await writeSecretsFile(layout, { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" });
    const secrets = await readSecretsFile(layout);
    expect(secrets.IMAGE_MODEL).toBe("@cf/black-forest-labs/flux-1-schnell");
  });

  it("persists a custom IMAGE_MODEL", async () => {
    const appRoot = await mkdtemp(path.join(tmpdir(), "elementgen-"));
    temps.push(appRoot);
    const layout = resolveAppLayout({ appRoot, resourcesDir: path.join(appRoot, "resources") });
    await writeSecretsFile(layout, {
      CLOUDFLARE_ACCOUNT_ID: "acc",
      CLOUDFLARE_API_TOKEN: "tok",
      IMAGE_MODEL: "@cf/black-forest-labs/flux-2-klein-4b",
    });
    const secrets = await readSecretsFile(layout);
    expect(secrets.IMAGE_MODEL).toBe("@cf/black-forest-labs/flux-2-klein-4b");
  });
});

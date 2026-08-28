import { describe, expect, it } from "vitest";
import { catalogTypeSchema } from "../../src/domain/catalog.ts";
import { resolveAppLayout } from "../../src/config/paths.ts";
import { parseSecrets } from "../../src/config/secrets.ts";
import { rembgProcessEnv } from "../../src/providers/local-rembg-provider.ts";
import path from "node:path";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";

describe("resolveAppLayout", () => {
  it("places writable data under appRoot and rembg under resources", () => {
    const layout = resolveAppLayout({
      appRoot: "C:/app",
      resourcesDir: "C:/app/resources",
    });
    expect(layout.catalogDir).toBe(path.join("C:/app", "catalog"));
    expect(layout.jobsDir).toBe(path.join("C:/app", "jobs"));
    expect(layout.outputsDir).toBe(path.join("C:/app", "outputs"));
    expect(layout.secretsPath).toBe(path.join("C:/app", "config", "secrets.json"));
    expect(layout.pythonPath).toBe(path.join("C:/app/resources", "rembg", "python.exe"));
    expect(layout.rembgScriptPath).toBe(path.join("C:/app/resources", "rembg-cutout.py"));
  });
});

describe("parseSecrets", () => {
  it("reads Cloudflare keys from a secrets file", () => {
    const secrets = parseSecrets({
      CLOUDFLARE_ACCOUNT_ID: "acc",
      CLOUDFLARE_API_TOKEN: "tok",
      REMBG_MODEL: "isnet-general-use",
    });
    expect(secrets.accountId).toBe("acc");
    expect(secrets.apiToken).toBe("tok");
    expect(secrets.rembgModel).toBe("isnet-general-use");
  });

  it("rejects missing tokens", () => {
    expect(() => parseSecrets({ CLOUDFLARE_ACCOUNT_ID: "", CLOUDFLARE_API_TOKEN: "" })).toThrow(/CLOUDFLARE/);
  });
});

describe("catalogTypeSchema", () => {
  it("accepts a catalog type", () => {
    const type = catalogTypeSchema.parse({
      id: "gift-box",
      prompt: "a single gift box",
      fields: ["color", "notes"],
    });
    expect(type.id).toBe("gift-box");
  });
});

describe("rembgProcessEnv", () => {
  it("sets U2NET_HOME when the sidecar model folder exists", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "rembg-home-"));
    try {
      await mkdir(path.join(dir, "isnet-general-use"));
      const env = rembgProcessEnv(path.join(dir, "python.exe"), "isnet-general-use");
      expect(env.U2NET_HOME).toBe(path.join(dir, "isnet-general-use"));
      expect(env.PYTHONHOME).toBeUndefined();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does not set U2NET_HOME when the model folder is missing", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "rembg-home-"));
    try {
      const env = rembgProcessEnv(path.join(dir, "python.exe"), "isnet-general-use");
      expect(env.U2NET_HOME).toBeUndefined();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

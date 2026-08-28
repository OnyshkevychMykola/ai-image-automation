import { z } from "zod";

const secretsSchema = z.object({
  CLOUDFLARE_ACCOUNT_ID: z.string().trim().min(1, "CLOUDFLARE_ACCOUNT_ID is required"),
  CLOUDFLARE_API_TOKEN: z.string().trim().min(1, "CLOUDFLARE_API_TOKEN is required"),
  REMBG_MODEL: z.string().trim().min(1).default("isnet-general-use"),
});

export type AppSecrets = {
  accountId: string;
  apiToken: string;
  rembgModel: string;
};

export type SecretsFile = {
  CLOUDFLARE_ACCOUNT_ID: string;
  CLOUDFLARE_API_TOKEN: string;
  REMBG_MODEL?: string;
};

export function parseSecrets(input: unknown): AppSecrets {
  const parsed = secretsSchema.parse(input);
  return {
    accountId: parsed.CLOUDFLARE_ACCOUNT_ID,
    apiToken: parsed.CLOUDFLARE_API_TOKEN,
    rembgModel: parsed.REMBG_MODEL,
  };
}

export function toSecretsFile(secrets: AppSecrets): SecretsFile {
  return {
    CLOUDFLARE_ACCOUNT_ID: secrets.accountId,
    CLOUDFLARE_API_TOKEN: secrets.apiToken,
    REMBG_MODEL: secrets.rembgModel,
  };
}

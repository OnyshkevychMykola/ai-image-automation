import type { ElementGenerationProvider, ElementGenerationRequest, GeneratedCandidate } from "./generation-provider.ts";

const MODEL = "@cf/black-forest-labs/flux-1-schnell";
const DEFAULT_STEPS = 4;
const COST_PER_TILE_USD = 0.000053;
const COST_PER_STEP_USD = 0.00011;

export type CloudflareFluxConfig = {
  accountId: string;
  apiToken: string;
  timeoutMs?: number;
};

export class CloudflareFluxProvider implements ElementGenerationProvider {
  constructor(private readonly config: CloudflareFluxConfig) {}

  async generate(request: ElementGenerationRequest): Promise<GeneratedCandidate[]> {
    const count = request.candidateCount;
    const candidates: GeneratedCandidate[] = [];
    for (let index = 0; index < count; index += 1) {
      const seed = request.seed === undefined ? undefined : request.seed + index;
      candidates.push(await this.generateOne(request.prompt, seed));
    }
    return candidates;
  }

  private async generateOne(prompt: string, seed?: number): Promise<GeneratedCandidate> {
    const url = `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}/ai/run/${MODEL}`;
    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 60_000);

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, steps: DEFAULT_STEPS }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Cloudflare FLUX request failed (${response.status}): ${redact(body)}`);
    }

    const payload = (await response.json()) as {
      success?: boolean;
      result?: { image?: string };
      image?: string;
      errors?: Array<{ message?: string }>;
    };

    const image = payload.result?.image ?? payload.image;
    if (!image) {
      const message = payload.errors?.[0]?.message ?? "missing image";
      throw new Error(`Cloudflare FLUX response had no image: ${message}`);
    }

    const bytes = Buffer.from(image, "base64");
    return {
      provider: "cloudflare",
      model: MODEL,
      seed,
      bytes,
      mimeType: "image/jpeg",
      estimatedCostUsd: estimateCostUsd(),
      providerRequestId: response.headers?.get("cf-ray") ?? undefined,
      durationMs: Date.now() - started,
    };
  }
}

function estimateCostUsd(): number {
  return 4 * COST_PER_TILE_USD + DEFAULT_STEPS * COST_PER_STEP_USD;
}

function redact(text: string): string {
  return text.replace(/Bearer\s+[^\s"]+/gi, "Bearer [redacted]");
}

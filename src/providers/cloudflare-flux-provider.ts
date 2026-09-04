import type { ElementGenerationProvider, ElementGenerationRequest, GeneratedCandidate } from "./generation-provider.ts";
import { DEFAULT_IMAGE_MODEL } from "../config/secrets.ts";

const KLEIN_4B_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const DEFAULT_STEPS = 4;
const COST_PER_TILE_USD = 0.000053;
const COST_PER_STEP_USD = 0.00011;
const KLEIN_4B_COST_PER_OUTPUT_TILE_USD = 0.000287;

export type CloudflareFluxConfig = {
  accountId: string;
  apiToken: string;
  model?: string;
  timeoutMs?: number;
};

export class CloudflareFluxProvider implements ElementGenerationProvider {
  private readonly model: string;

  constructor(private readonly config: CloudflareFluxConfig) {
    this.model = config.model?.trim() || DEFAULT_IMAGE_MODEL;
  }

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
    const url = `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}/ai/run/${this.model}`;
    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 60_000);

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: this.buildHeaders(),
        body: this.buildBody(prompt, seed),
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
      model: this.model,
      seed,
      bytes,
      mimeType: "image/jpeg",
      estimatedCostUsd: this.estimateCostUsd(),
      providerRequestId: response.headers?.get("cf-ray") ?? undefined,
      durationMs: Date.now() - started,
    };
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.config.apiToken}` };
    if (this.model !== KLEIN_4B_MODEL) headers["Content-Type"] = "application/json";
    return headers;
  }

  private buildBody(prompt: string, seed?: number): BodyInit {
    if (this.model === KLEIN_4B_MODEL) {
      const form = new FormData();
      form.append("prompt", prompt);
      form.append("width", "1024");
      form.append("height", "1024");
      if (seed !== undefined) form.append("seed", String(seed));
      return form;
    }
    return JSON.stringify({ prompt, steps: DEFAULT_STEPS });
  }

  private estimateCostUsd(): number {
    if (this.model === KLEIN_4B_MODEL) return 4 * KLEIN_4B_COST_PER_OUTPUT_TILE_USD;
    return 4 * COST_PER_TILE_USD + DEFAULT_STEPS * COST_PER_STEP_USD;
  }
}

function redact(text: string): string {
  return text.replace(/Bearer\s+[^\s"]+/gi, "Bearer [redacted]");
}

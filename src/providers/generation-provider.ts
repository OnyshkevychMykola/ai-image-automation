export type ElementGenerationRequest = {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  candidateCount: number;
  seed?: number;
};

export type GeneratedCandidate = {
  provider: string;
  model: string;
  seed?: number;
  bytes: Buffer;
  mimeType: string;
  estimatedCostUsd?: number;
  providerRequestId?: string;
  durationMs: number;
};

export interface ElementGenerationProvider {
  generate(request: ElementGenerationRequest): Promise<GeneratedCandidate[]>;
}

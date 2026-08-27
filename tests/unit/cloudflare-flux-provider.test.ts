import { afterEach, describe, expect, it, vi } from "vitest";
import { CloudflareFluxProvider } from "../../src/providers/cloudflare-flux-provider.ts";

describe("CloudflareFluxProvider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts prompt and steps then returns decoded image bytes", async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff]);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, result: { image: jpeg.toString("base64") } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = new CloudflareFluxProvider({
      accountId: "account-1",
      apiToken: "token-1",
    });

    const [candidate] = await provider.generate({
      prompt: "a blue 3D shield on a white background",
      candidateCount: 1,
      seed: 42,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/account-1/ai/run/@cf/black-forest-labs/flux-1-schnell",
    );
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer token-1");
    expect(JSON.parse(init.body)).toEqual({
      prompt: "a blue 3D shield on a white background",
      steps: 4,
    });
    expect(candidate.provider).toBe("cloudflare");
    expect(candidate.model).toBe("@cf/black-forest-labs/flux-1-schnell");
    expect(candidate.seed).toBe(42);
    expect(candidate.mimeType).toBe("image/jpeg");
    expect(candidate.bytes.equals(jpeg)).toBe(true);
  });

  it("issues one request per candidate when the provider cannot batch", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, result: { image: Buffer.from("x").toString("base64") } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = new CloudflareFluxProvider({ accountId: "a", apiToken: "t" });
    const candidates = await provider.generate({ prompt: "shield", candidateCount: 2 });

    expect(candidates).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws on a non-success API response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => "unauthorized",
      }),
    );

    const provider = new CloudflareFluxProvider({ accountId: "a", apiToken: "t" });
    await expect(provider.generate({ prompt: "shield", candidateCount: 1 })).rejects.toThrow(/401/);
  });
});

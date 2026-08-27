import sharp from "sharp";

export async function removeMatteBackground(input: Buffer, matteColor: string, tolerance = 28): Promise<Buffer> {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const matte = sampleCornerMatte(data, info.width, info.height) ?? parseHexColor(matteColor);
  const maxDelta = tolerance * tolerance * 3;

  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - matte.r;
    const dg = data[i + 1] - matte.g;
    const db = data[i + 2] - matte.b;
    if (dr * dr + dg * dg + db * db <= maxDelta) {
      data[i + 3] = 0;
    }
  }

  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

function sampleCornerMatte(
  data: Buffer,
  width: number,
  height: number,
): { r: number; g: number; b: number } | null {
  const points = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ] as const;
  const samples = points.map(([x, y]) => {
    const i = (y * width + x) * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2] };
  });
  const avg = {
    r: Math.round(samples.reduce((sum, s) => sum + s.r, 0) / samples.length),
    g: Math.round(samples.reduce((sum, s) => sum + s.g, 0) / samples.length),
    b: Math.round(samples.reduce((sum, s) => sum + s.b, 0) / samples.length),
  };
  const spread = samples.reduce((max, s) => {
    const d = (s.r - avg.r) ** 2 + (s.g - avg.g) ** 2 + (s.b - avg.b) ** 2;
    return Math.max(max, d);
  }, 0);
  return spread > 40 * 40 * 3 ? null : avg;
}

function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace("#", "").trim();
  if (value.length !== 6) throw new Error(`Unsupported matte color: ${hex}`);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

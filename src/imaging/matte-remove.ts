import sharp from "sharp";

export async function removeMatteBackground(input: Buffer, matteColor: string, tolerance = 28): Promise<Buffer> {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const matte = sampleCornerMatte(data, width, height) ?? parseHexColor(matteColor);
  const maxDelta = tolerance * tolerance * 3;

  const matchesMatte = (pixelIndex: number) => {
    const i = pixelIndex * 4;
    const dr = data[i] - matte.r;
    const dg = data[i + 1] - matte.g;
    const db = data[i + 2] - matte.b;
    return dr * dr + dg * dg + db * db <= maxDelta;
  };

  // Only clear matte-colored pixels reachable from the border. A global color-distance
  // pass would also punch holes through matte-colored details inside the subject
  // (e.g. bright highlights or light-colored parts) even though they never touch the background.
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];

  const enqueue = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p] || !matchesMatte(p)) return;
    visited[p] = 1;
    queue.push(p);
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (queue.length > 0) {
    const p = queue.pop() as number;
    const x = p % width;
    const y = (p - x) / width;
    data[p * 4 + 3] = 0;
    if (x > 0) enqueue(x - 1, y);
    if (x < width - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < height - 1) enqueue(x, y + 1);
  }

  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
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

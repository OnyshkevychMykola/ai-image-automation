import sharp from "sharp";

export async function createVisualDiff(
  sourceRaw: Buffer,
  composedRaw: Buffer,
  width: number,
  height: number,
): Promise<Buffer> {
  const diff = Buffer.alloc(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    const si = i * 4;
    const unchanged =
      sourceRaw[si] === composedRaw[si] &&
      sourceRaw[si + 1] === composedRaw[si + 1] &&
      sourceRaw[si + 2] === composedRaw[si + 2] &&
      sourceRaw[si + 3] === composedRaw[si + 3];

    diff[si] = unchanged ? 0 : 255;
    diff[si + 1] = 0;
    diff[si + 2] = 0;
    diff[si + 3] = 255;
  }

  return sharp(diff, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

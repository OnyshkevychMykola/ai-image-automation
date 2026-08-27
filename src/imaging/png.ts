import sharp from "sharp";

export async function toTransparentPng(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input).ensureAlpha().trim({ threshold: 8 }).png().toBuffer();
  } catch {
    return sharp(input).ensureAlpha().png().toBuffer();
  }
}

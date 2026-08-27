import sharp from "sharp";

export type RgbaPixel = { r: number; g: number; b: number; alpha: number };

export async function readRgba(png: Buffer) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export function pixelAt(image: { data: Buffer; width: number }, x: number, y: number): RgbaPixel {
  const i = (y * image.width + x) * 4;
  return {
    r: image.data[i],
    g: image.data[i + 1],
    b: image.data[i + 2],
    alpha: image.data[i + 3],
  };
}

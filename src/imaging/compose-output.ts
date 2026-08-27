import sharp from "sharp";

export type PlacedElement = {
  id: string;
  png: Buffer;
  left: number;
  top: number;
};

export type ComposeInput = {
  sourcePng: Buffer;
  protectedMaskPng: Buffer;
  elements: PlacedElement[];
};

export type ComposeResult = {
  png: Buffer;
  width: number;
  height: number;
  sourceRaw: Buffer;
  composedRaw: Buffer;
};

export async function composeOutput(input: ComposeInput): Promise<ComposeResult> {
  const source = await sharp(input.sourcePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const mask = await loadMask(input.protectedMaskPng);

  if (source.info.width !== mask.width || source.info.height !== mask.height) {
    throw new Error(
      `Source ${source.info.width}x${source.info.height} and mask ${mask.width}x${mask.height} must match`,
    );
  }

  const composed = await sharp(input.sourcePng)
    .ensureAlpha()
    .composite(input.elements.map((element) => ({ input: element.png, left: element.left, top: element.top })))
    .raw()
    .toBuffer({ resolveWithObject: true });

  const restored = restoreProtectedPixels(source.data, composed.data, mask.data);
  const png = await sharp(restored, {
    raw: { width: source.info.width, height: source.info.height, channels: 4 },
  })
    .png()
    .toBuffer();

  return {
    png,
    width: source.info.width,
    height: source.info.height,
    sourceRaw: source.data,
    composedRaw: restored,
  };
}

export function restoreProtectedPixels(sourceRaw: Buffer, composedRaw: Buffer, maskRaw: Buffer): Buffer {
  const restored = Buffer.from(composedRaw);
  const pixelCount = maskRaw.length;

  for (let i = 0; i < pixelCount; i += 1) {
    const m = maskRaw[i];
    if (m === 0) continue;

    const si = i * 4;
    if (m === 255) {
      restored[si] = sourceRaw[si];
      restored[si + 1] = sourceRaw[si + 1];
      restored[si + 2] = sourceRaw[si + 2];
      restored[si + 3] = sourceRaw[si + 3];
      continue;
    }

    const t = m / 255;
    restored[si] = Math.round(sourceRaw[si] * t + composedRaw[si] * (1 - t));
    restored[si + 1] = Math.round(sourceRaw[si + 1] * t + composedRaw[si + 1] * (1 - t));
    restored[si + 2] = Math.round(sourceRaw[si + 2] * t + composedRaw[si + 2] * (1 - t));
    restored[si + 3] = Math.round(sourceRaw[si + 3] * t + composedRaw[si + 3] * (1 - t));
  }

  return restored;
}

async function loadMask(png: Buffer) {
  const image = await sharp(png).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  return { data: image.data, width: image.info.width, height: image.info.height };
}

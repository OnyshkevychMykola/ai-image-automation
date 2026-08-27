import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { removeMatteBackground } from "../../src/imaging/matte-remove.ts";
import { pixelAt, readRgba } from "../visual/helpers.ts";

describe("removeMatteBackground", () => {
  it("makes near-white matte pixels transparent and keeps the subject", async () => {
    const png = await sharp({
      create: {
        width: 20,
        height: 10,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 255 },
      },
    })
      .composite([
        {
          input: await sharp({
            create: {
              width: 8,
              height: 8,
              channels: 4,
              background: { r: 20, g: 90, b: 220, alpha: 255 },
            },
          })
            .png()
            .toBuffer(),
          left: 6,
          top: 1,
        },
      ])
      .png()
      .toBuffer();

    const cutout = await removeMatteBackground(png, "#FFFFFF");
    const raw = await readRgba(cutout);

    expect(pixelAt(raw, 0, 0).alpha).toBe(0);
    expect(pixelAt(raw, 10, 5).alpha).toBe(255);
    expect(pixelAt(raw, 10, 5)).toMatchObject({ r: 20, g: 90, b: 220 });
  });

  it("samples a non-white corner color as the matte", async () => {
    const png = await sharp({
      create: {
        width: 20,
        height: 10,
        channels: 4,
        background: { r: 180, g: 210, b: 240, alpha: 255 },
      },
    })
      .composite([
        {
          input: await sharp({
            create: {
              width: 8,
              height: 8,
              channels: 4,
              background: { r: 20, g: 90, b: 220, alpha: 255 },
            },
          })
            .png()
            .toBuffer(),
          left: 6,
          top: 1,
        },
      ])
      .png()
      .toBuffer();

    const cutout = await removeMatteBackground(png, "#FFFFFF");
    const raw = await readRgba(cutout);
    expect(pixelAt(raw, 0, 0).alpha).toBe(0);
    expect(pixelAt(raw, 10, 5).alpha).toBe(255);
  });
});

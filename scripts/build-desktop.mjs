import { cpSync, mkdirSync, copyFileSync } from "node:fs";
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/desktop/main.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: "dist/desktop/main.cjs",
  external: ["electron", "sharp"],
  sourcemap: true,
});

mkdirSync("dist/desktop/renderer", { recursive: true });
cpSync("src/desktop/renderer", "dist/desktop/renderer", { recursive: true });
copyFileSync("src/desktop/preload.cjs", "dist/desktop/preload.cjs");

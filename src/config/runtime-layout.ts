import { existsSync } from "node:fs";
import path from "node:path";
import { resolveAppLayout, type AppLayout, type PathContext } from "./paths.ts";

export function resolveRuntimeLayout(ctx: PathContext): AppLayout {
  const layout = resolveAppLayout(ctx);
  const bundledPython = layout.pythonPath;
  const bundledScript = layout.rembgScriptPath;
  const devPython = path.join(ctx.appRoot, ".venv-rembg", "Scripts", "python.exe");
  const devScript = path.join(ctx.appRoot, "scripts", "rembg-cutout.py");
  return {
    ...layout,
    pythonPath: existsSync(bundledPython) ? bundledPython : devPython,
    rembgScriptPath: existsSync(bundledScript) ? bundledScript : devScript,
  };
}

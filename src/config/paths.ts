import path from "node:path";

export type PathContext = {
  appRoot: string;
  resourcesDir: string;
};

export type AppLayout = {
  appRoot: string;
  resourcesDir: string;
  catalogDir: string;
  jobsDir: string;
  outputsDir: string;
  configDir: string;
  secretsPath: string;
  secretsExamplePath: string;
  pythonPath: string;
  rembgScriptPath: string;
};

export function resolveAppLayout(ctx: PathContext): AppLayout {
  return {
    appRoot: ctx.appRoot,
    resourcesDir: ctx.resourcesDir,
    catalogDir: path.join(ctx.appRoot, "catalog"),
    jobsDir: path.join(ctx.appRoot, "jobs"),
    outputsDir: path.join(ctx.appRoot, "outputs"),
    configDir: path.join(ctx.appRoot, "config"),
    secretsPath: path.join(ctx.appRoot, "config", "secrets.json"),
    secretsExamplePath: path.join(ctx.appRoot, "config", "secrets.example.json"),
    pythonPath: path.join(ctx.resourcesDir, "rembg", "python.exe"),
    rembgScriptPath: path.join(ctx.resourcesDir, "rembg-cutout.py"),
  };
}

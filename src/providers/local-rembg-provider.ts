import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type BackgroundRemovalProvider = {
  removeBackground(input: Buffer): Promise<Buffer>;
};

export type LocalRembgConfig = {
  pythonPath: string;
  scriptPath: string;
  model: string;
  timeoutMs?: number;
};

export class LocalRembgProvider implements BackgroundRemovalProvider {
  constructor(private readonly config: LocalRembgConfig) {}

  async removeBackground(input: Buffer): Promise<Buffer> {
    const dir = await mkdtemp(path.join(tmpdir(), "rembg-"));
    const inputPath = path.join(dir, "input.bin");
    const outputPath = path.join(dir, "output.png");
    await writeFile(inputPath, input);

    try {
      await this.run(inputPath, outputPath);
      const png = await readFile(outputPath);
      if (png.length === 0) throw new Error("rembg returned an empty file");
      return png;
    } finally {
      await Promise.allSettled([unlink(inputPath), unlink(outputPath)]);
    }
  }

  private run(inputPath: string, outputPath: string): Promise<void> {
    const args = [this.config.scriptPath, this.config.model, inputPath, outputPath];
    return new Promise((resolve, reject) => {
      const child = spawn(this.config.pythonPath, args, {
        windowsHide: true,
        env: rembgProcessEnv(this.config.pythonPath, this.config.model),
      });
      let output = "";
      const append = (chunk: Buffer) => {
        output += chunk.toString();
      };
      child.stdout?.on("data", append);
      child.stderr?.on("data", append);
      const timeout = setTimeout(() => {
        child.kill();
        reject(new Error(`rembg timed out after ${this.config.timeoutMs ?? 180_000}ms: ${output.trim()}`));
      }, this.config.timeoutMs ?? 180_000);
      child.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timeout);
        if (code === 0) {
          resolve();
          return;
        }
        reject(new Error(`rembg exited with code ${code}: ${output.trim()}`));
      });
    });
  }
}

export function rembgProcessEnv(pythonPath: string, model: string): NodeJS.ProcessEnv {
  const env = { ...process.env };
  const pythonHome = path.dirname(pythonPath);
  if (existsSync(path.join(pythonHome, "python312._pth")) || existsSync(path.join(pythonHome, "python313._pth"))) {
    env.PYTHONHOME = pythonHome;
  }
  const modelHome = path.join(pythonHome, model);
  if (existsSync(modelHome)) env.U2NET_HOME = modelHome;
  return env;
}


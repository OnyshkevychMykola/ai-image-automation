import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import path from "node:path";
import { listCatalogTypes, saveCatalogType } from "../config/catalog-store.ts";
import { ensureAppDirectories, ensureSecretsFile, readSecretsFile, writeSecretsFile } from "../config/folders.ts";
import type { AppLayout } from "../config/paths.ts";
import { resolveRuntimeLayout } from "../config/runtime-layout.ts";
import { runJob, runJobFile } from "../cli/run-job.ts";
import { parseCatalogType } from "../domain/catalog.ts";
import { resolveElements, type ElementRow } from "../domain/resolve-elements.ts";
import { parseElementJob } from "../domain/job.ts";

let mainWindow: BrowserWindow | null = null;

function repoRootFromMain(): string {
  return path.resolve(__dirname, "..", "..");
}

function appLayout(): AppLayout {
  const appRoot = app.isPackaged ? path.dirname(app.getPath("exe")) : repoRootFromMain();
  const resourcesDir = app.isPackaged ? process.resourcesPath : path.join(appRoot, "resources");
  return resolveRuntimeLayout({ appRoot, resourcesDir });
}

function sendLog(line: string) {
  mainWindow?.webContents.send("job:log", line);
}

async function appState() {
  const layout = appLayout();
  await ensureAppDirectories(layout);
  const secretsResult = await ensureSecretsFile(layout);
  const secrets = await readSecretsFile(layout);
  const needsSetup = secretsResult.created || !secrets.CLOUDFLARE_ACCOUNT_ID || !secrets.CLOUDFLARE_API_TOKEN;
  return {
    needsSetup,
    secrets,
    catalog: await listCatalogTypes(layout.catalogDir),
    paths: {
      appRoot: layout.appRoot,
      catalogDir: layout.catalogDir,
      jobsDir: layout.jobsDir,
      outputsDir: layout.outputsDir,
      secretsPath: layout.secretsPath,
      pythonPath: layout.pythonPath,
      rembgScriptPath: layout.rembgScriptPath,
    },
  };
}

function registerIpc() {
  ipcMain.handle("app:state", () => appState());

  ipcMain.handle("dialog:openJobJson", async () => {
    const layout = appLayout();
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: "Choose job JSON",
      defaultPath: layout.jobsDir,
      filters: [{ name: "Job JSON", extensions: ["json"] }],
      properties: ["openFile"],
    });
    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  ipcMain.handle("dialog:openPng", async () => {
    const layout = appLayout();
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: "Choose reference PNG",
      defaultPath: layout.catalogDir,
      filters: [{ name: "PNG", extensions: ["png"] }],
      properties: ["openFile"],
    });
    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  ipcMain.handle("job:run", async (_event, jobPath: string) => {
    const layout = appLayout();
    try {
      const summary = await runJobFile(jobPath, layout, (line) => sendLog(line));
      sendLog(`Done. Output: ${summary.outputDir}`);
      return { ok: true, summary };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendLog(`Error: ${message}`);
      return { ok: false, error: message };
    }
  });

  ipcMain.handle("job:runFromElements", async (_event, payload: { jobId: string; elements: ElementRow[] }) => {
    const layout = appLayout();
    try {
      const catalog = await listCatalogTypes(layout.catalogDir);
      const elements = resolveElements(payload.elements, catalog);
      const job = parseElementJob({ jobId: payload.jobId, elements });
      const summary = await runJob(job, layout, (line) => sendLog(line));
      sendLog(`Done. Output: ${summary.outputDir}`);
      return { ok: true, summary };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendLog(`Error: ${message}`);
      return { ok: false, error: message };
    }
  });

  ipcMain.handle("catalog:list", async () => {
    const layout = appLayout();
    return listCatalogTypes(layout.catalogDir);
  });

  ipcMain.handle(
    "catalog:save",
    async (
      _event,
      payload: { id: string; prompt: string; fields: string[]; referencePngPath?: string | null },
    ) => {
      try {
        const layout = appLayout();
        const type = parseCatalogType({
          id: payload.id,
          prompt: payload.prompt,
          fields: payload.fields,
        });
        const typePath = await saveCatalogType(layout.catalogDir, type, payload.referencePngPath ?? undefined);
        return { ok: true, typePath, catalog: await listCatalogTypes(layout.catalogDir) };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  );

  ipcMain.handle(
    "secrets:save",
    async (_event, secrets: { accountId: string; apiToken: string; rembgModel: string; imageModel: string }) => {
      const layout = appLayout();
      await writeSecretsFile(layout, {
        CLOUDFLARE_ACCOUNT_ID: secrets.accountId,
        CLOUDFLARE_API_TOKEN: secrets.apiToken,
        REMBG_MODEL: secrets.rembgModel || "isnet-general-use",
        IMAGE_MODEL: secrets.imageModel,
      });
      return appState();
    },
  );

  ipcMain.handle("shell:openOutputs", async () => {
    const layout = appLayout();
    await ensureAppDirectories(layout);
    return shell.openPath(layout.outputsDir);
  });
}

async function createWindow() {
  const layout = appLayout();
  await ensureAppDirectories(layout);
  await ensureSecretsFile(layout);

  mainWindow = new BrowserWindow({
    width: 880,
    height: 720,
    title: "ElementGen",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  await mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  registerIpc();
  await createWindow();
});

app.on("window-all-closed", () => {
  app.quit();
});

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("elementGen", {
  getState: () => ipcRenderer.invoke("app:state"),
  chooseJobJson: () => ipcRenderer.invoke("dialog:openJobJson"),
  choosePng: () => ipcRenderer.invoke("dialog:openPng"),
  runJob: (jobPath) => ipcRenderer.invoke("job:run", jobPath),
  runJobFromElements: (payload) => ipcRenderer.invoke("job:runFromElements", payload),
  listCatalog: () => ipcRenderer.invoke("catalog:list"),
  saveCatalog: (payload) => ipcRenderer.invoke("catalog:save", payload),
  saveSecrets: (secrets) => ipcRenderer.invoke("secrets:save", secrets),
  openOutputsFolder: () => ipcRenderer.invoke("shell:openOutputs"),
  onJobLog: (callback) => {
    const listener = (_event, line) => callback(line);
    ipcRenderer.on("job:log", listener);
    return () => ipcRenderer.removeListener("job:log", listener);
  },
});

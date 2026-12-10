// Ponte mínima, só para a tela de carregamento (arquivo local). As páginas do site não recebem nada.
const { contextBridge, ipcRenderer } = require("electron");

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("fichasDesktop", {
    onStatus: (cb) => ipcRenderer.on("splash:status", (_e, s) => cb(s)),
    retry: () => ipcRenderer.invoke("splash:retry"),
    openLogs: () => ipcRenderer.invoke("splash:open-logs"),
    quit: () => ipcRenderer.invoke("splash:quit"),
  });
}

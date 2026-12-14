const { ipcRenderer } = require("electron")
ipcRenderer.on("pet-window-port", ({ ports }) => window.postMessage("pet-window-port", location.origin, ports))

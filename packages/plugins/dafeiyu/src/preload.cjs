const { ipcRenderer } = require("electron")

// This isolated window receives only its own layout port.
ipcRenderer.on("pet-window-port", (event) => {
  window.postMessage("pet-window-port", "*", event.ports)
})

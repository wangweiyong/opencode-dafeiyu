import path from "node:path"
import { fileURLToPath } from "node:url"
import { app, BrowserWindow, type BrowserWindowConstructorOptions } from "electron"
import { APP_USER_MODEL_ID } from "../constants"

export function createAppWindow(options: BrowserWindowConstructorOptions) {
  const icons = app.isPackaged
    ? path.join(process.resourcesPath, "icons")
    : fileURLToPath(new URL("../../resources/icons/", import.meta.url))

  if (process.platform !== "win32") return new BrowserWindow({ ...options, icon: path.join(icons, "icon.png") })

  // The shell selects the group icon when the window first appears on the taskbar.
  const icon = path.join(icons, "icon.ico")
  const win = new BrowserWindow({ ...options, icon, show: false })
  win.setAppDetails({ appId: APP_USER_MODEL_ID, appIconPath: icon })

  if (options.show !== false) win.show()

  return win
}

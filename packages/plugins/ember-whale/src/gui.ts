import { Command, Plugin } from "@opencode/plugin/gui"
import artwork from "./whale.svg?raw"

const key = "opencode.desktop.startup-art"
const image = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artwork)

export default Plugin.define({
  os: ["windows", "macos", "linux"],
  i18n: {
    en: { replay: "Replay Ember Whale startup" },
    zh: { replay: "重播「烬鲸」启动动画" },
  },
  setup(ctx) {
    // A cold launch paints before the plugin host connects. Leave only an image for the next launch.
    localStorage.setItem(key, image)
    window.dispatchEvent(new Event(key))
    ctx.add(Command, () => ({
      id: "replay",
      title: ctx.t("replay"),
      run() {
        const dialog = document.createElement("dialog")
        dialog.style.cssText = "margin:0;padding:0;border:0;max-width:none;max-height:none;background:#06090f"
        const art = new Image()
        art.alt = ""
        art.style.cssText = "display:block;width:100vw;height:100dvh;object-fit:contain"
        art.src = image + "#" + performance.now()
        dialog.append(art)
        document.body.append(dialog)
        dialog.showModal()
        const timer = window.setTimeout(() => dialog.close(), 21000)
        dialog.onclick = () => dialog.close()
        dialog.onclose = () => {
          clearTimeout(timer)
          dialog.remove()
        }
      },
    }))
    return () => {
      if (localStorage.getItem(key) === image) localStorage.removeItem(key)
    }
  },
})

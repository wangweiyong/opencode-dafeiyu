import type { MainContext } from "@opencode/plugin/gui/main"
import { BrowserWindow, MessageChannelMain, powerMonitor, screen, type MessagePortMain } from "electron"
import { Option, Schema } from "effect"
import { companionClock, intervals, minute } from "./companion-time"

const Book = Schema.Struct({
  taps: Schema.Number, rounds: Schema.Number, time: Schema.Number, days: Schema.Number, lastDay: Schema.String,
  interval: Schema.Literals(intervals),
  notes: Schema.Array(Schema.Struct({ text: Schema.String, at: Schema.Number })),
})
const decode = Schema.decodeUnknownOption(Schema.Union([
  Schema.Struct({ type: Schema.Literal("ready") }),
  Schema.Struct({ type: Schema.Literal("note"), text: Schema.String }),
  Schema.Struct({ type: Schema.Literal("interval"), value: Schema.Literals(intervals) }),
]))

export function createNotebook(ctx: MainContext, pet: BrowserWindow, url: URL, preload: string,
  busy: () => Promise<boolean>, remind: () => void) {
  const store = ctx.storage.store("notebook", {
    schema: Book, initial: { taps: 0, rounds: 0, days: 0, lastDay: "", time: 0, interval: 60, notes: [] },
  })
  const clock = companionClock(store.value.interval)
  let book: BrowserWindow | undefined
  let port: MessagePortMain | undefined
  const pauses = new Set<"lock" | "sleep">()
  let checking = false

  function saveTime() {
    const time = clock.sample()
    const day = new Date().toDateString()
    if (pauses.size || (!time && day === store.value.lastDay)) return
    store.update((draft) => {
      draft.time += time
      if (draft.lastDay !== day) {
        draft.lastDay = day
        draft.days++
      }
    })
    port?.postMessage(store.value)
  }
  async function checkBreak() {
    if (!clock.due || checking) return
    checking = true
    try {
      const working = await busy()
      if (!pet.isDestroyed() && clock.take(working)) remind()
    } finally {
      checking = false
    }
  }
  function pause(reason: "lock" | "sleep") {
    if (!pauses.size) saveTime()
    pauses.add(reason)
    clock.pause(true)
  }
  function resume(reason: "lock" | "sleep") {
    if (!pauses.delete(reason) || pauses.size) return
    clock.pause(false)
    saveTime()
  }
  const lock = () => pause("lock")
  const suspend = () => pause("sleep")
  const wake = () => resume("sleep")
  const unlock = () => resume("lock")
  powerMonitor.on("lock-screen", lock).on("suspend", suspend).on("resume", wake).on("unlock-screen", unlock)
  saveTime()
  const timer = setInterval(() => {
    saveTime()
    void checkBreak()
  }, minute)
  pet.once("closed", () => {
    clearInterval(timer)
    powerMonitor.off("lock-screen", lock).off("suspend", suspend).off("resume", wake).off("unlock-screen", unlock)
    if (book && !book.isDestroyed()) book.destroy()
    saveTime()
  })

  return {
    checkBreak,
    count(key: "taps" | "rounds") {
      store.update((draft) => { draft[key]++ })
      port?.postMessage(store.value)
    },
    open() {
      if (book && !book.isDestroyed()) {
        if (book.isMinimized()) book.restore()
        book.show()
        book.focus()
        return
      }
      const area = screen.getDisplayMatching(pet.getBounds()).workArea
      const width = Math.min(680, area.width)
      const height = Math.min(490, area.height)
      const win = new BrowserWindow({
        parent: pet, show: false, autoHideMenuBar: true, width, height,
        x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2),
        minWidth: Math.min(330, width), minHeight: Math.min(330, height),
        title: ctx.t("notebook"), backgroundColor: "#f2f4fb",
        webPreferences: { session: pet.webContents.session, preload, sandbox: true, contextIsolation: true, nodeIntegration: false },
      })
      book = win
      win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
      win.webContents.on("will-navigate", (event) => event.preventDefault())
      win.once("closed", () => {
        port?.close()
        port = undefined
        book = undefined
      })
      win.webContents.once("did-finish-load", () => {
        const channel = new MessageChannelMain()
        port = channel.port1
        port.on("message", ({ data }) => {
          const parsed = decode(data)
          if (Option.isNone(parsed)) return
          const action = parsed.value
          if (action.type === "ready") return win.show()
          if (action.type === "interval") {
            saveTime()
            store.update((draft) => { draft.interval = action.value })
            clock.configure(action.value)
          } else {
            const text = action.text.trim()
            if (!text || text.length > 240) return
            store.update((draft) => { draft.notes.unshift({ text, at: Date.now() }) })
          }
          port?.postMessage(store.value)
        })
        port.start()
        win.webContents.postMessage("pet-window-port", null, [channel.port2])
        port.postMessage(store.value)
      })
      void win.loadURL(url.href).catch(() => { if (!win.isDestroyed()) win.destroy() })
    },
  }
}

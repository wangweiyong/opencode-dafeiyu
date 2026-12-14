import { NotebookAction, type createNotebook } from "./notebook"
import { BrowserWindow, MessageChannelMain, type MessagePortMain, screen } from "electron"
import { Option, Schema } from "effect"
import { petAsset } from "./assets"

const Cue = Schema.Struct({
  type: Schema.Literal("hunt-cue"),
  row: Schema.Literals([0, 1, 2, 3]),
  duration: Schema.Finite,
  left: Schema.Boolean,
  thought: Schema.optional(Schema.String),
  form: Schema.optional(
    Schema.Literals([
      "charge",
      "parry",
      "thrust",
      "vault",
      "quick",
      "stagger",
      "home-win",
      "home-dust",
      "cheer",
      "shield",
      "hide",
      "armor",
      "rest",
      "spray",
      "run",
      "slip",
      "retreat",
      "counter",
      "blade",
      "hammer",
      "cannon",
    ]),
  ),
})
const Outfit = Schema.Struct({
  type: Schema.Literal("hunt-outfit"),
  outfit: Schema.Literals(["maid", "horn", "moss", "plume"]),
})
const decode = Schema.decodeUnknownOption(Schema.Union([Cue, Outfit, NotebookAction]))

export function createHuntJournal(
  pet: BrowserWindow,
  preload: string,
  lang: string,
  title: string,
  cue: (event: typeof Cue.Type | typeof Outfit.Type) => void,
  notebook: ReturnType<typeof createNotebook>,
) {
  const area = screen.getDisplayMatching(pet.getBounds()).workArea
  const width = Math.min(1050, area.width)
  const height = Math.min(720, area.height)
  const win = new BrowserWindow({
    parent: pet,
    show: false,
    autoHideMenuBar: true,
    title,
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    minWidth: Math.min(width, 520),
    minHeight: Math.min(height, 420),
    backgroundColor: "#f7f4e8",
    webPreferences: {
      partition: "persist:dafeiyu-hunting-journal",
      preload,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  // A stable local origin keeps the journal and replay database across the pet CLI's changing ports.
  const origin = "https://dafeiyu.invalid"
  const session = win.webContents.session
  session.protocol.handle("https", (request) => {
    const url = new URL(request.url)
    if (url.origin !== origin || request.method !== "GET") return new Response(null, { status: 403 })
    return petAsset(url.pathname)
  })
  session.setPermissionRequestHandler((_contents, _permission, done) => done(false))
  session.setPermissionCheckHandler(() => false)
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  win.webContents.on("will-navigate", (event) => event.preventDefault())
  let journal: MessagePortMain | undefined
  let page = "journal-open"
  win.webContents.on("did-finish-load", () => {
    journal?.close()
    const channel = new MessageChannelMain()
    journal = channel.port1
    channel.port1.on("message", ({ data }) => {
      const parsed = decode(data)
      if (Option.isNone(parsed)) return
      if (parsed.value.type === "note" || parsed.value.type === "interval") return notebook.receive(parsed.value)
      cue(parsed.value)
    })
    channel.port1.start()
    win.webContents.postMessage("pet-window-port", null, [channel.port2])
    notebook.connect(journal)
    if (win.isVisible()) journal.postMessage(page)
  })
  win.on("close", (event) => {
    if (pet.isDestroyed()) return
    event.preventDefault()
    win.hide()
  })
  win.once("closed", () => session.protocol.unhandle("https"))
  const url = new URL("/dafeiyu/pet-hunt.html", origin)
  url.hash = new URLSearchParams({ desktop: "1", lang }).toString()
  const load = () => win.loadURL(url.href).catch(() => undefined)
  void load()
  return {
    open(target: "journal-open" | "notebook-open" = "journal-open") {
      page = target
      if (win.isDestroyed()) return
      if (win.webContents.getURL() !== url.href && !win.webContents.isLoading()) void load()
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      journal?.postMessage(page)
    },
    close() {
      if (!win.isDestroyed()) win.destroy()
    },
  }
}

import type { MainContext } from "@opencode/plugin/gui/main"
import { BrowserWindow, MessageChannelMain, screen, shell } from "electron"
import { Effect, Option, Schema } from "effect"
import { randomBytes } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { dockingEdge, petSize, placePet } from "./pet-layout"
import { createPerch } from "./perch"
import { createNotebook } from "./notebook"
import { createHuntJournal } from "./hunt-journal"
import { i18n } from "./i18n"
import { startServer } from "./server"
import { serveAssets } from "./assets"
import preload from "./preload.cjs?raw"
import { createPetReader, ReaderUpdate } from "./pet-reader"
import { petConfig } from "./pet-config"
import guidedLearning from "../skills/pet-guided-learning/SKILL.md?raw"

const decodeReady = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Struct({ url: Schema.String })))

const decodeLayout = Schema.decodeUnknownOption(
  Schema.Union([
    Schema.Struct({ type: Schema.Literals(["open", "close", "panel-ready", "quit", "notebook", "hunt", "tap", "round", "drop"]) }),
    Schema.Struct({ type: Schema.Literal("attention"), busy: Schema.Boolean, reveal: Schema.Boolean }),
    Schema.Struct({ type: Schema.Literal("perch-settled"), revision: Schema.Int }),
    ReaderUpdate,
    Schema.Struct({ type: Schema.Literal("reader-open"), id: Schema.String }),
    Schema.Struct({
      type: Schema.Literal("drag"),
      x: Schema.Finite,
      y: Schema.Finite,
      grabX: Schema.Finite,
      grabY: Schema.Finite,
    }),
  ]),
)

// The window, stdio lease and temporary files have one scope. Release in reverse order so
// Windows has closed the server's file handles before removing its private directory.
export const run = Effect.fn("Dafeiyu.run")(function* (ctx: MainContext) {
  const [executable, ...args] = ctx.cli.command

  if (!executable) return yield* Effect.fail(new Error("Missing desktop CLI executable"))
  const root = yield* Effect.acquireRelease(
    Effect.tryPromise(() => mkdtemp(path.join(tmpdir(), "opencode-pet-"))),
    (root) => Effect.promise(() => rm(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })),
  )
  const directory = path.join(root, "workspace")
  const skillDirectory = path.join(root, "skills", "pet-guided-learning")
  const routing = path.join(root, "pet-instructions.md")
  const preloadPath = path.join(root, "preload.cjs")
  yield* Effect.tryPromise(async () => {
    await mkdir(directory)
    await mkdir(skillDirectory, { recursive: true })
    await writeFile(path.join(skillDirectory, "SKILL.md"), guidedLearning)
    await writeFile(preloadPath, preload)
    await writeFile(routing, [
      "In the main desktop pet chat, answer simple questions directly and carry out action requests normally.",
      "When the learner asks to understand a process with dependent concepts, or asks for guided practice, load pet-guided-learning. Generate one step including its own labeled SVG diagram and wait for their input. If the skill tool is still starting, begin with [[pet:first]] and a short title on the first line, explain one idea, then draw it in a fenced svg block with viewBox, title and desc. The learning page renders this directly.",
      "In the temporary follow-up window, answer the side question directly. The quoted lesson is context for related questions.",
    ].join("\n"))
  })
  const password = randomBytes(32).toString("base64url")
  const config = yield* Effect.tryPromise(petConfig)
  const child = yield* Effect.acquireRelease(
    Effect.try(() => startServer(executable, args, directory, {
      ...process.env,
      ...config.env,
      OPENCODE_PASSWORD: password,
      OPENCODE_DB: ":memory:",
      OPENCODE_CONFIG: config.file,
      OPENCODE_PTY_HANDOFF: undefined,
      HOME: root,
      USERPROFILE: root,
      TMPDIR: root,
      TEMP: root,
      TMP: root,
      OPENCODE_CONFIG_DIR: path.join(root, "config", "opencode"),
      OPENCODE_CONFIG_PROJECT_DISABLE: "1",
      OPENCODE_DISABLE_CLAUDE_CODE: "1",
      OPENCODE_CONFIG_CONTENT: JSON.stringify({
        skills: [skillDirectory],
        instructions: [routing],
        agents: {
          "pet-followup": {
            mode: "primary",
            hidden: true,
            permissions: [{ action: "skill", resource: "pet-guided-learning", effect: "deny" }],
            system: "Answer the learner’s temporary question directly in their language. Use the supplied topic, lesson excerpt and selection as reference. Stay in this side conversation. Do not load pet-guided-learning or advance the main lesson.",
          },
        },
        experimental: {
          home_memory: false,
          sqlite_fts: false,
          media_blob: false,
          project_overlay: false,
          session_tools: false,
        },
      }),
      XDG_CONFIG_HOME: path.join(root, "config"),
      XDG_DATA_HOME: path.join(root, "data"),
      XDG_CACHE_HOME: path.join(root, "cache"),
      XDG_STATE_HOME: path.join(root, "state"),
    })),
    (child) => Effect.promise(child.close),
  )
  const line = yield* Effect.tryPromise(() => child.ready).pipe(Effect.timeout("30 seconds"))
  const { url } = yield* decodeReady(line)
  const origin = new URL(url).origin
  const bounds = screen.getPrimaryDisplay().workArea

  let layout = placePet({
    x: bounds.x + bounds.width - petSize - 20,
    y: bounds.y + bounds.height - petSize - 20,
  }, bounds, "closed")

  const partition = `opencode-pet-${randomBytes(8).toString("hex")}`

  const win = yield* Effect.acquireRelease(
    Effect.sync(
      () =>
        new BrowserWindow({
          ...layout.bounds,
          show: false,
          frame: false,
          transparent: true,
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          hasShadow: false,
          webPreferences: {
            partition,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            preload: preloadPath,
          },
        }),
    ),
    (win) =>
      Effect.sync(() => {
        if (!win.isDestroyed()) win.destroy()
      }),
  )

  const session = win.webContents.session
  const requests = new AbortController()
  session.protocol.handle("http", serveAssets(origin, password, requests.signal))
  win.once("closed", () => {
    requests.abort()
    session.protocol.unhandle("http")
  })
  session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  session.setPermissionCheckHandler(() => false)

  const page = new URL("/dafeiyu/pet.html", origin)
  const asideURL = new URL("?followup", page).href
  const panelURL = new URL("pet-panel.html", page).href
  let panel: BrowserWindow | undefined
  let panelReady = false

  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url === asideURL && /^pet-aside-msg_[\w-]+$/.test(frameName) && panel) {
      const area = screen.getDisplayMatching(panel.getBounds()).workArea
      const anchor = panel.getBounds()
      const width = Math.min(410, area.width)
      const height = Math.min(420, area.height)
      const left = anchor.x - area.x
      const right = area.x + area.width - anchor.x - anchor.width
      const x = right >= left ? anchor.x + anchor.width + 6 : anchor.x - width - 6

      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          parent: win, show: false, autoHideMenuBar: true, skipTaskbar: true, alwaysOnTop: true,
          x: Math.max(area.x, Math.min(x, area.x + area.width - width)),
          y: Math.max(area.y, Math.min(anchor.y, area.y + area.height - height)),
          width, height, frame: false, transparent: true,
          webPreferences: { partition, sandbox: true, contextIsolation: true, nodeIntegration: false },
        },
      }
    }

    if (url !== panelURL || frameName !== "pet-chat" || panel) return { action: "deny" }

    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        parent: win,
        show: false,
        frame: false,
        transparent: true,
        hasShadow: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        webPreferences: { partition, sandbox: true, contextIsolation: true, nodeIntegration: false },
      },
    }
  })
  win.webContents.on("will-navigate", (event) => event.preventDefault())
  win.webContents.on("content-bounds-updated", (event) => event.preventDefault())
  win.webContents.on("did-finish-load", () => {
    ctx.log.write("info", "Dafeiyu opened", { provider: config.model?.providerID, model: config.model?.id })
    const channel = new MessageChannelMain()
    const perch = createPerch(win, () => layout.bounds, (edge, tucked, revision) => {
      channel.port1.postMessage({ type: "perch", edge: edge ?? "", tucked, revision })
    })
    let petBusy = false
    let reveal = false
    let hostBusy = false
    let polling: Promise<boolean> | undefined
    function refreshHost() {
      polling ??= ctx.client.session.active({ signal: AbortSignal.any([requests.signal, AbortSignal.timeout(3000)]) })
        .then((active) => {
          hostBusy = Object.keys(active).length > 0
          if (!win.isDestroyed()) perch.hold(reveal || hostBusy)
          return hostBusy
        }).catch(() => hostBusy).finally(() => { polling = undefined })
      return polling
    }
    const hostTimer = setInterval(() => { if (perch.docked) void refreshHost() }, 3000)
    const bookURL = new URL("pet-notebook.html", page)
    bookURL.hash = new URLSearchParams({ lang: ctx.t("lang"), labels: JSON.stringify(labels) }).toString()
    const book = createNotebook(ctx, win, bookURL, preloadPath,
      async () => (await refreshHost()) || petBusy,
      () => channel.port1.postMessage({ type: "reminder" }))
    const children = new Set<BrowserWindow>()
    const hunt = createHuntJournal(win, preloadPath, ctx.t("lang"), ctx.t("hunt"), (cue) => channel.port1.postMessage(cue))
    win.webContents.on("did-create-window", (child, details) => {
      children.add(child)
      child.once("closed", () => children.delete(child))
      if (details.url === asideURL) {
        child.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
        child.webContents.on("will-navigate", (event, url) => {
          if (url !== details.url) event.preventDefault()
        })
        child.once("ready-to-show", () => child.show())

        return
      }

      panel = child
      child.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
      child.webContents.on("will-navigate", (event, url) => {
        if (url !== panelURL) event.preventDefault()
      })
      child.webContents.on("content-bounds-updated", (event) => event.preventDefault())
      child.on("close", (event) => {
        // Alt-F4 on the panel dismisses the chat and preserves the draft.
        if (win.isDestroyed()) return
        event.preventDefault()
        child.hide()
        layout = placePet(layout.bounds, screen.getDisplayMatching(layout.bounds).workArea, "closed")
        channel.port1.postMessage({ type: "dismiss" })
      })
    })
    const reader = createPetReader(labels, ctx.t("lang"), (action) => channel.port1.postMessage(action))
    channel.port1.on("message", ({ data }) => {
      const parsed = decodeLayout(data)

      if (Option.isNone(parsed)) return
      const event = parsed.value

      if (event.type === "attention") {
        petBusy = event.busy
        reveal = event.reveal
        perch.hold(reveal || hostBusy)
        void book.checkBreak()
        return
      }
      if (event.type === "perch-settled") return perch.settled(event.revision)
      if (event.type === "hunt") return hunt.open()
      if (event.type === "notebook") return book.open()
      if (event.type === "tap") return book.count("taps")
      if (event.type === "round") return book.count("rounds")
      if (event.type === "quit") return win.close()
      if (event.type === "reader-update") return reader.update(event)

      if (event.type === "reader-open") {
        void reader.url(event.id).then((url) => url ? shell.openExternal(url) : undefined).catch(() => {
          channel.port1.postMessage({ type: "reader-error" })
        })

        return
      }

      if (event.type === "panel-ready") panelReady = true

      const dragging = event.type === "drag"

      const display = dragging
        ? screen.getDisplayNearestPoint({ x: Math.round(event.x), y: Math.round(event.y) })
        : screen.getDisplayMatching(layout.bounds)

      if (dragging && perch.docked) perch.dock(undefined)
      const edge = event.type === "drop" ? dockingEdge(layout.bounds, display.workArea) : undefined
      const snapX = edge === "left" ? display.workArea.x : display.workArea.x + display.workArea.width - layout.bounds.width
      const point = edge ? { x: snapX, y: layout.bounds.y } : dragging ? { x: event.x - event.grabX, y: event.y - event.grabY } : layout.bounds
      const requested = { open: "auto", close: "closed", drag: layout.side, drop: layout.side, "panel-ready": layout.side } as const
      const next = placePet(point, display.workArea, requested[event.type])

      if (dragging && (next.bounds.x !== layout.bounds.x || next.bounds.y !== layout.bounds.y)) {
        win.setBounds(next.bounds)
      }

      const previous = layout.panel
      layout = next
      if (edge) {
        perch.dock(edge)
        void refreshHost()
      }

      if (panel && panelReady) {
        if (next.panel) {
          if (event.type === "panel-ready" || !previous ||
              previous.x !== next.panel.x || previous.y !== next.panel.y ||
              previous.width !== next.panel.width || previous.height !== next.panel.height) {
            panel.setBounds(next.panel)
          }

          if (!panel.isVisible()) {
            panel.show()
            channel.port1.postMessage({ type: "focus-input" })
          }
        } else if (panel.isVisible()) {
          panel.hide()
        }
      }

      channel.port1.postMessage({ side: layout.side })
    })
    channel.port1.start()
    win.webContents.postMessage("pet-window-port", null, [channel.port2])
    channel.port1.postMessage({ side: layout.side })

    const close = () => {
      clearInterval(hostTimer)
      hunt.close()
      for (const child of children) if (!child.isDestroyed()) child.destroy()
      reader.close()
      channel.port1.close()
    }

    win.once("closed", close)
    channel.port1.once("close", () => reader.close())
  })
  win.once("ready-to-show", () => win.showInactive())

  const labels = Object.fromEntries(Object.keys(i18n.en).map((key) => [key, ctx.t(key)]))

  page.hash = new URLSearchParams({
    server: origin,
    motion: ctx.options.motion === "full" ? "full" : "system",
    model: JSON.stringify(config.model ?? null),
    directory,
    lang: ctx.t("lang"),
    labels: JSON.stringify({
      ...labels,
      close: ctx.t("desktop.menu.closeWindow"),
      newSession: ctx.t("desktop.menu.newSession"),
      tooLarge: ctx.t("desktop.picker.error.sizeLimit", { limit: 20 }),
    }),
  }).toString()

  const closed = Effect.callback<void>((resume) => {
    const finish = () => resume(Effect.void)
    win.once("closed", finish)

    return Effect.sync(() => win.off("closed", finish))
  })

  yield* Effect.raceFirst(
    Effect.raceFirst(closed, Effect.promise(() => child.exited)),
    Effect.tryPromise(() => win.loadURL(page.href)).pipe(Effect.andThen(Effect.never)),
  )
}, Effect.scoped)

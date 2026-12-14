import type { MainContext } from "@opencode/plugin/gui/main"
import { BrowserWindow, MessageChannelMain, screen } from "electron"
import { Option, Schema } from "effect"
import { dockingEdge, placePet } from "./layout"
import { createPerch } from "./perch"
import { createNotebook } from "./notebook"
import { createHuntJournal } from "./journal"

const decodeLayout = Schema.decodeUnknownOption(
  Schema.Union([
    Schema.Struct({
      type: Schema.Literals(["open", "close", "panel-ready", "quit", "notebook", "hunt", "tap", "round", "drop"]),
    }),
    Schema.Struct({ type: Schema.Literal("attention"), busy: Schema.Boolean, reveal: Schema.Boolean }),
    Schema.Struct({ type: Schema.Literal("perch-settled"), revision: Schema.Int }),
    Schema.Struct({
      type: Schema.Literal("drag"),
      x: Schema.Finite,
      y: Schema.Finite,
      grabX: Schema.Finite,
      grabY: Schema.Finite,
    }),
  ]),
)

export function attachDesktop(
  ctx: MainContext,
  win: BrowserWindow,
  page: URL,
  preloadPath: string,
  partition: string,
  signal: AbortSignal,
) {
  let layout = placePet(win.getBounds(), screen.getDisplayMatching(win.getBounds()).workArea, "closed")
  const panelURL = new URL("pet-panel.html", page).href
  let panel: BrowserWindow | undefined
  let panelReady = false

  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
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
  win.webContents.once("did-finish-load", () => {
    const channel = new MessageChannelMain()
    const perch = createPerch(
      win,
      () => layout.bounds,
      (edge, tucked, revision) => {
        channel.port1.postMessage({ type: "perch", edge: edge ?? "", tucked, revision })
      },
    )
    let petBusy = false
    let reveal = false
    let hostBusy = false
    let polling: Promise<boolean> | undefined
    function refreshHost() {
      polling ??= ctx.client.session
        .active({ signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) })
        .then((active) => {
          hostBusy = Object.keys(active).length > 0
          if (!win.isDestroyed()) perch.hold(reveal || hostBusy)
          return hostBusy
        })
        .catch(() => hostBusy)
        .finally(() => {
          polling = undefined
        })
      return polling
    }
    const hostTimer = setInterval(() => {
      if (perch.docked) void refreshHost()
    }, 3000)
    const book = createNotebook(
      ctx,
      win,
      async () => (await refreshHost()) || petBusy,
      () => channel.port1.postMessage({ type: "reminder" }),
    )
    const hunt = createHuntJournal(
      win,
      preloadPath,
      ctx.t("lang"),
      ctx.t("hunt"),
      (cue) => channel.port1.postMessage(cue),
      book,
    )
    win.webContents.on("did-create-window", (child) => {
      child.once("closed", () => {
        if (panel === child) {
          panel = undefined
          panelReady = false
        }
      })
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
      if (event.type === "notebook") return hunt.open("notebook-open")
      if (event.type === "tap") return book.count("taps")
      if (event.type === "round") return book.count("rounds")
      if (event.type === "quit") return win.close()
      if (event.type === "panel-ready") panelReady = true

      const dragging = event.type === "drag"

      const display = dragging
        ? screen.getDisplayNearestPoint({ x: Math.round(event.x), y: Math.round(event.y) })
        : screen.getDisplayMatching(layout.bounds)

      if (dragging && perch.docked) perch.dock(undefined)
      const edge = event.type === "drop" ? dockingEdge(layout.bounds, display.workArea) : undefined
      const snapX =
        edge === "left" ? display.workArea.x : display.workArea.x + display.workArea.width - layout.bounds.width
      const point = edge
        ? { x: snapX, y: layout.bounds.y }
        : dragging
          ? { x: event.x - event.grabX, y: event.y - event.grabY }
          : layout.bounds
      const requested = {
        open: "auto",
        close: "closed",
        drag: layout.side,
        drop: layout.side,
        "panel-ready": layout.side,
      } as const
      const next = placePet(point, display.workArea, requested[event.type])

      if ((dragging || edge) && (next.bounds.x !== layout.bounds.x || next.bounds.y !== layout.bounds.y)) {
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
          if (
            event.type === "panel-ready" ||
            !previous ||
            previous.x !== next.panel.x ||
            previous.y !== next.panel.y ||
            previous.width !== next.panel.width ||
            previous.height !== next.panel.height
          ) {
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
      if (panel && !panel.isDestroyed()) panel.destroy()
      channel.port1.close()
    }

    win.once("closed", close)
  })
  win.once("ready-to-show", () => win.showInactive())
}

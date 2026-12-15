import type { MainContext } from "@opencode/plugin/gui/main"
import { BrowserWindow, screen } from "electron"
import { Effect } from "effect"
import { randomBytes } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { petSize, placePet } from "./layout"
import { i18n } from "../i18n"
import { petAsset } from "./assets"
import { attachDesktop } from "./controller"
import { createChatService } from "../chat/service"
import preload from "./preload.cjs?raw"

// The window, stdio lease and temporary files have one scope. Release in reverse order so
// Windows has closed the server's file handles before removing its private directory.
export const run = Effect.fn("Dafeiyu.run")(function* (ctx: MainContext) {
  const root = yield* Effect.acquireRelease(
    Effect.tryPromise(() => mkdtemp(path.join(tmpdir(), "opencode-pet-"))),
    (root) => Effect.promise(() => rm(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })),
  )
  const directory = path.join(root, "workspace")
  const preloadPath = path.join(root, "preload.cjs")
  yield* Effect.tryPromise(async () => {
    await mkdir(directory)
    await writeFile(preloadPath, preload)
  })
  const chat = yield* Effect.acquireRelease(
    Effect.sync(() => createChatService(ctx.cli.command, root, directory)),
    (service) => Effect.promise(() => service.close()),
  )
  const origin = "https://companion.invalid"
  const bounds = screen.getPrimaryDisplay().workArea

  const layout = placePet(
    {
      x: bounds.x + bounds.width - petSize - 20,
      y: bounds.y + bounds.height - petSize - 20,
    },
    bounds,
    "closed",
  )

  const partition = `opencode-pet-${randomBytes(8).toString("hex")}`

  const win = yield* Effect.acquireRelease(
    Effect.sync(
      () =>
        new BrowserWindow({
          ...layout.bounds,
          show: false,
          frame: false,
          transparent: true,
          backgroundColor: "#00000000",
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
  session.protocol.handle("https", (request) => {
    const url = new URL(request.url)
    if (url.origin !== origin) return new Response(null, { status: 403 })
    if (
      (url.pathname.startsWith("/api/") || url.pathname === "/chat-config") &&
      ["GET", "POST"].includes(request.method)
    )
      return chat.handle(request, url).catch(() => new Response(null, { status: 503, statusText: "Chat unavailable" }))
    return request.method === "GET" ? petAsset(url.pathname) : new Response(null, { status: 405 })
  })
  win.once("closed", () => {
    requests.abort()
    session.protocol.unhandle("https")
  })
  session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  session.setPermissionCheckHandler(() => false)

  const page = new URL("/dafeiyu/pet.html", origin)
  attachDesktop(ctx, win, page, preloadPath, partition, requests.signal)
  const labels = Object.fromEntries(Object.keys(i18n.en).map((key) => [key, ctx.t(key)]))

  page.hash = new URLSearchParams({
    motion: ctx.options.motion === "full" ? "full" : "system",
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

  yield* Effect.raceFirst(closed, Effect.tryPromise(() => win.loadURL(page.href)).pipe(Effect.andThen(Effect.never)))
}, Effect.scoped)

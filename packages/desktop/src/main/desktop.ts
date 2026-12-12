import { NodeFileSystem, NodePath, NodeRuntime } from "@effect/platform-node"
import { app } from "electron"
import { Effect, Fiber, Layer } from "effect"
import { Plugins } from "./plugin"
import { Ipc } from "./ipc"
import { DesktopInitialization } from "./lifecycle/desktop-initialization"
import { installContextMenu } from "./lifecycle/environment"
import { ApplicationLifecycle } from "./lifecycle"
import { DesktopLogging } from "./native/logging"
import { BackgroundService } from "./service/background-service"
import { DesktopCli } from "./service/desktop-cli"
import { Shutdown } from "./lifecycle/shutdown"
import { SidecarCredentials } from "./service/sidecar-credentials"
import { marks } from "./lifecycle/marks"

// Everything above has been loaded and evaluated by now; the layers start below.
marks.bundle = Date.now()

const runPet = Effect.gen(function* () {
  const override = process.env.OPENCODE_FLAGS?.split(",")
    .map((flag) => flag.trim())
    .findLast((flag) => flag === "pet_companion" || flag === "-pet_companion")

  if (override === "-pet_companion") return

  if (!override) {
    const service = yield* BackgroundService.Service
    const sidecar = yield* service.connection
    const { OpenCode } = yield* Effect.promise(() => import("@opencode/client"))
    const authorization = SidecarCredentials.authorization(sidecar, sidecar.url)

    const client = OpenCode.make({
      baseUrl: sidecar.url,
      headers: authorization ? { Authorization: authorization } : {},
    })

    const flags = yield* Effect.tryPromise((signal) => client.experimental.flag.get(undefined, { signal }))

    if (!flags.data.pet_companion) return
  }

  const { PetCompanion } = yield* Effect.promise(() => import("./pet"))
  yield* PetCompanion.run
})

const runIpc = Effect.fn("Desktop.runIpc")(function* () {
  const lifecycle = yield* ApplicationLifecycle.Service
  const plugins = yield* Plugins.Service
  marks.layers = Date.now()
  yield* Effect.logInfo("layers ready", { marks })
  const ipc = yield* Ipc.registerIpcHandlers
  // Main GUI plugins start with the window: servers they restore feed the first paint's server
  // list, and menu items they contribute are present at startup. Their heavy modules load lazily on
  // first use.
  yield* Effect.forkScoped(plugins.start)

  if (lifecycle.restoreWindows().length) ipc.installMenu()

  const pet = yield* Effect.forkScoped(
    runPet.pipe(Effect.catch((error) => Effect.logWarning("Desktop pet failed", error))),
  )

  const shutdown = yield* Shutdown.Service
  const unregister = yield* shutdown.add({ stop: Fiber.interrupt(pet), resume: Effect.void })
  yield* Effect.addFinalizer(() => Effect.sync(unregister))
  // The first window's renderer now has its IPC port and is hydrating its stores over it. The crash
  // reporter (spawns a process) and the context menu (a dependency tree) are not worth answering late.
  yield* Effect.sleep("500 millis")
  const logging = yield* DesktopLogging.Service
  yield* logging.startCrashReporter
  yield* installContextMenu
  yield* Effect.callback<void>((resume) => {
    const quit = () => resume(Effect.void)
    app.once("will-quit", quit)

    return Effect.sync(() => app.off("will-quit", quit))
  })
})

runIpc().pipe(
  Effect.provide(Ipc.layer),
  Effect.provide(BackgroundService.layer),
  Effect.provide(DesktopCli.layer),
  Effect.provide(DesktopInitialization.layer),
  Effect.provide(ApplicationLifecycle.layer),
  Effect.provide(Layer.merge(NodeFileSystem.layer, NodePath.layer)),
  Effect.scoped,
  NodeRuntime.runMain,
)

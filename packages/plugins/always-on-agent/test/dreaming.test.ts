import { expect } from "bun:test"
import { rm, stat, utimes } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { Effect, Layer, Schema } from "effect"
import { ChatCompletions } from "../../../ai/src/apis"
import { TestLLM } from "../../../ai/src/testing"
import { languageModel } from "../../../ai/test/lib/model"
import { Agent } from "../../../core/src/agent"
import { Automation } from "../../../core/src/automation"
import { Command } from "../../../core/src/command"
import { AppNodeBuilder } from "../../../core/src/effect/app-node-builder"
import { LayerNodePlatform } from "../../../core/src/effect/app-node-platform"
import { Watcher } from "../../../core/src/filesystem/watcher"
import { Generate } from "../../../core/src/generate"
import { KV } from "../../../core/src/kv"
import { LocationServiceMap } from "../../../core/src/location-service-map"
import { Model } from "../../../core/src/model"
import { PluginHost } from "../../../core/src/plugin/host"
import { Provider } from "../../../core/src/provider"
import { AbsolutePath } from "../../../core/src/schema"
import { Session } from "../../../core/src/session"
import { SessionRunnerModel } from "../../../core/src/session/runner/model"
import { tempGlobalLayer } from "../../../core/test/fixture/global"
import { offlineModels } from "../../../core/test/fixture/models"
import { tmpdirScoped } from "../../../core/test/fixture/tmpdir"
import { testEffect } from "../../../core/test/lib/effect"
import { eventually } from "../../../core/test/lib/eventually"
import { LayerNode } from "../../../util/src/effect/layer-node"
import { Global } from "../../../util/src/global"
import { createTask } from "../task"

const samples = Schema.Struct({
  previous: Schema.Array(Schema.Struct({ ref: Schema.String })),
  samples: Schema.Array(Schema.Struct({ ref: Schema.String, text: Schema.String })),
})
const llm = TestLLM.layer({ fallback: TestLLM.text("Noted.", "reply") })
const it = testEffect(
  Layer.merge(
    llm,
    AppNodeBuilder.build(LayerNode.group([Session.node, LocationServiceMap.node, Automation.node, KV.node]), [
      Global.node.replace(tempGlobalLayer),
      offlineModels,
      LayerNodePlatform.aiClient.replace(llm),
      Watcher.node.replace(Watcher.configured({ enabled: false })),
      SessionRunnerModel.node.replace(
        Layer.succeed(SessionRunnerModel.Service, {
          select: (session) => Effect.fail(new SessionRunnerModel.ModelNotSelectedError({ sessionID: session.id })),
          resolve: () =>
            Effect.succeed(
              SessionRunnerModel.resolved(
                languageModel({
                  id: "memory",
                  provider: "test",
                  api: ChatCompletions.with({ baseURL: "https://example.invalid", metadataKey: "openai" }),
                }),
                {
                  capabilities: { tools: true, input: ["text"], output: ["text"] },
                  cost: [],
                  limit: { context: 100000, output: 16000 },
                },
              ),
            ),
        }),
      ),
      Generate.node.replace(
        Layer.succeed(Generate.Service, {
          text: ({ prompt }) =>
            Effect.sync(() => {
              const input = Schema.decodeUnknownSync(Schema.fromJsonString(samples))(prompt.split("\n").at(-1))
              expect(input.samples.some((sample) => sample.text.includes("out-of-scope"))).toBe(false)
              expect(input.samples.some((sample) => sample.text.includes("secret-marker"))).toBe(false)
              const ordinary = input.samples.find((sample) => sample.text === "Ordinary project preference.")
              if (ordinary)
                return JSON.stringify([
                  { text: "From ordinary project history.", ref: ordinary.ref, quote: ordinary.text },
                ])
              const correction = input.samples.find((sample) => sample.text === "Use pnpm for this project.")
              if (correction)
                return JSON.stringify([
                  {
                    text: "Build with pnpm.",
                    ref: correction.ref,
                    quote: correction.text,
                    supersedes: input.previous.map((item) => item.ref),
                  },
                ])
              if (input.samples.some((sample) => sample.text === "Try an invalid citation."))
                return JSON.stringify([{ text: "Fabricated.", ref: "unknown", quote: "fabricated" }])
              const observed = input.samples.find((sample) => sample.text === "Use Bun for this project.")
              if (!observed) throw new Error("No supported project instruction")
              return JSON.stringify([{ text: "Build with Bun.", ref: observed.ref, quote: observed.text }])
            }),
          decisions: () => Effect.die("unexpected"),
          image: () => Effect.die("unexpected"),
          video: {
            start: () => Effect.die("unexpected"),
            status: () => Effect.die("unexpected"),
            result: () => Effect.die("unexpected"),
            cancel: () => Effect.die("unexpected"),
          },
        }),
      ),
    ]),
  ),
)

it.live(
  "native cron action curates cited memory and isolates tracked and project history across reloads",
  () =>
    Effect.gen(function* () {
      const tmp = yield* tmpdirScoped()
      const location = { directory: AbsolutePath.make(tmp.path) }
      const sessions = yield* Session.Service
      const locations = yield* LocationServiceMap.Service
      const automations = yield* Automation.Service
      const kv = yield* KV.Service
      const model = Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("memory") })
      const settings = { location, agent: Agent.ID.make("build"), model }
      const owner = yield* sessions.create(settings)
      const ordinary = yield* sessions.create(settings)
      const child = yield* sessions.create({ parentID: ordinary.id, agent: settings.agent, model })
      const scheduler = yield* sessions.create({ ...settings, metadata: { alwaysOnMemoryScheduler: true } })
      const elsewhere = yield* tmpdirScoped()
      const other = yield* sessions.create({ ...settings, location: { directory: AbsolutePath.make(elsewhere.path) } })
      const denied = yield* sessions.create({
        ...settings,
        permissions: [{ action: "always_on_dream", resource: "*", effect: "deny" }],
      })
      yield* Effect.promise(() =>
        Bun.write(
          path.join(tmp.path, "opencode.json"),
          JSON.stringify({
            plugins: [{ package: pathToFileURL(path.resolve(import.meta.dir, "..")).href }],
          }),
        ),
      )
      const ready = Effect.gen(function* () {
        const commands = yield* Command.Service
        yield* eventually(commands.get("dream"), Boolean)
      }).pipe(Effect.provide(locations.get(location)))
      const dream = (sessionID: typeof owner.id, text: string) =>
        sessions.command({ sessionID, command: "dream", text })
      yield* locations.invalidate(location)
      yield* ready
      yield* dream(denied.id, "schedule").pipe(Effect.flip)
      expect(yield* automations.list({ directory: tmp.path })).toHaveLength(0)
      yield* dream(owner.id, "schedule")
      yield* dream(owner.id, "schedule")
      const jobs = yield* automations.list({ directory: tmp.path })
      expect(jobs).toHaveLength(1)
      const [job] = jobs
      expect(job.trigger).toMatchObject({ type: "cron", cron: "0 3 * * *" })
      const status = dream(owner.id, "status").pipe(
        Effect.flip,
        Effect.map((error) => error.message),
      )
      const dir = (yield* status).split("文件位置：")[1].split("\n")[0]
      expect(path.basename(dir)).toMatch(/^[a-f0-9]{64}$/)
      expect(path.basename(path.dirname(dir))).toBe("always-on-agent")
      yield* Effect.addFinalizer(() => Effect.promise(() => rm(dir, { recursive: true, force: true })))
      yield* dream(owner.id, "scope project")
      yield* dream(owner.id, "run")
      const firstMemory = path.join(dir, "project-memory.json")
      expect(yield* Effect.promise(() => Bun.file(firstMemory).json())).toEqual({ entries: [], cursors: {} })
      const timestamp = new Date("2024-01-01T00:00:00Z")
      yield* Effect.promise(() => utimes(firstMemory, timestamp, timestamp))
      yield* dream(owner.id, "run")
      expect((yield* Effect.promise(() => stat(firstMemory))).mtimeMs).toBe(timestamp.getTime())
      yield* dream(owner.id, "scope tracked")
      for (const [id, text] of [
        [owner.id, "Use Bun for this project."],
        [owner.id, "password=secret-marker"],
        [ordinary.id, "Ordinary project preference."],
        [child.id, "out-of-scope child"],
        [scheduler.id, "out-of-scope scheduler"],
        [other.id, "out-of-scope other directory"],
      ] as const) {
        yield* sessions.prompt({ sessionID: id, text })
        yield* sessions.wait(id)
      }
      const task = createTask("dream-test", owner.id, "Prepare release", ["Save evidence"])
      yield* PluginHost.storage(kv, "always-on-agent").set("v1/" + JSON.stringify([null, tmp.path]) + "/" + task.id, {
        ...task,
        phase: "complete",
      })
      yield* locations.invalidate(location)
      yield* ready
      yield* dream(owner.id, "note Retain release receipts.")
      expect(yield* Effect.promise(() => Bun.file(path.join(dir, "instructions.md")).text())).toContain(
        "Retain release receipts.",
      )
      const done = yield* automations.runNow(job.id)
      expect({ outcome: done.lastOutcome, error: done.lastOutput }).toEqual({ outcome: "fired", error: undefined })
      expect(yield* status).toContain("Build with Bun.")
      expect(yield* status).toContain(owner.id + "/")
      const file = yield* Effect.promise(() => Bun.file(path.join(dir, "memory.json")).text())
      expect(file).not.toContain("secret-marker")
      yield* locations.invalidate(location)
      yield* ready
      yield* dream(owner.id, "run")
      expect(yield* Effect.promise(() => Bun.file(path.join(dir, "memory.json")).text())).toBe(file)
      yield* sessions.prompt({ sessionID: owner.id, text: "Try an invalid citation." })
      yield* sessions.wait(owner.id)
      expect((yield* dream(owner.id, "run").pipe(Effect.flip)).message).toContain("unsupported reference")
      expect(yield* Effect.promise(() => Bun.file(path.join(dir, "memory.json")).text())).toBe(file)
      yield* sessions.prompt({ sessionID: owner.id, text: "Use pnpm for this project." })
      yield* sessions.wait(owner.id)
      yield* dream(owner.id, "run")
      const corrected = yield* status
      expect(corrected).toContain("Build with pnpm.")
      expect(corrected).not.toContain("Build with Bun.")
      expect(corrected).not.toContain("From ordinary project history.")
      yield* dream(owner.id, "scope project")
      yield* locations.invalidate(location)
      yield* ready
      const broad = yield* automations.runNow(job.id)
      expect(broad.lastOutcome).toBe("fired")
      expect(yield* status).toContain("回顾范围：project")
      expect(yield* status).toContain("From ordinary project history.")
      expect(yield* status).toContain(ordinary.id + "/")
      yield* dream(owner.id, "scope tracked")
      expect(yield* status).toContain("Build with pnpm.")
      expect(yield* status).not.toContain("From ordinary project history.")
      yield* dream(owner.id, "off")
      expect(yield* automations.list({ directory: tmp.path })).toHaveLength(0)
    }),
  20_000, // Real model fixture, two Locations, multiple session drains and native automation runs on Windows.
)

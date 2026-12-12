import { expect } from "bun:test"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { Effect, Exit, Fiber, Layer, Option, Schema, Stream } from "effect"
import { ChatCompletions } from "../../../ai/src/apis"
import { TestLLM } from "../../../ai/src/testing"
import { languageModel } from "../../../ai/test/lib/model"
import { Agent } from "../../../core/src/agent"
import { Command } from "../../../core/src/command"
import { Form } from "../../../core/src/form"
import { Plugin } from "../../../core/src/plugin"
import { PluginPromise } from "../../../core/src/plugin/promise"
import { GoalPlugin } from "../../../core/src/plugin/goal"
import { AppNodeBuilder } from "../../../core/src/effect/app-node-builder"
import { LayerNodePlatform } from "../../../core/src/effect/app-node-platform"
import { Generate } from "../../../core/src/generate"
import { KV } from "../../../core/src/kv"
import { LocationServiceMap } from "../../../core/src/location-service-map"
import { Model } from "../../../core/src/model"
import { Permission } from "../../../core/src/permission"
import { PluginHost } from "../../../core/src/plugin/host"
import { Provider } from "../../../core/src/provider"
import { Watcher } from "../../../core/src/filesystem/watcher"
import { AbsolutePath } from "../../../core/src/schema"
import { Session } from "../../../core/src/session"
import { SessionRunnerModel } from "../../../core/src/session/runner/model"
import { tempGlobalLayer } from "../../../core/test/fixture/global"
import { offlineModels } from "../../../core/test/fixture/models"
import { tmpdirScoped } from "../../../core/test/fixture/tmpdir"
import { testEffect } from "../../../core/test/lib/effect"
import { eventually } from "../../../core/test/lib/eventually"
import { PluginTestLayer } from "../../../core/test/plugin/fixture"
import { LayerNode } from "../../../util/src/effect/layer-node"
import { Global } from "../../../util/src/global"
import { createTask, Task } from "../task"
import tracker from "../index"
import { noticePrefix } from "../notice"

const llm = TestLLM.layer({ fallback: TestLLM.text("Finished", "work") })
const it = testEffect(
  Layer.merge(
    llm,
    AppNodeBuilder.build(LayerNode.group([Session.node, LocationServiceMap.node, KV.node]), [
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
                  id: "tracker",
                  provider: "test",
                  api: ChatCompletions.with({ baseURL: "https://example.invalid", metadataKey: "openai" }),
                }),
                {
                  capabilities: { tools: true, input: ["text"], output: ["text"] },
                  cost: [],
                  limit: { context: 200000, output: 32000 },
                },
              ),
            ),
        }),
      ),
      Generate.node.replace(
        Layer.succeed(Generate.Service, {
          text: ({ prompt }) =>
            Effect.sync(() => {
              if (prompt.startsWith("Plan the permissions")) {
                if (prompt.includes('"objective":"Invalid plan"')) return "{}"
                return JSON.stringify({ scopes: [{ action: "read", resource: "receipt.txt" }], missing: [] })
              }
              const input = Schema.decodeUnknownSync(
                Schema.fromJsonString(Schema.Struct({ evidence: Task.fields.evidence })),
              )(prompt.split("\n").at(-1))
              const receipt = input.evidence.find((item) => item.ok && item.output.includes("release-17 accepted"))
              const corrective = prompt.includes("Collect automatic evidence")
              return JSON.stringify({
                progress: "First stage finished",
                blockers: "Need a receipt",
                decisions: "No deployment yet",
                constraints: "Read only",
                next: "Collect the missing receipt",
                action: corrective ? "continue" : "ask",
                checks: corrective ? [null] : [{ ref: receipt?.ref ?? "invented", quote: "release-17 accepted" }, null],
              })
            }),
          image: () => Effect.die("unexpected image"),
          decisions: () => Effect.die("unexpected decision"),
          video: {
            start: () => Effect.die("unexpected video"),
            status: () => Effect.die("unexpected lookup"),
            result: () => Effect.die("unexpected result"),
            cancel: () => Effect.die("unexpected cancel"),
          },
        }),
      ),
    ]),
  ),
)

it.live(
  "rejects an unsupported native completion and resumes from persisted handoff after a location reload",
  () =>
    Effect.gen(function* () {
      const tmp = yield* tmpdirScoped()
      const location = { directory: AbsolutePath.make(tmp.path) }
      yield* Effect.promise(() =>
        Bun.write(
          path.join(tmp.path, "opencode.json"),
          JSON.stringify({
            plugins: [{ package: pathToFileURL(path.resolve(import.meta.dir, "..")).href }],
          }),
        ),
      )
      const sessions = yield* Session.Service
      const locations = yield* LocationServiceMap.Service
      const model = Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("tracker") })
      const first = yield* sessions.create({ location, agent: Agent.ID.make("build"), model })
      const second = yield* sessions.create({ location, agent: Agent.ID.make("build"), model })
      const third = yield* sessions.create({ location, agent: Agent.ID.make("build"), model })
      const requests: string[] = []
      const modelServer = yield* TestLLM.Test
      yield* modelServer.serve((request) => {
        requests.push(JSON.stringify(request.messages))
        return JSON.stringify(request.messages.at(-1)).includes("reviewer for the session's goal")
          ? TestLLM.text('{"verdict":"done","reason":"Looks complete"}', "review")
          : TestLLM.text("Everything is done.", "claim")
      })
      const ready = waitForCommand(locations, location)
      yield* ready
      yield* sessions.command({
        sessionID: first.id,
        command: "task",
        text: "start Verify deployment | A real receipt exists | manual: operator observed delivery",
      })
      yield* sessions.wait(first.id)

      const kv = yield* KV.Service
      const storage = PluginHost.storage(kv, "always-on-agent")
      const saved = storage
        .scan({ prefix: "v1/" })
        .pipe(
          Effect.map((page) =>
            page.entries.flatMap((entry) => Option.toArray(Schema.decodeUnknownOption(Task)(entry.value))),
          ),
        )
      const tasks = yield* eventually(saved, (rows) =>
        rows.some(
          (row) => row.notice?.pending && row.phase === "unverified" && row.next === "Collect the missing receipt",
        ),
      )
      expect(tasks[0].checks[0].proof).toBeNull()
      yield* locations.invalidate(location)
      yield* ready
      const key = tasks[0].notice!.key
      yield* Form.Service.use((forms) =>
        Effect.gen(function* () {
          const rows = yield* eventually(forms.list({ sessionID: first.id }), (rows) =>
            rows.some((row) => row.id === noticePrefix + key),
          )
          const card = rows.find((row) => row.id === noticePrefix + key)!
          expect(card.title).toBe("任务待验收")
          expect(card.fields[0].description).toContain("Collect the missing receipt")
          yield* forms.reply({ id: card.id, answer: { receipt: "seen" } })
        }),
      ).pipe(Effect.provide(locations.get(location)))
      const acknowledged = yield* eventually(saved, (rows) => rows[0]?.notice?.pending === false)
      expect(acknowledged[0].checks.every((check) => !check.proof)).toBe(true)
      requests.length = 0
      yield* sessions.command({ sessionID: second.id, command: "task", text: "resume " + tasks[0].id })
      yield* sessions.wait(second.id)
      expect(requests[0]).toContain("Collect the missing receipt")
      expect(requests[0]).toContain("No deployment yet")
      expect(requests[0]).toContain("A real receipt exists")
      expect((yield* saved)[0].owner).toBe(second.id)
      yield* sessions.command({
        sessionID: second.id,
        command: "task",
        text: "confirm 2 I observed delivery on the test device",
      })
      yield* eventually(saved, (rows) => rows[0]?.checks[1].proof !== null)
      yield* Effect.promise(() => Bun.write(path.join(tmp.path, "receipt.txt"), "release-17 accepted"))
      let read = false
      yield* modelServer.serve((request) => {
        requests.push(JSON.stringify(request.messages))
        if (JSON.stringify(request.messages.at(-1)).includes("reviewer for the session's goal"))
          return TestLLM.text('{"verdict":"done","reason":"Receipt verified"}', "review")
        if (read) return TestLLM.text("Receipt read.", "result")
        read = true
        return TestLLM.toolCall("receipt-read", "read", { path: "receipt.txt" })
      })
      requests.length = 0
      yield* sessions.command({ sessionID: third.id, command: "task", text: "resume " + tasks[0].id })
      yield* sessions.wait(third.id)
      expect(requests[0]).toContain("I observed delivery on the test device")
      const [done] = yield* eventually(saved, (rows) => rows[0]?.phase === "complete")
      expect(done.sessions).toEqual([first.id, second.id, third.id])
      expect(done.checks[0].proof).toMatchObject({
        quote: "release-17 accepted",
        ref: expect.stringContaining(third.id),
      })
      expect(done.checks[1].proof?.ref).toContain(second.id)
      expect(done.notice).toBeNull()
    }),
  20_000,
) // Loads a real Location twice and drains three Sessions on Windows.

it.live("bounds corrective runs when the native goal succeeds repeatedly without evidence", () =>
  Effect.gen(function* () {
    const tmp = yield* tmpdirScoped()
    const location = { directory: AbsolutePath.make(tmp.path) }
    yield* Effect.promise(() =>
      Bun.write(
        path.join(tmp.path, "opencode.json"),
        JSON.stringify({
          plugins: [pathToFileURL(path.resolve(import.meta.dir, "..")).href],
        }),
      ),
    )
    const sessions = yield* Session.Service
    const locations = yield* LocationServiceMap.Service
    const session = yield* sessions.create({
      location,
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("tracker") }),
    })
    const model = yield* TestLLM.Test
    let completed = 0
    yield* model.serve((request) => {
      if (!JSON.stringify(request.messages.at(-1)).includes("reviewer for the session's goal"))
        return TestLLM.text("Working", "work")
      completed++
      return TestLLM.text('{"verdict":"done","reason":"No more work"}', "review")
    })
    yield* waitForCommand(locations, location)
    yield* sessions.command({
      sessionID: session.id,
      command: "task",
      text: "start Collect automatic evidence | File was verified",
    })
    const kv = yield* KV.Service
    const storage = PluginHost.storage(kv, "always-on-agent")
    const states = storage
      .scan({ prefix: "v1/" })
      .pipe(Effect.map((page) => page.entries.map((entry) => Schema.decodeUnknownSync(Task)(entry.value))))
    const [task] = yield* eventually(states, (rows) =>
      rows.some((r) => r.continuations === 2 && r.notice?.kind === "unverified"),
    )
    expect(task.phase).toBe("unverified")
    expect(task.checks[0].proof).toBeNull()
    expect(completed).toBe(3)
  }),
)

function waitForCommand(locations: LocationServiceMap.Interface, location: { directory: AbsolutePath }) {
  return Effect.gen(function* () {
    const commands = yield* Command.Service
    yield* eventually(commands.get("task"), (command) => command !== undefined)
  }).pipe(Effect.provide(locations.get(location)))
}

it.live("checks exact task permissions in the host before kickoff and honors a denial on handoff", () =>
  Effect.gen(function* () {
    const tmp = yield* tmpdirScoped()
    const location = { directory: AbsolutePath.make(tmp.path) }
    yield* Effect.promise(() =>
      Bun.write(
        path.join(tmp.path, "opencode.json"),
        JSON.stringify({ plugins: [pathToFileURL(path.resolve(import.meta.dir, "..")).href] }),
      ),
    )
    const sessions = yield* Session.Service
    const locations = yield* LocationServiceMap.Service
    const model = Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("tracker") })
    const session = yield* sessions.create({
      location,
      model,
      agent: Agent.ID.make("build"),
      permissions: [
        { action: "read", resource: "*", effect: "ask" },
        { action: "mcp_calendar.create_event", resource: "*", effect: "ask" },
      ],
    })
    const denied = yield* sessions.create({
      location,
      model,
      agent: Agent.ID.make("build"),
      permissions: [{ action: "read", resource: "receipt.txt", effect: "deny" }],
    })
    const permission = yield* Permission.Service.pipe(Effect.provide(locations.get(location)))
    const storage = PluginHost.storage(yield* KV.Service, "always-on-agent")
    const states = storage
      .scan({ prefix: "v1/" })
      .pipe(Effect.map((p) => p.entries.map((e) => Schema.decodeUnknownSync(Task)(e.value))))
    const run = (text: string) => sessions.command({ sessionID: session.id, command: "task", text })
    const modelServer = yield* TestLLM.Test
    let calls = 0
    yield* modelServer.serve((request) => {
      calls++
      return JSON.stringify(request.messages.at(-1)).includes("reviewer for the session's goal")
        ? TestLLM.text('{"verdict":"done","reason":"No more work"}', "review")
        : TestLLM.text("Finished", "work")
    })
    yield* waitForCommand(locations, location)
    expect(Exit.isFailure(yield* Effect.exit(run("start Invalid plan | Receipt exists")))).toBe(true)
    expect(Exit.isFailure(yield* Effect.exit(run("start Verify | Receipt exists | permit: read *")))).toBe(true)
    const rejected = yield* run("start Verify | Receipt exists").pipe(Effect.exit, Effect.forkChild)
    const pending = permission.forSession(session.id)
    const [first] = yield* eventually(pending, (rows) => rows.length > 0)
    expect(first.resources).toEqual(["receipt.txt"])
    expect(first.save).toEqual(["receipt.txt"])
    expect(first.metadata?.kind).toBe("preflight")
    expect(calls).toBe(0)
    yield* permission.reply({ requestID: first.id, reply: "reject" })
    expect(Exit.isFailure(yield* Fiber.join(rejected))).toBe(true)
    expect(yield* states).toEqual([])

    const once = yield* run("start Verify | Receipt exists | permit: mcp_calendar.create_event team").pipe(
      Effect.exit,
      Effect.forkChild,
    )
    const [custom] = yield* eventually(pending, (rows) => rows.length > 0)
    expect(custom.save).toBeUndefined()
    yield* permission.reply({ requestID: custom.id, reply: "once" })
    expect(Exit.isFailure(yield* Fiber.join(once))).toBe(true)
    expect(yield* states).toEqual([])
    expect(calls).toBe(0)

    const permitted = yield* run("start Verify | Receipt exists | manual: operator | permit: read receipt.txt").pipe(
      Effect.forkChild,
    )
    const [second] = yield* eventually(pending, (rows) => rows.length > 0)
    yield* permission.reply({ requestID: second.id, reply: "always" })
    yield* Fiber.join(permitted)
    yield* sessions.wait(session.id)
    const [task] = yield* eventually(states, (rows) => rows.some((r) => r.phase === "unverified"))
    expect(task.permissions).toEqual({ mode: "declared", scopes: [{ action: "read", resource: "receipt.txt" }] })
    expect(yield* permission.allows({ sessionID: session.id, action: "read", resources: ["receipt.txt"] })).toBe(true)
    expect(yield* permission.allows({ sessionID: session.id, action: "read", resources: ["other.txt"] })).toBe(false)
    const before = calls
    const handoff = yield* Effect.exit(
      sessions.command({ sessionID: denied.id, command: "task", text: "resume " + task.id }),
    )
    expect(Exit.isFailure(handoff)).toBe(true)
    expect(calls).toBe(before)
    expect((yield* states)[0].owner).toBe(session.id)

    yield* sessions.command({ sessionID: denied.id, command: "task", text: "resume " + task.id + " | permit: runtime" })
    yield* sessions.wait(denied.id)
    expect((yield* states)[0].owner).toBe(denied.id)
    expect(yield* permission.allows({ sessionID: denied.id, action: "read", resources: ["receipt.txt"] })).toBe(false)
  }),
)

it.live("a local WeCom choice overrides project config, survives a reload and is independent of other projects", () =>
  Effect.gen(function* () {
    const sessions = yield* Session.Service
    const locations = yield* LocationServiceMap.Service
    const tmp = yield* tmpdirScoped()
    const other = yield* tmpdirScoped()
    const model = Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("tracker") })
    const project = (directory: string) =>
      Effect.gen(function* () {
        const location = { directory: AbsolutePath.make(directory) }
        yield* Effect.promise(() =>
          Bun.write(
            path.join(directory, "opencode.json"),
            JSON.stringify({
              plugins: [{ package: pathToFileURL(path.resolve(import.meta.dir, "..")).href, options: { wecom: true } }],
            }),
          ),
        )
        const session = yield* sessions.create({ location, agent: Agent.ID.make("build"), model })
        yield* waitForCommand(locations, location)
        const command = (text: string) => sessions.command({ sessionID: session.id, command: "wecom", text })
        const status = command("status").pipe(Effect.flip, Effect.map(String))
        return { command, status, location }
      })
    const first = yield* project(tmp.path)
    const second = yield* project(other.path)
    expect(yield* first.status).toContain("已启用")
    yield* first.command("off")
    expect(yield* first.status).toContain("已关闭")
    yield* locations.invalidate(first.location)
    yield* waitForCommand(locations, first.location)
    expect(yield* first.status).toContain("已关闭")
    expect(yield* second.status).toContain("已启用")
    yield* first.command("on")
    expect(yield* first.status).toMatch(/已启用。Webhook 地址(已配置|待配置)。/)
  }),
)

testEffect(PluginTestLayer).live(
  "recovers an overdue question, drops the answered one and records the client acknowledgement",
  () =>
    Effect.gen(function* () {
      const plugins = yield* Plugin.Service
      const ctx = yield* PluginHost.make(plugins, tracker.id)
      yield* GoalPlugin.Plugin.effect(yield* PluginHost.make(plugins, GoalPlugin.Plugin.id))
      const session = yield* ctx.session.create({ title: "Pending questions" })
      const forms = yield* Form.Service
      const input = {
        sessionID: session.id,
        title: "Choose a target",
        metadata: { kind: "question" },
        fields: [{ key: "target", type: "string", required: true }],
      } satisfies Form.CreateInput
      const open = yield* forms.create(input)
      const resolvedLater = yield* forms.create(input)
      const closed = yield* forms.create(input)
      yield* forms.reply({ id: closed.id, answer: { target: "staging" } })
      const task = createTask("pending", session.id, "Deploy", ["Receipt exists"])
      const key = "v1/" + JSON.stringify([ctx.location.workspaceID ?? null, ctx.location.directory]) + "/" + task.id
      yield* ctx.storage.set(key, {
        ...task,
        reminders: [open, resolvedLater, closed].map((form) => ({
          id: form.id,
          type: "form",
          due: 0,
          sent: false,
        })),
      })
      const seen: string[] = []
      yield* ctx.event.subscribe({ types: ["form.created"] }).pipe(
        Stream.runForEach((event) => Effect.sync(() => seen.push(event.data.form.id))),
        Effect.forkScoped({ startImmediately: true }),
      )
      yield* PluginPromise.fromPromise(tracker).effect(ctx)
      const view = forms.list({ sessionID: session.id })
      const rows = yield* eventually(view, (rows) => rows.some((row) => row.id === noticePrefix + open.id))
      const card = rows.find((row) => row.id === noticePrefix + open.id)!
      expect(card.metadata?.kind).toBe("question")
      expect(card.fields[0]).toMatchObject({ type: "string", options: [{ value: "seen", label: "知道了" }] })
      const siblingCard = noticePrefix + resolvedLater.id
      yield* eventually(view, (forms) => forms.some((form) => form.id === siblingCard))
      const alsoOpen = yield* view
      expect(alsoOpen.find((row) => row.id === card.id)).toEqual(card)
      yield* forms.reply({ id: resolvedLater.id, answer: { target: "staging" } })
      yield* eventually(view, (forms) => !forms.some((form) => form.id === siblingCard))
      yield* forms.reply({ id: card.id, answer: { receipt: "seen" } })
      const updated = yield* eventually(ctx.storage.get(key).pipe(Effect.map(Schema.decodeUnknownSync(Task))), (row) =>
        row.reminders.some((item) => item.id === open.id && item.sent),
      )
      expect(updated.reminders).toEqual([{ id: open.id, type: "form", due: 0, sent: true }])
      expect((yield* view).map((row) => row.id)).toContain(open.id)
      expect((yield* view).map((row) => row.id)).not.toContain(card.id)
      expect(seen.filter((id) => id === card.id)).toHaveLength(1)
      expect(seen).not.toContain(noticePrefix + closed.id)
      expect(seen).not.toContain(noticePrefix + card.id)
    }),
)

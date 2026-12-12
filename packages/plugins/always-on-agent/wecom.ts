import type { Plugin } from "@opencode/plugin"
import { Schema } from "effect"

type Card = { id: string; title: string }
type Storage = Pick<Plugin.Context["storage"], "get" | "set" | "remove">
type Sender = (taskID: string, title: string, signal: AbortSignal) => Promise<string | undefined>

const receipts = Schema.Array(
  Schema.Struct({ id: Schema.String, attempts: Schema.Number, retryAt: Schema.NullOr(Schema.Number) }),
)
export const startupApproval = "任务启动前等待授权"
const titles = new Set([
  "任务已暂停",
  "任务待验收",
  "任务已通过验收",
  "仍在等待授权",
  "仍在等待你的答复",
  startupApproval,
])

export function isStartupPermission(request: { metadata?: Readonly<Record<string, unknown>> }) {
  return request.metadata?.source === "always-on-agent" && request.metadata.kind === "preflight"
}

export async function createWeCom(ctx: Plugin.Context, scope: string, signal: AbortSignal) {
  const key = "wecom/settings/" + scope + "enabled"
  const saved = await ctx.storage.get(key)
  let selected = typeof saved === "boolean" ? saved : ctx.options.wecom === true
  const send = weComSender(process.env.OPENCODE_WECOM_WEBHOOK_URL, fetch)

  function connect() {
    if (!selected || !send || signal.aborted) return
    const controller = new AbortController()
    return { controller, queue: weComOutbox(ctx.storage, scope, AbortSignal.any([signal, controller.signal]), send) }
  }
  let active = connect()
  let changes = Promise.resolve()
  await ctx.command.transform((editor) =>
    editor.add({
      name: "wecom",
      description: "Configure project WeCom notifications (on, off, status)",
      execute: async (command) => {
        const args = command.prompt.text.trim()
        if (!args || args === "status") {
          await changes
          throw new Error(
            `本项目企业微信通知${selected ? "已启用" : "已关闭"}。Webhook 地址${send ? "已配置" : "待配置"}。`,
          )
        }
        if (args !== "on" && args !== "off") throw new Error("Use /wecom on, off, or status.")
        const update = changes.then(async () => {
          await ctx.storage.set(key, args === "on")
          if (selected === (args === "on")) return
          selected = args === "on"
          const previous = active
          previous?.controller.abort()
          active = undefined
          await previous?.queue.close()
          active = connect()
        })
        changes = update.catch(() => {})
        await update
      },
    }),
  )
  return {
    get enabled() {
      return !!active
    },
    observe(taskID: string, cards: readonly Card[]) {
      active?.queue.observe(taskID, cards)
    },
    async close() {
      await changes
      await active?.queue.close()
    },
    async startupSessions() {
      // Before /goal starts there may be no task record. Recover only known preflight sessions from the same ledger.
      const prefix = `wecom/v1/${scope}preflight/`
      const sessions: string[] = []
      let cursor: string | undefined
      do {
        const page = await ctx.storage.scan({ prefix, after: cursor })
        sessions.push(...page.entries.map((entry) => entry.key.slice(prefix.length)))
        cursor = page.next
      } while (cursor)
      return sessions
    },
  }
}

export function weComSender(
  address: string | undefined,
  request: (message: Request) => Promise<Response>,
): Sender | undefined {
  const url = address?.trim()
  if (!url || !/^https:\/\/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=[A-Za-z0-9._~-]+$/.test(url))
    return undefined

  return async (taskID, title, signal) => {
    const shortID = /^[a-f\d]{8}-/i.test(taskID) ? " " + taskID.slice(0, 8) : ""
    const message = new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msgtype: "text",
        text: {
          content:
            title === startupApproval
              ? `OpenCode · ${title}\n请在启动任务的 OpenCode 会话中查看权限清单。`
              : `OpenCode · ${title}\n请在 OpenCode 中查看任务${shortID}。`,
        },
      }),
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
    })
    // Fetch exceptions can contain the complete credential-bearing URL. Return only safe diagnostics.
    const response = await request(message).catch(() => undefined)
    if (!response) return "transport error"
    if (!response.ok) return `HTTP ${response.status}`
    const data: unknown = await response.json().catch(() => undefined)
    if (!data || typeof data !== "object" || !("errcode" in data) || typeof data.errcode !== "number")
      return "invalid response"
    return data.errcode === 0 ? undefined : `WeCom errcode ${data.errcode}`
  }
}

/** The task owns durable pending cards. This separate ledger stores delivery attempts only while a card is active. */
export function weComOutbox(storage: Storage, scope: string, signal: AbortSignal, send: Sender) {
  const queued = new Map<string, readonly Card[]>()
  const started: number[] = []
  let work = Promise.resolve()

  async function reconcile(taskID: string, cards: readonly Card[]) {
    const key = `wecom/v1/${scope}${taskID}`
    const saved = await storage.get(key)
    const prior = saved === undefined ? [] : Schema.decodeUnknownSync(receipts)(saved)
    const live = prior.filter((entry) => cards.some((card) => card.id === entry.id))
    if (live.length < prior.length) {
      if (live.length) await storage.set(key, live)
      else await storage.remove(key)
    }
    for (const card of cards) {
      const previous = live.find((entry) => entry.id === card.id)
      if (previous && (previous.retryAt === null || previous.retryAt > Date.now())) continue
      if (started.length === 20 && started[0] > Date.now() - 60_000) return
      const attempts = (previous?.attempts ?? 0) + 1
      const attempt = {
        id: card.id,
        attempts,
        retryAt: Date.now() + Math.min(3_600_000, 30_000 * 2 ** Math.min(attempts - 1, 7)),
      }
      const index = previous ? live.indexOf(previous) : live.length
      live[index] = attempt
      // Record the retry deadline before sending. An accepted request with a lost receipt can be repeated.
      await storage.set(key, live)
      if (signal.aborted || queued.get(taskID)?.every((pending) => pending.id !== card.id)) continue
      started.push(Date.now())
      if (started.length > 20) started.shift()
      const error = await send(taskID, card.title, signal)
      if (error) {
        if (!signal.aborted) console.warn(`[always-on-agent] WeCom delivery deferred (${error}).`)
        continue
      }
      live[index] = { ...attempt, retryAt: null }
      await storage.set(key, live)
    }
  }

  return {
    observe(taskID: string, cards: readonly Card[]) {
      if (signal.aborted) return
      const pending = queued.has(taskID)
      queued.set(
        taskID,
        cards.filter((card) => titles.has(card.title)),
      )
      if (pending) return
      work = work
        .then(async () => {
          const current = queued.get(taskID) ?? []
          queued.delete(taskID)
          if (!signal.aborted) await reconcile(taskID, current)
        })
        .catch(() => {
          if (!signal.aborted) console.warn("[always-on-agent] WeCom delivery ledger unavailable.")
        })
    },
    close: () => work,
  }
}

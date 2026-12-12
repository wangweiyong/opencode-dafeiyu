import { expect, setSystemTime, test } from "bun:test"
import type { Schema } from "effect"
import { isStartupPermission, startupApproval, weComOutbox, weComSender } from "../wecom"

const endpoint = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=local-fixture"
const taskID = "12345678-aaaa-bbbb-cccc-dddddddddddd"
const notice = { id: "frm_pause", title: "任务已暂停", description: "private tool output" }

function ledger() {
  const rows = new Map<string, Schema.Json>()
  return {
    rows,
    get: async (key: string) => structuredClone(rows.get(key)),
    set: async (key: string, value: Schema.Json) => {
      rows.set(key, structuredClone(value))
    },
    remove: async (key: string) => {
      rows.delete(key)
    },
  }
}

test("only an official group webhook can receive fixed, content-free task alerts", async () => {
  const requests: Request[] = []
  const transport = async (request: Request) => {
    requests.push(request)
    return Response.json({ errcode: 0 })
  }
  for (const url of [
    undefined,
    endpoint.replace("https:", "http:"),
    endpoint.replace("qyapi.weixin.qq.com", "qyapi.weixin.qq.com.example.org"),
    endpoint.replace("/webhook/send", "/message/send"),
    endpoint + "&key=second",
    endpoint + "#fragment",
  ])
    expect(weComSender(url, transport)).toBeUndefined()
  const storage = ledger()
  const queue = weComOutbox(storage, "scope/", new AbortController().signal, weComSender(endpoint, transport)!)
  queue.observe(taskID, [notice, { id: "sensitive", title: "private task objective" }])
  await queue.close()
  expect(requests).toHaveLength(1)
  expect(requests[0].url).toBe(endpoint)
  expect(requests[0].method).toBe("POST")
  expect(requests[0].redirect).toBe("error")
  expect(await requests[0].json()).toEqual({
    msgtype: "text",
    text: { content: "OpenCode · 任务已暂停\n请在 OpenCode 中查看任务 12345678。" },
  })
  expect(JSON.stringify([...storage.rows])).not.toContain("local-fixture")
})

test("API rejection survives reload with backoff, acceptance suppresses repeats and resolution clears the ledger", async () => {
  const storage = ledger()
  const signal = new AbortController().signal
  let calls = 0
  const send = weComSender(endpoint, async () => {
    calls++
    return Response.json({ errcode: calls === 1 ? 45009 : 0 })
  })!
  const start = Date.now()
  try {
    setSystemTime(start)
    const first = weComOutbox(storage, "scope/", signal, send)
    first.observe(taskID, [notice])
    await first.close()
    const next = weComOutbox(storage, "scope/", signal, send)
    next.observe(taskID, [notice])
    await next.close()
    expect(calls).toBe(1)
    setSystemTime(start + 30_001)
    next.observe(taskID, [notice])
    await next.close()
    const restarted = weComOutbox(storage, "scope/", signal, send)
    restarted.observe(taskID, [notice])
    await restarted.close()
    expect(calls).toBe(2)
    restarted.observe(taskID, [])
    await restarted.close()
    expect(storage.rows.size).toBe(0)
  } finally {
    setSystemTime()
  }
})

test("withdrawn cards are skipped and network errors do not disclose the credential", async () => {
  const signal = new AbortController().signal
  const network = weComSender(endpoint, () => Promise.reject(new Error(endpoint)))!
  expect(await network(taskID, notice.title, signal)).toBe("transport error")
  const invalid = weComSender(endpoint, async () => Response.json({ errmsg: endpoint }))!
  expect(await invalid(taskID, notice.title, signal)).toBe("invalid response")
  const storage = ledger()
  let calls = 0
  const queue = weComOutbox(storage, "scope/", signal, async () => {
    calls++
    return "transport error"
  })
  queue.observe(taskID, [notice])
  queue.observe(taskID, [])
  await queue.close()
  expect(calls).toBe(0)
  expect(storage.rows.size).toBe(0)
})

test("a burst sends at most twenty notices before the next minute", async () => {
  const start = Date.now()
  const cards = Array.from({ length: 21 }, (_, index) => ({ ...notice, id: String(index) }))
  const delivered: string[] = []
  const queue = weComOutbox(ledger(), "scope/", new AbortController().signal, async (_task, title) => {
    delivered.push(title)
    return undefined
  })
  try {
    setSystemTime(start)
    queue.observe(taskID, cards)
    await queue.close()
    expect(delivered).toHaveLength(20)
    setSystemTime(start + 60_000)
    queue.observe(taskID, cards)
    await queue.close()
    expect(delivered).toHaveLength(21)
  } finally {
    setSystemTime()
  }
})

test("a pending startup approval has its own receipt before task binding and does not publish the resource", async () => {
  const requests = [
    { id: "perm_1", metadata: { source: "always-on-agent", kind: "preflight" }, resources: ["private command"] },
    { id: "perm_2", metadata: { source: "another-plugin", kind: "preflight" }, resources: ["other command"] },
  ]
  const bodies: string[] = []
  const send = weComSender(endpoint, async (message) => {
    bodies.push(await message.text())
    return Response.json({ errcode: 45009 })
  })!
  const storage = ledger()
  const queue = weComOutbox(storage, "project/", new AbortController().signal, send)
  const cards = requests.filter(isStartupPermission).map((request) => ({ id: request.id, title: startupApproval }))
  queue.observe("preflight/ses_start", cards)
  await queue.close()
  expect(bodies).toHaveLength(1)
  expect(bodies[0]).toContain("任务启动前等待授权")
  expect(bodies[0]).not.toContain("command")
  expect([...storage.rows.keys()]).toEqual(["wecom/v1/project/preflight/ses_start"])
  queue.observe("preflight/ses_start", [])
  await queue.close()
  expect(storage.rows.size).toBe(0)
})

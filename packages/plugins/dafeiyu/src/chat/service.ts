import { randomBytes } from "node:crypto"
import path from "node:path"
import { Schema } from "effect"
import { petConfig } from "./model"
import { startServer } from "./server"

const ready = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ url: Schema.String })))

// Shared by the chat panel and its event stream. The game never starts a CLI.
export function createChatService(command: readonly string[], root: string, directory: string) {
  const [executable, ...args] = command
  const password = randomBytes(32).toString("base64url")
  const authorization = "Basic " + Buffer.from("opencode:" + password).toString("base64")
  const lifetime = new AbortController()
  let running: ReturnType<typeof startServer> | undefined
  let pending: ReturnType<typeof connect> | undefined

  async function connect() {
    if (!executable) throw new Error("Missing desktop CLI")
    const config = await petConfig()
    lifetime.signal.throwIfAborted()
    const child = startServer(executable, args, directory, {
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
    })
    running = child
    const line = await child.ready
    const origin = new URL(ready(line).url).origin
    return { origin, model: config.model }
  }
  return {
    async handle(request: Request, url: URL) {
      pending ??= connect().catch(async (error) => {
        await running?.close()
        running = undefined
        pending = undefined
        throw error
      })
      const service = await pending
      if (url.pathname === "/chat-config") return Response.json({ directory, model: service.model })
      const headers = new Headers({ authorization })
      for (const key of ["accept", "content-type"]) {
        const value = request.headers.get(key)
        if (value) headers.set(key, value)
      }
      const response = await fetch(service.origin + url.pathname + url.search, {
        method: request.method,
        headers,
        signal: AbortSignal.any([request.signal, lifetime.signal]),
        redirect: "error",
        body: request.method === "POST" ? await request.arrayBuffer() : undefined,
      })
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream" },
      })
    },
    async close() {
      lifetime.abort()
      await running?.close()
    },
  }
}

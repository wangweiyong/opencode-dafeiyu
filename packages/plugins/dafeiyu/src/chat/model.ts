import { Option, Schema } from "effect"
import { parse, type ParseError } from "jsonc-parser"
import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { promisify } from "node:util"

const provider = Schema.String.check(Schema.isPattern(/^[^/#]+$/u))
const part = Schema.String.check(Schema.isPattern(/^[^#]+$/u))
const model = Schema.Struct({ providerID: provider, model: part, variant: Schema.optional(part) })

const decode = Schema.decodeUnknownOption(
  Schema.Struct({
    model: Schema.Union([Schema.String, model]),
    providers: Schema.optional(
      Schema.Record(Schema.String, Schema.Struct({ env: Schema.optional(Schema.Array(Schema.String)) })),
    ),
  }),
)

async function environment(name: string) {
  if (process.env[name] !== undefined || process.platform !== "win32") return process.env[name]
  // An already-running Windows launcher may predate a change to the user's environment.
  const executable = path.win32.join(
    process.env.SystemRoot || "C:\\Windows",
    "System32/WindowsPowerShell/v1.0/powershell.exe",
  )
  const script =
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);[Console]::Write([Environment]::GetEnvironmentVariable($env:OPENCODE_PET_LOOKUP,'User'))"

  return promisify(execFile)(executable, ["-NoProfile", "-NonInteractive", "-Command", script], {
    windowsHide: true,
    timeout: 5000,
    env: { ...process.env, OPENCODE_PET_LOOKUP: name },
  }).then(
    ({ stdout }) => stdout || undefined,
    () => undefined,
  )
}

export async function petConfig() {
  const source = (await environment("OPENCODE_PET_CONFIG")) ?? process.env.OPENCODE_CONFIG
  const file = source ? path.resolve(source) : undefined

  if (!file) return { file }

  const content = await readFile(file, "utf8").catch(() => undefined)

  if (!content) return { file }

  const errors: ParseError[] = []
  const config = decode(parse(content.replace(/^\uFEFF/, ""), errors, { allowTrailingComma: true }))

  if (errors.length || Option.isNone(config)) return { file }

  const selected = selection(config.value.model)
  if (!selected) return { file }
  const names = config.value.providers?.[selected.providerID]?.env ?? []

  const entries = await Promise.all(
    names
      .filter((name) => process.env[name] === undefined)
      .map(async (name) => [name, await environment(name)] as const),
  )

  return {
    file,
    model: { id: selected.model, providerID: selected.providerID, variant: selected.variant },
    env: Object.fromEntries(entries),
  }
}

function selection(value: string | typeof model.Type) {
  if (typeof value !== "string") return value
  const match = /^([^/#]+)\/([^#]+)(?:#([^#]+))?$/u.exec(value)
  if (match) return { providerID: match[1], model: match[2], variant: match[3] }
}

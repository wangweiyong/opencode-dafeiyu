import { Option, Schema } from "effect"
import { createServer, type IncomingMessage } from "node:http"
import { randomBytes } from "node:crypto"
import html from "../../../app/public/pet-reader.html?raw"
import css from "../../../app/public/pet-reader.css?raw"
import diagram from "../../../app/public/pet-diagram.js?raw"
import script from "../../../app/public/pet-reader.js?raw"

const Step = Schema.Struct({ id: Schema.String, title: Schema.String, text: Schema.String, last: Schema.Boolean })

const Course = Schema.Struct({
  id: Schema.String, topic: Schema.String, steps: Schema.Array(Step),
  next: Schema.Boolean, busy: Schema.Boolean, error: Schema.String,
})

export const ReaderUpdate = Schema.Struct({
  type: Schema.Literal("reader-update"), session: Schema.String, courses: Schema.Array(Course),
})

type Update = typeof ReaderUpdate.Type

type CourseView = typeof Course.Type

type Action = { type: "reader-next" | "reader-ask"; session: string; step: string; quote: string }

const resources = new Map([
  ["", { mime: "text/html; charset=utf-8", data: html }],
  ["reader.css", { mime: "text/css; charset=utf-8", data: css }],
  ["pet-diagram.js", { mime: "text/javascript; charset=utf-8", data: diagram }],
  ["reader.js", { mime: "text/javascript; charset=utf-8", data: script }],
])

// Only lesson content and its two controls cross into the external browser.
export function createPetReader(labels: Record<string, string>, lang: string, act: (action: Action) => void) {
  const courses = new Map<string, { token: string; revision: number; view: CourseView }>()
  let session = ""
  let listening: Promise<string> | undefined

  const server = createServer(async (request, response) => {
    const host = `127.0.0.1:${request.socket.localPort}`
    response.setHeader("Cache-Control", "no-store")
    response.setHeader("Referrer-Policy", "no-referrer")
    response.setHeader("X-Content-Type-Options", "nosniff")
    response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")

    const match = /^\/([A-Za-z0-9_-]+)\/([^/?]*)$/.exec(request.url ?? "")
    const course = match && Array.from(courses.values()).find((entry) => entry.token === match[1])

    if (request.headers.host !== host || !course) {
      response.writeHead(404).end()

      return
    }

    const route = match[2]

    if (request.method === "GET") {
      const resource = resources.get(route)

      if (resource) {
        response.writeHead(200, { "Content-Type": resource.mime }).end(resource.data)

        return
      }

      if (route === "state") {
        const etag = `"${course.revision}"`

        if (request.headers["if-none-match"] === etag) {
          response.writeHead(304).end()

          return
        }

        response.writeHead(200, { "Content-Type": "application/json", ETag: etag }).end(JSON.stringify({ course: course.view, labels, lang }))

        return
      }
    }

    if (request.method !== "POST" || request.headers.origin !== `http://${host}` || !["ask", "next"].includes(route)) {
      response.writeHead(403).end()

      return
    }

    const data = await readAction(request)
    const step = data && course.view.steps.find((item) => item.id === data.step)

    if (!step || (route === "next" && (!course.view.next || step !== course.view.steps.at(-1)))) {
      response.writeHead(409).end()

      return
    }

    const current = courses.get(course.view.id)

    if (current !== course) {
      response.writeHead(410).end()

      return
    }

    act({ type: route === "next" ? "reader-next" : "reader-ask", session, step: step.id, quote: data.quote })
    response.writeHead(204).end()
  })

  return {
    update(update: Update) {
      if (session !== update.session) courses.clear()
      session = update.session

      for (const view of update.courses) {
        const entry = courses.get(view.id)

        if (!entry) {
          courses.set(view.id, { view, revision: 1, token: randomBytes(24).toString("base64url") })
          continue
        }

        entry.view = view
        entry.revision++
      }
    },
    async url(id: string) {
      const course = courses.get(id)

      if (!course) return
      listening ??= new Promise<string>((resolve, reject) => {
        const failed = (error: Error) => {
          listening = undefined
          reject(error)
        }

        server.once("error", failed)
        server.listen(0, "127.0.0.1", () => {
          server.off("error", failed)
          const address = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Number }))(server.address())
          resolve(`http://127.0.0.1:${address.port}`)
        })
      })
      const origin = await listening

      if (courses.get(id) === course) return `${origin}/${course.token}/`
    },
    close() {
      courses.clear()
      server.close()
      server.closeAllConnections()
    },
  }
}

async function readAction(request: IncomingMessage) {
  const chunks: Buffer[] = []
  let length = 0

  try {
    for await (const chunk of request) {
      length += chunk.length

      if (length > 32768) return
      chunks.push(chunk)
    }

    return Option.getOrUndefined(decodeAction(Buffer.concat(chunks).toString("utf8")))
  } catch {
    return
  }
}

const decodeAction = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Struct({ step: Schema.String, quote: Schema.String })))

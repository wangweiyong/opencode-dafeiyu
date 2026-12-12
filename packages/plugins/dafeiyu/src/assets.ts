import sprite from "../assets/pet-sprites/dafeiyu.webp?inline"

const files = import.meta.glob<string>("../assets/*.{js,css,html}", { eager: true, query: "?raw", import: "default" })
const types: Record<string, string> = { js: "text/javascript", css: "text/css", html: "text/html" }

// Only this pet's in-memory Electron partition sees these routes. The renderer never receives the CLI credential.
export function serveAssets(origin: string, password: string, lifetime: AbortSignal) {
  const authorization = "Basic " + Buffer.from("opencode:" + password).toString("base64")
  const image = Buffer.from(sprite.slice(sprite.indexOf(",") + 1), "base64")
  return async (request: Request) => {
    const url = new URL(request.url)
    if (url.origin !== origin) return new Response(null, { status: 403 })
    if (url.pathname.startsWith("/api/") && ["GET", "POST"].includes(request.method)) {
      const headers = new Headers({ authorization })
      for (const name of ["accept", "content-type"]) {
        const value = request.headers.get(name)
        if (value) headers.set(name, value)
      }
      const upstream = await fetch(url, {
        method: request.method, headers, signal: AbortSignal.any([request.signal, lifetime]), redirect: "error",
        body: request.method === "POST" ? await request.arrayBuffer() : undefined,
      }).catch(() => undefined)
      if (!upstream) return new Response(null, { status: 503, statusText: "Pet server unavailable" })
      return new Response(upstream.body, {
        status: upstream.status, statusText: upstream.statusText,
        headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/octet-stream" },
      })
    }
    if (request.method !== "GET") return new Response(null, { status: 405 })
    if (url.pathname === "/dafeiyu/pet-sprites/dafeiyu.webp") {
      return new Response(image, { headers: { "Content-Type": "image/webp" } })
    }
    const match = /^\/dafeiyu\/(pet[\w-]*\.(js|css|html))$/.exec(url.pathname)
    const asset = match && files["../assets/" + match[1]]
    if (!match || !asset) return new Response(null, { status: 404 })
    return new Response(asset, { headers: { "Content-Type": types[match[2]] + "; charset=utf-8" } })
  }
}

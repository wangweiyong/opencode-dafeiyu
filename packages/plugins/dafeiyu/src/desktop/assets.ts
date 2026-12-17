// The journal and the desktop pet have separate origins. Only the pet has a route to the chat service.
const documents = import.meta.glob<string>("../../assets/*.{css,html,js}", {
  eager: true,
  query: "?raw",
  import: "default",
})
const scripts = import.meta.glob<string>("../../assets/generated/{main,pet}.js", {
  eager: true,
  query: "?raw",
  import: "default",
})
const images = import.meta.glob<string>(
  [
    "../../assets/{pet-sprites,pet-postcards,monster-rig}/*.{png,webp}",
    "!../../assets/pet-sprites/field-cloudwing.webp",
  ],
  {
    eager: true,
    query: "?inline",
    import: "default",
  },
)
const assets = new Map(
  Object.entries({ ...documents, ...scripts, ...images }).map(([name, body]) => [
    name.replace("../../assets/", "/dafeiyu/"),
    body,
  ]),
)
const types: Record<string, string> = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
}
export function petAsset(pathname: string) {
  const data = assets.get(pathname)
  if (!data) return new Response(null, { status: 404 })
  const type = types[pathname.slice(pathname.lastIndexOf(".") + 1)]
  const image = type.startsWith("image/")
  return new Response(image ? Buffer.from(data.slice(data.indexOf(",") + 1), "base64") : data, {
    headers: { "Content-Type": image ? type : type + "; charset=utf-8" },
  })
}

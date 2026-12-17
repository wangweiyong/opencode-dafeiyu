import path from "node:path"
import { packRigs } from "../script/rigs.js"

const out = path.resolve(process.argv[2] ?? "../../../artifacts/moonhunt")
const rig = (await packRigs()).thunderhorn
const sprites = {}
for (const key of ["kirin", "field-thunderhorn", "hunter"]) {
  const file = Bun.file("assets/pet-sprites/" + key + ".webp")
  sprites[key] = "data:image/webp;base64," + Buffer.from(await file.arrayBuffer()).toString("base64")
}
const result = await Bun.build({
  entrypoints: ["demo/main.js"],
  target: "browser",
  format: "iife",
  plugins: [
    {
      name: "moonhunt",
      setup(build) {
        build.onResolve({ filter: /generated\/rigs\.json$/ }, () => ({ path: "kirin", namespace: "moonhunt" }))
        build.onLoad({ filter: /.*/, namespace: "moonhunt" }, () => ({
          loader: "json",
          contents: JSON.stringify({ thunderhorn: rig }),
        }))
      },
    },
  ],
})
if (!result.success) throw new AggregateError(result.logs)
const html = await Bun.file("demo/index.html").text()
const script = await result.outputs[0].text()
const page = html.replace("/* bundle */", () => "const sprites=" + JSON.stringify(sprites) + ";\n" + script)
await Bun.write(path.join(out, "moonhunt.html"), page)
console.log(path.join(out, "moonhunt.html"))

import { packRigs } from "./rigs.js"

await Bun.write("assets/generated/rigs.json", JSON.stringify(await packRigs()))
const result = await Bun.build({
  entrypoints: ["./src/journal/main.js", "./src/stage/pet.js", "./src/art/viewer.js"],
  target: "browser",
  format: "iife",
  outdir: "./assets/generated",
  naming: "[name].js",
})
if (!result.success) throw new AggregateError(result.logs, "Desktop browser build failed")

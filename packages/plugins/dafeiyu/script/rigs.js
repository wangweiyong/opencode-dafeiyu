import { readdir } from "node:fs/promises"
import path from "node:path"

export async function packRigs() {
  const assets = "assets"
  const packed = {}
  for (const name of (await readdir(path.join(assets, "monster-rig")))
    .filter((name) => name.endsWith(".json"))
    .sort()) {
    const id = path.basename(name, ".json"),
      file = path.join(assets, "monster-rig", id)
    const data = await Bun.file(file + ".json").json()
    const atlas = await Bun.file(file + ".atlas").text()
    const regions = Object.fromEntries(
      Array.from(atlas.matchAll(/^([\w-]+)\r?\nbounds:\s*(\d+),(\d+),(\d+),(\d+)/gm), (match) => [
        match[1],
        match.slice(2).map(Number),
      ]),
    )
    // The journal's region renderer supports exactly the features authored on these beasts.
    // Fail the build if an editor export would require mesh, constraint or curve support.
    if (
      !data.skeleton.spine.startsWith("4.2.") ||
      data.skins.length !== 1 ||
      data.ik?.length ||
      data.transform?.length ||
      data.physics?.length
    )
      throw Error("Unsupported skeleton: " + id)
    for (const b of data.bones)
      if (b.shearX || b.shearY || (b.inherit && b.inherit !== "normal")) throw Error("Unsupported bone: " + b.name)
    for (const slot of data.slots) {
      const attachment = data.skins[0].attachments[slot.name][slot.attachment]
      if (attachment.type !== "region" || !regions[attachment.path ?? slot.attachment])
        throw Error("Unsupported slot: " + slot.name)
    }
    for (const clip of Object.values(data.animations)) {
      if (Object.keys(clip).some((k) => k !== "bones")) throw Error("Unsupported animation in " + id)
      for (const tracks of Object.values(clip.bones))
        for (const [name, keys] of Object.entries(tracks)) {
          if (!["rotate", "translate"].includes(name) || keys.some((key) => key.curve))
            throw Error("Unsupported track in " + id)
        }
    }
    packed[id] = { data, regions }
  }

  return packed
}

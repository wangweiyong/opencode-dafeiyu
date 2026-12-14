import { recordedSpecies } from "../battle/catalog.js"

const roadsideScenes = {
  thunderhorn: ["bridge", "paperboat", "encounter"],
  mossshell: ["fireflies", "encounter"],
  cloudwing: ["kerchief", "encounter"],
}
export function nextRoadsideScene(species, last) {
  const scenes = roadsideScenes[species] ?? ["outward", "encounter"]
  return scenes[(scenes.indexOf(last) + 1) % scenes.length]
}
export function packLetter(camp, hunt) {
  const species = recordedSpecies(hunt).id
  const last = camp.lastStory?.[species]
  if (last && Math.random() < 0.45) return
  const scene = nextRoadsideScene(species, last)
  const file = recordedSpecies(hunt).post?.[Number(scene === "encounter")] ?? species + "-" + scene
  const date = Math.round(hunt.started + (hunt.battleAt - hunt.started) * (0.4 + 0.45 * Math.random()))
  return { id: hunt.id, date, version: hunt.version, target: hunt.target, file, scene }
}

export function historicLetters(entry) {
  const species = recordedSpecies(entry).id
  const older = { ash: ["embers", "shelter"], reef: ["boat", "tracks"], storm: ["kite", "letter"] }
  return entry.photos.map((p, i) => ({
    id: entry.id + "/" + i,
    date: entry.date,
    version: entry.version,
    target: entry.target,
    file: species + "-" + (p.scene ?? older[species][i]),
  }))
}

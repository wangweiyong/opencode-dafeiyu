import { huntSpecies } from "../battle/catalog.js"

const huntCores = ["sword", "counter", "pierce", "cannon", "hammer", "spray", "charge", "thrust", "quick", "vault"]
const huntDefenses = ["slip", "retreat", "shield", "hide", "armor", "rest"]
const huntPassives = [
  "gills",
  "shell",
  "gather",
  "feather",
  "refund",
  "rhythm",
  "reset",
  "brace",
  "burst",
  "crusher",
  "flow",
  "chill",
  "range",
  "foam",
  "wind",
]
export const huntSlots = {
  finish: huntCores,
  support: ["none", ...huntCores],
  evade: huntDefenses,
  reserve: ["none", ...huntDefenses],
  charm: huntPassives,
  link: ["none", ...huntPassives],
  synergy: ["none", ...huntPassives],
  style: ["bold", "careful", "patient", "breaker", "kite", "duelist"],
}
export const extraSlots = { support: "none", reserve: "none", link: "none", synergy: "none" }
export function canEquip(camp, slot, value) {
  if (!huntSlots[slot]?.includes(value)) return false
  if (value === "none") return true
  if (value === "hammer" && !camp.crafted) return false
  if (huntSpecies.some((s) => s.unlock === value) && !camp.skills.includes(value)) return false
  return !Object.entries(camp.gear).some(([key, current]) => key !== slot && current === value)
}
export function trainingCost(level) {
  return 2 + level + Math.floor((level * level) / 2)
}
export function relicRecipe(camp, id) {
  const level = camp.relics[id] ?? 0
  const parts = [1, 3, 6][level]
  const scales = [3, 8, 18][level]
  return { level, parts, scales, ready: level < 3 && camp.materials[id] >= parts && camp.shards >= scales }
}

export function forgeRelic(camp, id) {
  const recipe = relicRecipe(camp, id)
  if (!recipe.ready || !huntSpecies.some((s) => s.id === id)) return
  camp.materials[id] -= recipe.parts
  camp.shards -= recipe.scales
  camp.relics[id] = recipe.level + 1
  camp.relic = id
}

export function validKit(camp, kit) {
  return (
    (kit.relic === "none" || camp.relics[kit.relic]) &&
    Object.keys(huntSlots).every((slot) => canEquip({ ...camp, gear: kit.gear }, slot, kit.gear[slot]))
  )
}

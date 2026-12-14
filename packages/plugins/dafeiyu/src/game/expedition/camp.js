import { extraSlots } from "../build/loadout.js"

export const newCamp = () => ({
  dew: 3,
  coins: 3,
  xp: 0,
  shards: 0,
  vitality: 0,
  technique: 0,
  trainedMs: 0,
  lastTick: Date.now(),
  crafted: false,
  plan: [],
  presets: [],
  relics: {},
  relic: "none",
  roster: 4,
  cleared: [],
  target: 0,
  active: null,
  gear: { ...extraSlots, evade: "retreat", finish: "sword", charm: "gills", style: "bold" },
  materials: {},
  skills: [],
  clothes: ["maid"],
  outfit: "maid",
  itinerary: "short",
  collected: [],
})
export function upgradeHuntCamp(camp) {
  camp.gear = { ...extraSlots, ...camp.gear }
  camp.plan ??= []
  camp.presets ??= []
  camp.relics ??= {}
  camp.relic ??= "none"
  camp.coins ??= camp.dew
  camp.xp ??= 0
  if (camp.roster === 4) return camp
  return {
    ...newCamp(),
    ...camp,
    roster: 4,
    target: 0,
    cleared: [],
    legacyCleared: camp.cleared,
    gear: { ...camp.gear, style: "bold" },
  }
}

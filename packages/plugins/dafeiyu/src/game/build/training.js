import { trainingCost } from "./loadout.js"

// Two full early levels, then diminishing returns. Old saves retain all purchased levels.
export function trainingBonus(level) {
  return level <= 2 ? level : 2 + (6 * (level - 2)) / (level + 4)
}
export function accrue(camp, boot, now) {
  const delta = Math.max(0, now - Math.max(boot, camp.lastTick))
  // Missed heartbeats during system sleep do not earn wake-time training currency.
  if (delta <= 65000) camp.trainedMs += delta
  camp.lastTick = now
  const minutes = Math.floor(camp.trainedMs / 60000)
  const levels = Math.floor((camp.xp + minutes) / 120) - Math.floor(camp.xp / 120)
  camp.xp += minutes
  camp.coins += minutes
  camp.dew += minutes + levels * 5
  camp.trainedMs %= 60000
}

export function train(camp, stat) {
  if (!["vitality", "technique"].includes(stat)) return
  const cost = trainingCost(camp[stat])
  const currency = stat === "vitality" ? "dew" : "coins"
  if (camp[currency] < cost) return
  camp[currency] -= cost
  camp[stat]++
}

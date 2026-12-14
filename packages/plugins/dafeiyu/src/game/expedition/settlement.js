import { recordedSpecies } from "../battle/catalog.js"

export function settleHunt(camp, hunt) {
  const modern = hunt.version >= 4
  const species = recordedSpecies(hunt)
  const reward =
    (hunt.result === "won" ? 2 : 1) + (hunt.legs > 1 ? 1 : 0) + Number(Object.values(hunt.gear).includes("gather"))
  camp.shards += reward
  const cleared = modern ? camp.cleared : (camp.legacyCleared ??= [])
  const discovery = hunt.result === "won" && !cleared.includes(hunt.target)
  if (discovery) cleared.push(hunt.target)
  const unlocked = []
  if (modern && hunt.part) {
    camp.materials[species.id] = (camp.materials[species.id] ?? 0) + 1
    if (!camp.skills.includes(species.unlock)) {
      camp.skills.push(species.unlock)
      unlocked.push(species.unlock)
    }
  }
  if (modern && discovery && species.outfit && !camp.clothes.includes(species.outfit)) camp.clothes.push(species.outfit)
  camp.active = null
  return {
    id: hunt.id,
    version: hunt.version,
    target: hunt.target,
    date: hunt.returns,
    result: hunt.result,
    reward,
    discovery,
    relic: hunt.relic,
    rank: hunt.rank,
    leg: hunt.leg,
    legs: hunt.legs,
    itinerary: hunt.itinerary,
    part: hunt.part,
    unlocked,
    anecdote: hunt.anecdote,
    gear: hunt.gear,
    duration: hunt.duration,
    moments: hunt.events.filter(
      (e) =>
        e.interrupted ||
        e.part ||
        e.phase ||
        e.perfect ||
        e.miss ||
        e.hit === "counter" ||
        (e.hit === "hurt" && (e.move === "ram" || e.fallen || e.damage >= 20)),
    ),
  }
}

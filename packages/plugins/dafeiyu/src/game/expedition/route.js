export const huntLengths = { walk: 0, short: 30, long: 60, roam: 120 }
export const huntLegs = { walk: 1, short: 1, long: 2, roam: 3 }
export function nextOuting(now, first) {
  return now + Math.round(first ? 60_000 + Math.random() * 120_000 : 240_000 + Math.random() * 360_000)
}

export function expeditionPlan(camp) {
  return {
    target: camp.target,
    gear: { ...camp.gear },
    outfit: camp.outfit,
    itinerary: camp.itinerary,
    relic: camp.relic,
  }
}

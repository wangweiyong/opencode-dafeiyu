import { travelStory } from "../memory/experience.js"
import { packLetter } from "../memory/postcards.js"
import { simulate } from "../replay/recording.js"
import { huntLegs, huntLengths } from "./route.js"

export function recordHunt(camp, now) {
  const tape = simulate(camp, 1 + Math.floor(Math.random() * 2147483646))
  const duration = tape.duration
  const legs = huntLegs[camp.itinerary]
  const minutes = huntLengths[camp.itinerary] / legs
  const travel = minutes ? minutes * 60 - duration - 5 : 8 + camp.target * 4
  return {
    ...tape,
    outfit: camp.outfit,
    itinerary: camp.itinerary,
    id: crypto.randomUUID(),
    started: now,
    battleAt: now + (minutes ? travel * 0.22 : travel) * 1000,
    battleSpan: minutes ? travel * 0.72 + duration : duration,
    returns: now + (minutes ? minutes * 60000 : (travel + duration + 5) * 1000),
    leg: camp.leg ?? 1,
    legs,
    anecdote: travelStory(camp, huntLengths[camp.itinerary]),
  }
}

export function depart(camp, archive, now, route) {
  const hunt = recordHunt({ ...camp, ...route }, now)
  archive.add("replays", hunt)
  camp.active = { id: hunt.id, battleAt: hunt.battleAt, returns: hunt.returns, letter: packLetter(camp, hunt) }
  if (hunt.leg < hunt.legs) camp.active.next = { ...route, leg: hunt.leg + 1 }
  delete camp.nextOutingAt
  return hunt
}

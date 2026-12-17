import { huntSpecies } from "../battle/catalog.js"
import { travelStory } from "../memory/experience.js"
import { packLetter } from "../memory/postcards.js"
import { simulate } from "../replay/recording.js"

export const tripDuration = 8 * 60 * 60 * 1000

export function departureToday(now) {
  return new Date(now).setHours(9, 0, 0, 0)
}

export function recordHunt(camp, started) {
  const tape = simulate(camp, 1 + Math.floor(Math.random() * 2147483646))
  return {
    ...tape,
    outfit: camp.outfit,
    id: crypto.randomUUID(),
    started,
    battleAt: started + tripDuration * 0.22,
    battleSpan: (tripDuration * 0.72) / 1000,
    returns: started + tripDuration,
    anecdote: travelStory(camp),
  }
}

export function depart(camp, archive, started) {
  const next = huntSpecies.findIndex((_, i) => !camp.cleared.includes(i))
  camp.target = next < 0 ? (camp.target + 1) % huntSpecies.length : next
  const hunt = recordHunt(camp, started)
  archive.add("replays", hunt)
  camp.lastDeparture = started
  camp.active = { id: hunt.id, returns: hunt.returns, letter: packLetter(camp, hunt) }
  return hunt
}

import { dailyMemory, huntMemories } from "../memory/experience.js"
import { deliverLetter, collectMail } from "../memory/mail.js"
import { historicLetters } from "../memory/postcards.js"
import { depart, departureToday } from "./departure.js"
import { settleHunt } from "./settlement.js"

// Advance and settle in the same IndexedDB transaction, including on the first tick after sleep.
export async function advance(camp, archive, now) {
  const start = departureToday(now)
  if (camp.lastDeparture == null) {
    // An existing save may already have hunted today under the old schedule.
    const last = camp.active
      ? await archive.read("replays", camp.active.id)
      : camp.latest && (await archive.read("hunts", camp.latest))
    camp.lastDeparture = last ? departureToday(last.started ?? last.date) : 0
  }
  deliverLetter(camp, archive, now)
  if (camp.active) {
    if (now < camp.active.returns) return
    const hunt = await archive.read("replays", camp.active.id)
    arrive(camp, archive, hunt)
  }
  if (now >= start && camp.lastDeparture < start) {
    const hunt = depart(camp, archive, start)
    deliverLetter(camp, archive, now)
    if (now < hunt.returns) return hunt
    arrive(camp, archive, hunt)
  }
  const mood = dailyMemory(camp, now)
  if (mood) return { mood }
}

function arrive(camp, archive, hunt) {
  const receipt = settleHunt(camp, hunt)
  if (hunt.version >= 6) {
    for (const photo of huntMemories(camp, hunt, receipt)) collectMail(camp, archive, photo)
  }
  if (hunt.photos) {
    const letters = historicLetters({ ...receipt, photos: hunt.photos })
    for (const [i, letter] of letters.entries()) {
      const key = hunt.target + "-" + hunt.photos[i].scene
      if (hunt.version >= 4 && camp.collected.includes(key)) continue
      if (hunt.version >= 4) camp.collected.push(key)
      collectMail(camp, archive, letter)
    }
  }
  archive.add("hunts", receipt)
  camp.latest = hunt.id
}

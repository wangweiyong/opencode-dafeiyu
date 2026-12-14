import { dailyMemory, huntMemories } from "../memory/experience.js"
import { deliverLetter, collectMail } from "../memory/mail.js"
import { historicLetters } from "../memory/postcards.js"
import { depart } from "./departure.js"
import { nextOuting, expeditionPlan } from "./route.js"
import { settleHunt } from "./settlement.js"

export function advance(camp, archive, now) {
  if (camp.active) {
    deliverLetter(camp, archive, now)
    return
  }
  const mood = dailyMemory(camp, now)
  if (mood) return { mood }
  camp.nextOutingAt ??= nextOuting(now, !camp.latest)
  if (now < camp.nextOutingAt) return
  const hunt = depart(
    camp,
    archive,
    camp.plan.length ? camp.nextOutingAt : now,
    camp.plan.shift() ?? expeditionPlan(camp),
  )
  deliverLetter(camp, archive, now)
  return hunt
}

// Complete only a due, active recording. Continue its legs before consuming the next saved plan.
export function arrive(camp, archive, now, hunt) {
  if (camp.active?.id !== hunt.id || now < camp.active.returns) return
  deliverLetter(camp, archive, now)
  const remaining = camp.active.remaining ?? []
  const next = camp.active.next
  const receipt = settleHunt(camp, hunt)
  if (hunt.version >= 6) {
    for (const photo of huntMemories(camp, hunt, receipt)) collectMail(camp, archive, photo)
  }
  if (remaining.length) camp.active = { ...remaining[0], remaining: remaining.slice(1) }
  else if (next || camp.plan.length) {
    depart(camp, archive, hunt.returns, next ?? camp.plan.shift())
    deliverLetter(camp, archive, now)
  } else camp.nextOutingAt = nextOuting(now, false)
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

import { hunt } from "../../hunt/hunt.js"
import { dailyMemory, huntMemories, travelStory } from "../memory/experience.js"
import { deliverLetter, collectMail } from "../memory/mail.js"
import { packLetter } from "../memory/postcards.js"
import { settleHunt } from "./settlement.js"

export function depart(camp, archive, now) {
  if (camp.active) return
  const battle = hunt(camp.loadout, camp.nextSeed)
  const duration = (battle.frames.length - 1) / 60
  const tape = {
    ...battle,
    id: crypto.randomUUID(),
    version: 8,
    target: 0,
    started: now,
    battleAt: now,
    battleSpan: duration,
    duration,
    returns: now + Math.ceil(duration * 1000),
    outfit: camp.outfit,
    gear: [...camp.loadout],
    anecdote: travelStory(camp),
    result: battle.result === "victory" ? "won" : "lost",
    part: battle.events.some((e) => e.type === "break"),
    hp: battle.frames[0].p.hp,
    bossHp: battle.frames[0].b.hp,
  }
  archive.add("replays", tape)
  camp.active = { id: tape.id, returns: tape.returns, letter: packLetter(camp, tape) }
  camp.nextSeed = (battle.seed + 7919) >>> 0
  return tape
}

export async function advance(camp, archive, now) {
  deliverLetter(camp, archive, now)
  if (camp.active) {
    if (now < camp.active.returns) return
    const tape = await archive.read("replays", camp.active.id)
    const receipt = settleHunt(camp, tape)
    for (const photo of huntMemories(camp, tape, receipt)) collectMail(camp, archive, photo)
    archive.add("hunts", receipt)
    camp.latest = tape.id
  }
  const mood = dailyMemory(camp, now)
  if (mood) return { mood }
}

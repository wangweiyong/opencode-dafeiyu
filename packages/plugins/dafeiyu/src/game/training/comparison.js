import { simulate } from "../replay/recording.js"
import { report } from "../replay/report.js"

// Only a completed hunt can supply the target and stats. The lab never opens the journal database.
export function compareBuilds(tape, gear, count) {
  const profile = {
    target: tape.target,
    technique: tape.technique,
    vitality: tape.vitality,
    relic: tape.relic ?? "none",
    relics: { [tape.relic]: tape.rank ?? 0 },
  }
  const seed = tape.seed ?? 9901
  const samples = Array.from({ length: count }, (_, i) => 1 + ((seed - 1 + i * 104729) % 2147483646))
  return [tape.gear, gear].map((kit) => {
    const fights = samples.map((value) => simulate({ ...profile, gear: kit }, value))
    const totals = { victories: 0, breaks: 0, interrupts: 0, counters: 0, damage: 0 }
    for (const fight of fights) {
      const stats = report(fight)
      for (const key of Object.keys(totals)) totals[key] += stats[key]
    }
    return { fights, totals }
  })
}

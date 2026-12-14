import { huntSpecies } from "../battle/catalog.js"
import { TidalHunt } from "../battle/duel.js"

// The seed reproduces decisions for comparisons. Playback always reads the original frames.
const huntRound = (n) => Math.round(n * 1000) / 1000
export function simulate(camp, seed) {
  let state = seed
  const duel = new TidalHunt(camp, () => (state = (state * 16807) % 2147483647) / 2147483647)
  const frames = []
  for (let tick = 0; ; tick++) {
    if (tick % 2 === 0 || duel.result) {
      const f = duel.fish,
        b = duel.boss
      frames.push({
        time: huntRound(duel.time),
        fish: {
          x: huntRound(f.x),
          y: huntRound(f.y),
          angle: huntRound(f.angle),
          hp: f.hp,
          energy: Math.round(f.energy),
          action: f.action,
          protected: f.shield > 0,
          armored: f.armor > duel.time,
          age: huntRound(f.age),
          flash: huntRound(f.flash),
        },
        boss: {
          x: huntRound(b.x),
          y: huntRound(b.y),
          angle: huntRound(b.angle),
          hp: b.hp,
          move: b.move,
          stage: b.stage,
          duration: b.duration,
          age: huntRound(b.age),
          flash: huntRound(b.flash),
          enraged: b.enraged,
          broken: b.broken,
          part: b.part,
          charge: b.charge,
          slowed: b.slowUntil > duel.time,
          target: { x: huntRound(b.target.x), y: huntRound(b.target.y) },
        },
        shots: duel.shots.map((s) => ({ x: huntRound(s.x), y: huntRound(s.y), angle: huntRound(s.angle) })),
        splashes: duel.splashes.map((s) => ({ ...s, x: huntRound(s.x), y: huntRound(s.y), age: huntRound(s.age) })),
      })
    }
    if (duel.result) break
    duel.step(1 / 60)
  }
  const duration = frames.at(-1).time
  return {
    seed,
    version: 7,
    frameRate: 30,
    duration,
    frames,
    events: duel.events,
    relic: camp.relic,
    rank: camp.relics[camp.relic] ?? 0,
    part: duel.events.some((event) => event.part),
    result: duel.result,
    target: camp.target,
    gear: { ...camp.gear },
    hp: duel.health,
    bossHp: huntSpecies[camp.target].health,
    vitality: camp.vitality,
    technique: camp.technique,
  }
}

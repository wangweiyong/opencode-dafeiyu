import { huntSpecies } from "./catalog.js"
import { huntOpening, huntDistance, huntAngle } from "./field.js"

export function miss(battle, action) {
  battle.chain = 0
  battle.events.push({ time: battle.time, miss: action })
}

export function strike(battle, damage, action) {
  const b = battle.boss,
    f = battle.fish
  if (battle.cores.includes("pierce") && ["counter", "thrust"].includes(action)) damage += 18
  if (action === "counter") {
    if (battle.passives.has("rhythm")) damage += Math.min(battle.streak, 4) * 4
    if (battle.passives.has("reset")) {
      for (const id of ["slip", "retreat", "hide"]) battle.swordReady[id] = battle.time
    }
  }
  if (battle.relic === "thunderhorn" && action === "counter") damage += battle.rank * 3
  if (battle.relic === "aurora" && huntOpening(b)) damage *= 1 + battle.rank * 0.05
  if (battle.passives.has("range")) damage *= 1 + Math.min(0.4, huntDistance(f, b) / 900)
  if (battle.empowered) damage *= 1.6
  battle.empowered = false
  if (++battle.chain % 3 === 0 && battle.passives.has("chill")) b.slowUntil = battle.time + 2
  const opening = huntOpening(b)
  const dealt = Math.round(damage * battle.power * (opening ? 1.4 : 1))
  b.hp = Math.max(0, b.hp - dealt)
  b.flash = 0.18
  battle.splashes.push({ x: b.x, y: b.y, age: 0, action })
  battle.events.push({ time: battle.time, hit: action, damage: dealt })
  if (!b.broken) {
    const tail = battle.species === 1 || battle.species === 3
    const facing = Math.cos(huntAngle(b, f) - b.angle)
    const aligned = battle.species === 0 ? facing > 0.35 : tail ? facing < -0.25 : Math.abs(facing) < 0.7
    const heavy = ["hammer", "charge", "vault", "cannon"].includes(action)
    const precise =
      battle.species === 0
        ? action === "counter" || (opening && action === "thrust")
        : tail
          ? opening && heavy
          : opening && ["vault", "thrust", "quick", "blade"].includes(action)
    const focus = battle.gear.style === "breaker"
    const exposed = opening || aligned || precise
    const scale =
      (battle.relic === "lantern" ? 1 + battle.rank * 0.15 : 1) *
      (focus ? 1.65 : 1) *
      (heavy && battle.passives.has("crusher") ? 1.8 : 1)
    const wear = precise ? Math.max(50, dealt * 1.3) : exposed ? dealt * (aligned ? 0.32 : 0.15) : 0
    b.part = Math.max(0, b.part - Math.round(wear * scale))
    if (!b.part) {
      b.broken = true
      battle.events.push({ time: battle.time, part: huntSpecies[battle.species].id })
      if ((b.move === "surge" && b.stage === "windup") || b.stage === "recharge") phase(battle, "down", 2.5)
    }
  }
  if (
    (action === "hammer" || action === "cannon") &&
    b.stage === "recover" &&
    ++b.balance >= (action === "hammer" ? 1 : 2)
  ) {
    b.balance = 0
    phase(battle, "down", 2.5)
  }
}

export function phase(battle, stage, duration) {
  Object.assign(battle.boss, { stage, duration, age: 0, hit: false })
}

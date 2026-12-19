import { huntMoves, huntSpecies } from "./catalog.js"
import { huntDistance, huntAngle, huntTravel, huntMoveBody, huntLimit, huntField } from "./field.js"
import { phase } from "./impact.js"

export function choose(battle) {
  const b = battle.boss
  const f = battle.fish
  const range = huntDistance(b, f)
  const weights = {
    sweep: range < 165 ? (battle.species === 1 ? 20 : 8) : 0,
    breath: range > 110 ? 5 : 1,
    dive: battle.species === 2 ? 14 : range < 310 ? (b.enraged ? 6 : 3) : 1,
  }
  if (battle.species === 0) Object.assign(weights, { ram: 32, sweep: range < 135 ? 2 : 0, breath: 0, dive: 0 })
  if (battle.species === 0 && b.charged && !b.broken) {
    b.charged = false
    b.move = "surge"
    // Keep one rush in reserve so a discharge cannot loop straight back into recharge.
    b.charge = 1
    phase(battle, "windup", huntMoves.surge.windup)
    battle.events.push({ time: battle.time, phase: "surge" })
    return
  }
  const options = Object.entries(weights).filter(([move, w]) => w && !(b.ready[move] > battle.time))
  if (!options.length) {
    phase(battle, "stalk", 0.35)
    return
  }
  let ticket = battle.random() * options.reduce((total, [, w]) => total + w, 0)
  const [move] = options.find(([, w]) => (ticket -= w) < 0)
  b.move = move
  if (move === "ram" && !b.broken) b.charge--
  b.rushes = move === "ram" ? (b.enraged && !b.broken ? 3 : 2) : 0
  b.angle = huntAngle(b, f)
  b.target = { x: b.x, y: b.y }
  huntTravel(b.target, b.angle, Math.min(range, 255), huntSpecies[battle.species].radius)
  b.takeoff = { x: b.x, y: b.y }
  b.ready[move] = battle.time + huntMoves[move].cooldown
  phase(battle, "windup", huntMoves[move].windup)
}

export function updateBoss(battle, dt, onAttack) {
  const b = battle.boss
  if (b.slowUntil > battle.time) dt *= 0.72
  b.age += dt
  if (b.stage === "fatigue" || b.stage === "recharge") {
    if (b.age < b.duration) return
    if (b.stage === "fatigue") {
      phase(battle, "recharge", 2.4)
      battle.events.push({ time: battle.time, phase: "recharge" })
      return
    }
    b.charge = 2
    b.charged = true
    phase(battle, "stalk", 0.35)
    return
  }
  if (b.stage === "stalk") {
    if (battle.species === 0 && b.charge <= 0 && !b.broken) {
      phase(battle, "fatigue", 2)
      battle.events.push({ time: battle.time, phase: "fatigue" })
      return
    }
    if (!b.enraged && b.hp <= huntSpecies[battle.species].health * 0.3) {
      b.enraged = true
      phase(battle, "roar", 1.05)
      return
    }
    b.angle = huntAngle(b, battle.fish)
    if (huntDistance(b, battle.fish) > 110) {
      const distance = dt * (b.enraged ? 102 : 80)
      huntMoveBody(battle.fish, b, battle.species, Math.cos(b.angle) * distance, Math.sin(b.angle) * distance, true)
    }
    if (b.age >= b.duration) choose(battle)
    return
  }
  if (b.move === "dive" && b.stage === "windup") {
    const t = huntLimit((b.age / b.duration - 0.25) / 0.75, 0, 1)
    const x = b.takeoff.x + (b.target.x - b.takeoff.x) * t
    const y = b.takeoff.y + (b.target.y - b.takeoff.y) * t
    huntMoveBody(battle.fish, b, battle.species, x - b.x, y - b.y, true)
  }
  const striking =
    b.stage === "active" || (b.stage === "echo" && b.age >= 0.65) || (b.stage === "backswing" && b.age > 0.28)
  const f = battle.fish
  if (b.move === "ram" && b.stage === "active") {
    huntMoveBody(f, b, battle.species, Math.cos(b.angle) * dt * 460, Math.sin(b.angle) * dt * 460, true)
    const r = huntSpecies[battle.species].radius
    if (b.x <= r || b.x >= huntField.width - r || b.y <= 32 || b.y >= huntField.height - 32) {
      phase(battle, "down", 2.5)
      battle.events.push({ time: battle.time, phase: "wall" })
      return
    }
  }
  if (striking) onAttack?.(battle, huntMoves[b.move].damage)
  if (b.age < b.duration) return
  if (b.stage === "windup") return phase(battle, "active", huntMoves[b.move].active)
  if (b.move === "ram" && b.stage === "active" && --b.rushes > 0) {
    b.angle = huntAngle(b, f)
    return phase(battle, "windup", 0.55)
  }
  if (b.stage === "active" && b.move === "sweep" && battle.species === 1) return phase(battle, "backswing", 0.58)
  if (b.stage === "active" && b.move === "dive" && b.enraged) return phase(battle, "echo", 0.86)
  if (b.stage === "active" || b.stage === "echo" || b.stage === "backswing")
    return phase(battle, "recover", huntMoves[b.move].recovery)
  phase(battle, "stalk", b.enraged ? 0.62 : 0.86)
}

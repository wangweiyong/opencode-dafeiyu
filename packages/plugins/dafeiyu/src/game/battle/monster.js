import { huntMoves, huntSpecies, huntSwordForms } from "./catalog.js"
import { huntDistance, huntAngle, huntTravel, huntMoveBody, huntLimit, huntField, huntDanger } from "./field.js"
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
  if (battle.species === 3) Object.assign(weights, { breath: 22, dive: 2 })
  if (battle.species === 4) Object.assign(weights, { dive: 25, breath: 6 })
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
  b.second = false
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

export function updateBoss(battle, dt) {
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
  if (striking && !b.hit && f.dodge && (huntDanger(b, f.dodge) || huntDanger(b, f)) && f.invulnerable > 0) {
    const perfect = battle.time - f.dodge.time <= 0.2
    if (perfect && battle.passives.has("refund")) f.energy = Math.min(battle.endurance, f.energy + 16)
    battle.events.push({ time: battle.time, dodge: ++battle.streak, perfect })
    f.dodge = null
  }
  const aboveImpact = f.action === "vault" && b.move === "dive" && f.age >= 15 / 30 && f.age < 43 / 30
  if (striking && !b.hit && f.invulnerable <= 0 && !aboveImpact && huntDanger(b, f)) {
    if (f.action === "parry" && b.move === "sweep" && b.stage === "active" && f.age >= 5 / 30 && f.age <= 25 / 30) {
      f.parried = true
      battle.events.push({ time: battle.time, guard: "parry" })
    } else {
      const heavy = ["charge", "hammer", "cannon"].includes(f.action)
      const damage =
        huntMoves[b.move].damage *
        (battle.species >= 3 ? 1.28 : 1) *
        (b.stage === "backswing" ? 1.7 : 1) *
        (battle.passives.has("shell") ? 0.7 : 1) *
        (heavy && battle.passives.has("brace") ? 0.55 : 1)
      const absorbed = Math.min(f.shield, Math.round(damage))
      f.shield -= absorbed
      if (absorbed) {
        battle.events.push({ time: battle.time, guard: "shield" })
        if (!f.shield && battle.passives.has("burst")) battle.empowered = true
      }
      const hurt = Math.round(damage) - absorbed
      if (hurt > 0) {
        f.hp = Math.max(0, f.hp - hurt)
        f.flash = 0.32
        battle.streak = 0
        battle.chain = 0
        const form = huntSwordForms[f.action]
        const contact = form
          ? form.impact / 30
          : { counter: 0.4, cannon: 0.65, hammer: 0.77, blade: 0.16, slip: 0.36, retreat: 0.36, spray: 0.21 }[f.action]
        const stagger = f.armor <= battle.time && !absorbed
        const interrupted = stagger && f.age < contact ? f.action : undefined
        battle.events.push({
          time: battle.time,
          hit: "hurt",
          move: b.move,
          interrupted,
          stagger,
          damage: hurt,
          energy: Math.round(f.energy),
          fallen: f.hp === 0,
        })
        if (stagger) {
          f.action = "stagger"
          f.age = 0
          battle.followUntil = 0
        }
      }
    }
    b.hit = true
  }
  if (b.age < b.duration) return
  if (b.stage === "windup") return phase(battle, "active", huntMoves[b.move].active)
  if (b.move === "ram" && b.stage === "active" && --b.rushes > 0) {
    b.angle = huntAngle(b, f)
    return phase(battle, "windup", 0.55)
  }
  if (b.stage === "active" && !b.broken && battle.species === 3 && b.move === "breath") {
    b.move = "sweep"
    b.angle = huntAngle(b, f)
    phase(battle, "windup", 0.42)
    return
  }
  if (b.stage === "active" && !b.broken && battle.species === 4 && b.move === "dive" && !b.second) {
    b.second = true
    b.takeoff = { x: b.x, y: b.y }
    b.angle = huntAngle(b, f)
    b.target = { x: f.x, y: f.y }
    phase(battle, "windup", 0.66)
    return
  }
  if (b.stage === "active" && b.move === "sweep" && battle.species === 1) return phase(battle, "backswing", 0.58)
  if (b.stage === "active" && b.move === "dive" && b.enraged) return phase(battle, "echo", 0.86)
  if (b.stage === "active" || b.stage === "echo" || b.stage === "backswing")
    return phase(battle, "recover", huntMoves[b.move].recovery)
  phase(battle, "stalk", b.enraged ? 0.62 : 0.86)
}

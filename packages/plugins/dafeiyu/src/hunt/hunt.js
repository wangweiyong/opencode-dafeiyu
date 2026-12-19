import { attacks, counter, firstHunt } from "./catalog.js"
import { bladeContact } from "./cels.js"
import { advance, begin, clamp, danger, life, monster, pose, warnings } from "./monster.js"
import { contact, effect, hunter, hurt, immune, step } from "./hunter.js"

export function rng(seed) {
  let word = seed >>> 0
  return () => {
    word = (Math.imul(word, 1664525) + 1013904223) >>> 0
    return word / 4294967296
  }
}

function strike(p, b, [clip, at], frames, emit) {
  const a = attacks[p.move] ?? (p.move === "E4" ? counter : null)
  if (!a) return
  for (const [index, [on, base, poise]] of a.hits.entries()) {
    if (p.age < on || p.age >= on + 4 || p.hit & (1 << index) || !contact(p, b, a)) continue
    const spark = bladeContact({ ...p, clip: p.move }, { ...b, clip, at }, frames)
    if (!spark) continue
    p.hit |= 1 << index
    const front = (p.x - b.x) * b.dir > 0
    const exposed = front && b.window > 0
    const damage = Math.round(base * (p.boost ? 1.35 : 1))
    const part = front && b.part > 0 ? base * (exposed ? 1 : 0.5) + (p.bonus === "E3" ? 18 : 0) : 0
    if (part && p.bonus === "E3") p.bonus = ""
    const fall = b.move !== "topple" && b.move !== "roar"
    b.hp = Math.max(0, b.hp - damage)
    b.part = Math.max(0, b.part - part)
    if (fall) b.poise = Math.min(100, b.poise + (p.move === "A3" && exposed ? 50 : poise))
    emit("cut", { key: p.move, amount: damage, partDamage: part, exposed, boost: p.boost, index, spark })
    if (part && b.part === 0) emit("break")
    p.boost = false
    if (p.move !== "E4") {
      p.chain++
      if (p.chain >= 3) {
        p.chain = 0
        effect(p, "T3", emit)
      }
      if (base >= 25) effect(p, "T4", emit)
    }
    if (b.hp && b.poise >= 100 && fall) begin(b, p, "topple", emit)
    if (!b.hp) return
  }
}

function impact(p, b, emit) {
  for (const h of b.threats) {
    if (h.done || b.age < h.on || b.age >= h.off) continue
    const inside = danger(h, b, p.x, p.z)
    if (inside) h.atRisk = true
    if (inside && !immune(p, h)) {
      h.done = true
      const absorbed = Math.min(p.shield, h.damage)
      const damage = h.damage - absorbed
      p.shield -= absorbed
      const launch = damage > 0 && !p.poise && (h.shape === "rush" || b.move === "lift")
      emit(damage ? "wound" : "block", {
        key: b.move,
        amount: damage,
        absorbed,
        energy: Math.round(p.stamina),
        interrupted: damage && !p.poise && (attacks[p.move] || p.move === "E4") ? p.move : undefined,
        shape: h.shape,
        poise: p.poise,
        launch,
      })
      if (damage) hurt(p, damage, Math.sign(p.x - b.x) || h.dir, launch)
      effect(p, "T2", emit)
      if (!p.hp) return
    }
    const past = h.shape === "rush" && (p.x - b.x) * h.dir < -35
    if (!h.done && (b.age === h.off - 1 || past || b.wall)) {
      h.done = true
      if (h.atRisk) {
        emit("dodge", { key: p.move, attack: b.move, shape: h.shape, on: h.on })
        effect(p, "T1", emit)
      }
    }
  }
  if (b.wall) {
    b.wall = false
    emit("wall")
    begin(b, p, "topple", emit)
  }
}

function snapshot(p, b, tick) {
  const moving = ["run", "back", "circle"].includes(p.move)
  const clip = moving ? "run" : p.move
  const age = moving ? p.age % 30 : p.move === "guard" ? p.age % 48 : p.age
  const [anim, at] = pose(b)
  const warning = b.threats.find((h) => b.age >= h.reveal && b.age < h.off && !h.done)
  return {
    tick,
    p: {
      x: p.x,
      z: p.z,
      air: p.air,
      dir: p.dir,
      move: p.move,
      clip,
      age,
      hp: p.hp,
      stamina: p.stamina,
      poise: p.poise,
      shield: p.shield,
      boost: p.boost,
      bonus: p.bonus,
      chain: p.chain,
      cooldown: { ...p.cooldown },
    },
    b: {
      x: b.x,
      z: b.z,
      dir: b.dir,
      phase: b.phase,
      move: b.move,
      age: b.age,
      clip: anim,
      at,
      hp: b.hp,
      part: b.part,
      poise: b.poise,
      warning: warning?.shape,
      lead: warning ? warning.on - b.age : 0,
      window: b.window,
      broken: b.broken,
    },
  }
}

// A new input produces its own deterministic combat timeline. Hit stop extends
// presentation time without advancing cooldowns, movement or hit detection.
export function hunt(kit, seed = firstHunt) {
  const p = hunter(kit)
  const b = monster()
  const random = rng(seed)
  const events = []
  const frames = []
  let stop = 0
  const emit = (type, data = {}) => {
    events.push({
      type,
      at: frames.length,
      time: frames.length / 60,
      x: p.x,
      z: p.z,
      bx: b.x,
      bz: b.z,
      dir: p.dir,
      face: b.dir,
      ...data,
    })
    if (type === "cut") stop = Math.max(stop, data.amount >= 50 ? 9 : data.amount >= 25 ? 6 : 3)
    if (type === "wound" || type === "block") stop = Math.max(stop, 5)
    if (type === "break" || type === "wall") stop = Math.max(stop, 8)
    if (type === "phase") stop = 16
  }
  let tick = 0
  for (; p.hp && b.hp && tick < 60 * 120; tick++) {
    advance(b, p, random, emit)
    if (tick > 36) step(p, b, warnings(b, p), emit)
    const before = b.move
    const contactPose = pose(b)
    strike(p, b, contactPose, frames, emit)
    const move = p.move
    const age = p.age
    const air = p.air
    if (b.hp) impact(p, b, emit)
    const frame = snapshot(p, b, tick)
    // Hit stop holds the contact drawing even during a trade. Health and
    // resources have already settled, hurt and topple motion begin next tick.
    if (p.move !== move) {
      frame.p.move = move
      frame.p.clip = ["run", "circle", "back"].includes(move) ? "run" : move
      frame.p.age = age
      frame.p.air = air
    }
    if (b.move === "topple" && before !== "topple") {
      frame.b.clip = contactPose[0]
      frame.b.at = contactPose[1]
    }
    if (!p.hp || !b.hp) stop = 17
    for (let i = 0; i <= stop; i++) frames.push(frame)
    stop = 0
    p.age++
    b.age++
  }
  const end = frames.length
  const result = !b.hp ? "victory" : !p.hp ? "defeat" : "timeout"
  emit(result)
  if (!b.hp) begin(b, p, "dead", emit)
  const recover = Math.max(0, p.duration - p.age)
  for (let t = 0; t < 172; t++) {
    if (!b.hp) {
      if (t < recover) step(p, b, [], () => {})
      else {
        p.move = "win"
        p.age = t - recover
        p.air = 0
        p.poise = false
        p.boost = false
        p.bonus = ""
      }
      b.age = t
    } else {
      if (!p.hp && p.age < p.duration) step(p, b, [], () => {})
      if (!p.hp) p.age = Math.min(p.duration - 1, p.age)
      if (t > 16) {
        b.move = "idle"
        b.age = t - 17
        b.threats = []
      }
    }
    frames.push(snapshot(p, b, tick))
    p.age++
  }
  return { kit: p.kit, seed, events, frames, result, end, tick, damage: life - b.hp }
}

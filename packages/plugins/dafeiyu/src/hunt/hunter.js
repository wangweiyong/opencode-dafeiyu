import { attacks, counter, defense, skills } from "./catalog.js"
import { clamp, danger, ease, limits, mix } from "./monster.js"

export function hunter(loadout) {
  const kit = [...new Set(loadout)].sort()
  const blades = kit.filter((k) => attacks[k])
  if (
    kit.some((key) => !skills[key]) ||
    kit.length !== 6 ||
    blades.length !== 2 ||
    kit.filter((k) => defense[k]).length !== 2 ||
    kit[4][0] !== "E" ||
    kit[5][0] !== "T"
  )
    throw Error("请选择两招刀法、两招生存、一个条件和一个收益")
  return {
    kit,
    blades,
    trigger: kit[5],
    effect: kit[4],
    hp: 85,
    stamina: 85,
    dir: 1,
    x: 220,
    z: 12,
    move: "guard",
    age: 0,
    duration: 0,
    cooldown: { D1: 0, D2: 0, D3: 0, D4: 0 },
    last: "",
    chain: 0,
    travel: 0,
    bonus: "",
    remaining: 0,
    shield: 0,
    poise: false,
    boost: false,
    hit: 0,
    delay: 0,
    air: 0,
  }
}

export function effect(p, key, emit) {
  if (p.trigger !== key || p.move === "E4" || p.hp <= 0) return
  const e = p.effect
  if (e === "E1") p.stamina = Math.min(85, p.stamina + 12)
  if (e === "E2") for (const id in p.cooldown) p.cooldown[id] = Math.max(0, p.cooldown[id] - 33)
  if (e === "E3" || e === "E4" || e === "E5") {
    p.bonus = e
    p.remaining = e === "E4" ? 81 : Infinity
  }
  emit("proc", { key: e, trigger: key })
}

function use(p, key) {
  const d = defense[key]
  return p.kit.includes(key) && !p.cooldown[key] && p.stamina >= d.cost
}
function depth(p, b) {
  const preferred = p.z > b.z ? 1 : -1
  return Math.abs(p.z + preferred * 70) > limits.depth ? -preferred : preferred
}
export function contact(p, b, a) {
  const dx = (b.x - p.x) * p.dir
  const dz = Math.abs(p.z - b.z)
  if (dx < 44 || dx > 152 + a.reach) return false
  if (!a.arc) return dz <= 28
  return dz <= Math.min(118, 22 + a.arc * 0.62)
}

function decide(p, b, tells) {
  const distance = Math.abs(p.x - b.x)
  const time = b.window
  const next = tells.find((t) => t.risk)
  const eta = next?.lead ?? Infinity
  const free = !tells.length
  const side = depth(p, b)
  const reach = distance - 152
  const retreat = Math.min(124, p.dir > 0 ? p.x - limits.edge : limits.far - p.x)
  const affordable = (id) => p.stamina >= attacks[id].cost
  if (tells.some((t) => t.hit.shape === "rush" && t.lead < 34) && eta > 26 && reach < 58) return "guard"
  const clear = next && next.hit.shape === "low" && eta >= 17 && eta <= 34
  if (clear && p.kit.includes("A6") && affordable("A6") && reach <= 62) return "A6"
  if (next && eta <= 26) {
    if (
      next.hit.shape === "rush" &&
      p.kit.includes("A5") &&
      !use(p, "D1") &&
      !use(p, "D3") &&
      affordable("A5") &&
      eta >= 20 &&
      eta <= 22 &&
      reach < 75
    )
      return "A5"
    if (
      next.hit.shape === "front" &&
      next.hit.width < 52 &&
      p.kit.includes("A5") &&
      affordable("A5") &&
      eta >= 22 &&
      reach < 34 &&
      !danger(next.hit, b, p.x, clamp(p.z + side * 58, -84, 84), next.extra)
    )
      return "A5"
    if (
      eta <= 20 &&
      next.hit.shape !== "rush" &&
      use(p, "D2") &&
      reach + retreat > next.hit.reach + 9 &&
      (!use(p, "D1") || next.hit.width > 70 || tells.length > 1)
    )
      return "D2"
    if (eta <= 7) {
      const canWait =
        p.trigger === "T1" && p.kit.includes("D1") && p.cooldown.D1 <= eta - 3 && p.stamina >= defense.D1.cost
      if (canWait && p.cooldown.D1) return "guard"
      if (use(p, "D3") && (p.trigger === "T2" || !use(p, "D1"))) return "D3"
      if (use(p, "D1")) return "D1"
      if (use(p, "D3")) return "D3"
    }
    if (!use(p, "D1") && !use(p, "D3") && eta <= 22 && next.hit.shape !== "rush" && use(p, "D2") && retreat > 55)
      return "D2"
    if (use(p, "D1") || use(p, "D3")) return "guard"
    if (next.hit.width < 65) {
      if (next.hit.shape === "rush" && b.age < next.hit.lock - 4) return "guard"
      return "circle"
    }
    if (retreat > 45) return "back"
  }
  if (eta <= 18) return "guard"
  if (tells.some((t) => !t.risk && t.lead <= 25)) return "guard"
  if (b.move === "roar") return "guard"
  const heavy = attacks.A4
  if (p.kit.includes("A4") && time >= heavy.hits[0][0]) {
    const spare = time - heavy.hits[0][0]
    const approach = Math.max(0, (reach - heavy.reach - heavy.step + 2) / 3.25, (Math.abs(p.z - b.z) - 60) / 3.7)
    const rest = Math.max(0, (heavy.cost - p.stamina) / 0.46) + (p.stamina < heavy.cost ? p.delay : 0)
    if (Math.max(approach, rest) <= spare) {
      if (approach > 0) return "run"
      if (!affordable("A4")) return "guard"
      return "A4"
    }
  }
  if (p.bonus === "E4" && p.stamina >= 5 && contact(p, b, counter) && eta >= 24) return "E4"
  if (b.move === "twin" && b.age < 130 && b.age > 45) return "guard"
  const options = []
  for (const id of p.blades) {
    const a = attacks[id]
    if (!affordable(id)) continue
    const first = a.hits[0][0]
    const cost = a.cost
    if (reach > a.reach + a.step - 2 || Math.abs(p.z - b.z) > (id === "A2" ? 26 : id === "A5" ? 76 : 60)) continue
    if (eta <= a.duration - 2 && !(id === "A1" && eta >= 24)) continue
    if (!free && !time && first > eta - 4) continue
    const remaining = time || Math.max(0, b.duration - b.age)
    const brace = use(p, "D4") && p.stamina >= cost + defense.D4.cost
    if (id === "A4" && time + (brace ? 32 : 0) < first - 1) continue
    if (!time && !free && first > 36) continue
    // Retain a defensive reserve unless facing a guaranteed opening.
    if (p.stamina - cost < 14 && remaining < a.duration + 10 && b.hp > a.hits[0][1]) continue
    if (!time && free && a.duration > remaining + 38 && !use(p, "D4") && id !== "A1") continue
    if (time && a.duration > remaining + 38 && first > remaining + 3 && id !== "A1" && !brace) continue
    if (id !== "A1" && time && remaining < 18 && remaining + 30 < a.duration && !use(p, "D4")) continue
    const hits = a.hits
    const total = hits.reduce((n, h) => n + h[1], 0)
    const stagger = hits.reduce((n, h) => n + h[2], 0)
    const score =
      (total * 60) / a.duration +
      stagger * (b.move === "topple" ? 0 : 0.18) +
      (p.trigger === "T3" && id === "A1" ? 5 : 0) +
      (id === "A2" && reach > 32 ? 15 : 0) +
      (id === "A5" && Math.abs(p.z - b.z) > 35 ? 8 : 0) +
      (id === "A4" && time > 0 ? 25 : 0) +
      (id === "A3" && b.move !== "topple" && b.poise >= 50 ? 13 : 0) +
      (p.trigger === "T4" && total >= 25 ? 4 : 0) -
      (p.last === id ? 8 : 0)
    options.push({ id, score })
  }
  if (options.length) return options.sort((a, b) => b.score - a.score)[0].id
  if (reach > 19 || Math.abs(p.z - b.z) > 18) return "run"
  return "guard"
}

function start(p, b, move, emit) {
  const a = attacks[move] ?? (move === "E4" ? counter : defense[move])
  p.move = move
  p.age = 0
  p.duration = a.duration
  p.hit = 0
  p.shield = 0
  p.boost = false
  p.poise = false
  p.dir = Math.sign(b.x - p.x) || p.dir
  p.startX = p.x
  p.startZ = p.z
  p.side = depth(p, b)
  p.stamina -= a.cost
  p.delay = 18
  if (defense[move]) {
    p.cooldown[move] = a.cd
    if (move === "D3") p.shield = 26
  } else {
    p.last = move
    if (move === "E4" || p.bonus === "E5") {
      p.boost = p.bonus === "E5"
      p.bonus = ""
      p.remaining = 0
    }
    if (move !== "E4" && use(p, "D4") && a.duration >= 48 && b.window < a.duration) {
      p.poise = true
      p.stamina -= defense.D4.cost
      p.cooldown.D4 = defense.D4.cd
      emit("brace", { key: "D4" })
    }
  }
  emit("action", { key: move, boost: p.boost })
}

export function hurt(p, amount, dir, launch = false) {
  p.hp = Math.max(0, p.hp - amount)
  p.chain = 0
  if (p.poise && p.hp) return
  p.move = p.hp ? "hurt" : "lost"
  p.duration = p.hp ? 26 : 64
  p.age = 0
  p.air = 0
  p.startX = p.x
  p.push = dir
  p.launch = launch
  p.shield = 0
  p.boost = false
}

export function lift(id, t) {
  if (id === "hurt") return 23 * Math.sin(Math.PI * clamp(t / 10, 0, 1))
  if (id === "D2") return 34 * Math.sin(Math.PI * clamp(t / 27, 0, 1))
  if (id === "A6") return 128 * 4 * clamp((t - 12) / 33, 0, 1) * clamp(1 - (t - 12) / 33, 0, 1)
  return 0
}

export function step(p, b, tells, emit) {
  for (const key in p.cooldown) if (p.cooldown[key]) p.cooldown[key]--
  if (p.remaining > 0 && --p.remaining <= 0) p.bonus = ""
  if (p.delay > 0) p.delay--
  else p.stamina = Math.min(85, p.stamina + (p.duration ? 0.17 : 0.46))
  const x = p.x,
    z = p.z
  if (p.duration && p.age >= p.duration) {
    p.duration = 0
    p.shield = 0
    p.poise = false
    p.boost = false
    p.air = 0
  }
  const cancel = p.move === "A1" && p.age >= 16 && p.age < 26 && tells.some((t) => t.risk && t.lead <= 16)
  if (!p.duration || cancel) {
    if (!p.duration) p.dir = Math.sign(b.x - p.x) || p.dir
    const move = cancel && p.age >= 23 && use(p, "D3") ? "D3" : decide(p, b, tells)
    if (!cancel || defense[move]) {
      if (attacks[move] || defense[move] || move === "E4") start(p, b, move, emit)
      else if (p.move !== move) {
        p.move = move
        p.age = 0
      }
    }
  }
  const id = p.move
  const t = p.age
  const a = attacks[id] ?? (id === "E4" ? counter : null)
  if (id === "run") {
    p.x += p.dir * clamp(Math.abs(b.x - p.x) - 168, 0, 3.25)
    p.z += clamp(b.z - p.z, -3.7, 3.7)
  }
  if (id === "circle") {
    // An unassisted sidestep needs room to accelerate. A tired hunter
    // cannot simply walk out of a late rush lock.
    if (t === 0) p.side = depth(p, b)
    p.z += p.side * Math.min(2.3 + p.stamina * 0.008, 1.3 + t * 0.52)
  }
  if (id === "back") p.x -= p.dir * 2.6
  if (id === "hurt" || id === "lost") p.x = p.startX + p.push * 45 * ease(t / 12)
  if (id === "hurt") p.air = lift(id, t) * (p.launch ? 2.3 : 1)
  if (id === "D1") p.z = p.startZ + p.side * 83 * ease(t / 16)
  if (id === "D2") {
    p.x = p.startX - p.dir * 124 * ease(t / 21)
    p.air = lift(id, t)
  }
  if (a) {
    const hit = a.hits[0][0]
    const reach = id === "A2" ? 16 : 20
    const step = ease((t - Math.max(0, hit - reach)) / Math.min(reach, hit)) * (p.poise ? 0.84 : 1)
    if (id === "A5") p.z = p.startZ + p.side * 58 * ease((t - 8) / 17)
    if (id === "A6") p.air = lift(id, t)
    const gap = Math.max(0, (b.x - p.x) * p.dir - 149)
    const progress = (p.x - p.startX) * p.dir
    p.x += p.dir * clamp(a.step * step - progress, 0, gap)
    for (const [on] of a.hits) if (t === on - 6) emit("swing", { key: id })
  }
  p.z = clamp(p.z, -limits.depth, limits.depth)
  p.x = clamp(p.x, limits.edge, limits.far)
  const rush = b.move === "twin" && b.threats.some((h) => b.age >= h.on && b.age < h.off)
  const traveled = Math.hypot(p.x - x, p.z - z)
  if (!rush && Math.abs(p.x - b.x) < 144 && Math.abs(p.z - b.z) < 76) {
    const sign = Math.sign(p.x - b.x) || -p.dir
    p.x = clamp(p.x + clamp(b.x + sign * 144 - p.x, -5, 5), limits.edge, limits.far)
  }
  if (
    !["hurt", "lost", "D2", "back", "E4"].includes(id) &&
    (id === "D1" || id === "A5" || id === "circle" || Math.abs(p.x - b.x) < Math.abs(x - b.x))
  ) {
    p.travel += traveled
    if (p.travel >= 80) {
      p.travel -= 80
      effect(p, "T5", emit)
    }
  }
  if (
    (id === "run" && t % 15 === 5) ||
    (id === "D1" && t === 2) ||
    (id === "D2" && t === 26) ||
    (id === "A6" && t === 45)
  )
    emit("foot")
}

export function immune(p, hit) {
  if (p.move === "D1" && p.age >= 3 && p.age <= 16) return true
  return p.move === "A6" && p.age >= 16 && p.age < 40 && hit.shape === "low"
}

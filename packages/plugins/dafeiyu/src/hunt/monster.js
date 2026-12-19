export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const mix = (a, b, t) => a + (b - a) * t
export function ease(x) {
  const u = clamp(x, 0, 1)
  return u * u * (3 - 2 * u)
}
export const limits = { left: 180, right: 780, edge: 62, far: 898, depth: 84 }
export const life = 520

// [onset, active ticks, hp, contact, reach beyond body, lateral span, flags]
// Separate active segments each get a single chance to deal damage.
export const patterns = {
  twin: {
    duration: 184,
    recovery: 130,
    enraged: 160,
    hits: [
      [54, 24, 25, "rush", 0, 34],
      [106, 24, 25, "rush", 0, 34],
    ],
  },
  lift: { duration: 127, recovery: 84, enraged: 105, hits: [[43, 5, 21, "front", 86, 52]] },
  kick: { duration: 90, recovery: 54, enraged: 73, hits: [[30, 5, 18, "rear", 92, 64]] },
  drill: {
    duration: 204,
    recovery: 96,
    enraged: 152,
    hits: [
      [48, 4, 20, "front", 100, 22],
      [78, 5, 17, "low", 94, 97],
    ],
  },
  arc: {
    duration: 162,
    recovery: 80,
    enraged: 124,
    hits: [
      [33, 5, 16, "head", 88, 94],
      [66, 5, 16, "hip", 88, 94],
    ],
  },
  topple: { duration: 150, hits: [] },
  roar: { duration: 60, hits: [] },
  dead: { duration: 128, hits: [] },
}

export function duration(move, phase) {
  const pattern = patterns[move]
  return phase === 2 && pattern?.enraged ? pattern.enraged : pattern?.duration
}

export function monster() {
  return {
    x: 676,
    z: 0,
    dir: -1,
    phase: 1,
    hp: life,
    part: 100,
    poise: 0,
    move: "idle",
    age: 0,
    duration: 67,
    threats: [],
    broken: false,
    previous: "",
    sinceRush: 3,
    sinceDrill: 2,
    window: 0,
  }
}

function threats(move, b) {
  return patterns[move].hits.map(([on, len, damage, shape, reach, width], i) => ({
    on,
    off: on + len,
    damage,
    shape,
    reach,
    width,
    dir: b.dir,
    reveal: move === "twin" && i === 1 ? 78 : 0,
    lock: shape === "rush" ? on - (i ? 11 : 22) : Math.max(0, on - 18),
    lane: b.z,
    done: false,
    atRisk: false,
  }))
}

function aim(b, p) {
  return Math.sign(p.x - b.x) || b.dir
}
export function select(b, p, random) {
  const behind = aim(b, p) !== b.dir
  const d = Math.abs(p.x - b.x)
  if (behind && d <= 245 && b.previous !== "kick" && random() < 0.6) return "kick"
  if (b.phase === 2 && (b.sinceDrill >= 3 || b.previous === "roar")) return "drill"
  if (b.sinceRush >= 3 || d > 321) return "twin"
  const pool = [
    ["lift", 3],
    ["twin", b.sinceRush > 1 ? 4 : 1],
    ["drill", b.phase === 2 ? 3 : 0],
  ].filter(([k, w]) => k !== b.previous && w)
  const point = random() * pool.reduce((n, a) => n + a[1], 0)
  let sum = 0
  for (const [key, weight] of pool) {
    sum += weight
    if (sum >= point) return key
  }
  return pool.at(-1)[0]
}
export function begin(b, p, move, emit) {
  const old = b.move
  if (move !== "topple" && move !== "dead") b.previous = move
  b.wall = false
  b.move = move
  b.age = 0
  b.duration = duration(move, b.phase)
  if (!["kick", "arc", "dead", "topple"].includes(move)) b.dir = aim(b, p)
  b.from = b.x
  b.target = b.x
  b.fromZ = b.z
  b.window = move === "topple" ? b.duration : 0
  b.broken = b.part <= 0
  b.threats = threats(move, b)
  if (move === "arc" && b.broken) b.threats.pop()
  if (move === "twin") b.sinceRush = 0
  if (move === "drill") b.sinceDrill = 0
  if (move === "topple") b.poise = 0
  if (move === "lift" || move === "drill") {
    const step = clamp(Math.abs(p.x - b.x) - 185, 0, move === "drill" ? 78 : 42)
    b.target = clamp(b.x + b.dir * step, limits.left, limits.right)
  }
  emit("boss", { key: move, old })
}

export function danger(hit, b, x, z, offset = 0) {
  const dx = (x - b.x) * hit.dir
  const dz = z - hit.lane
  if (hit.shape === "rush") return Math.abs(dz) <= hit.width && dx >= -35 && dx <= 183
  if (Math.abs(dz) > hit.width || Math.abs(dx) > 152 + hit.reach + offset) return false
  if (hit.shape === "rear" || hit.shape === "hip") return dx < 0
  return dx >= 0
}

// Predict only from a visible tell. Direction and lane may still change up to lock.
export function warnings(b, p) {
  const next = []
  for (const hit of b.threats) {
    if (hit.done || b.age < hit.reveal || b.age >= hit.off) continue
    const rush = hit.shape === "rush"
    const dx = (p.x - b.x) * hit.dir
    const inLane = Math.abs(p.z - hit.lane) <= hit.width
    const gap = rush ? Math.max(0, dx - 183) : 0
    const extra = Math.abs(b.target - b.x)
    const lead = rush
      ? Math.max(0, hit.on - b.age) +
        gap / Math.max(15, Math.abs((hit.endX ?? b.x) - b.x) / Math.max(1, hit.off - b.age))
      : hit.on - b.age
    const risk = rush ? inLane && dx >= -35 : danger(hit, b, p.x, p.z, extra)
    if (risk) hit.atRisk = true
    next.push({ hit, risk, lead, extra })
  }
  return next
}

export function advance(b, p, random, emit) {
  if (b.age >= b.duration) {
    if (b.phase === 1 && b.hp <= life / 2 && b.move !== "roar") begin(b, p, "roar", emit)
    else if (b.move === "idle") begin(b, p, select(b, p, random), emit)
    else if (b.move === "twin" && b.phase === 2) begin(b, p, "arc", emit)
    else {
      b.sinceRush++
      b.sinceDrill++
      b.window = 0
      b.threats = []
      b.move = "idle"
      b.age = 0
      b.duration = b.phase === 2 ? 5 + Math.floor(random() * 6) : 18 + Math.floor(random() * 18)
    }
  }
  const t = b.age
  if (b.move === "roar" && t === 28) {
    b.phase = 2
    emit("phase")
  }
  if (b.move === "idle" || b.move === "dead" || b.move === "roar") return
  if (b.move === "topple") {
    b.window = b.duration - t
    return
  }
  const rush = b.move === "twin"
  if (rush && t === 78) {
    b.dir = aim(b, p)
    b.threats[1].dir = b.dir
    b.from = b.x
    b.fromZ = b.z
    emit("turn")
  }
  for (const hit of b.threats) {
    if (t < hit.reveal || t >= hit.off) continue
    if (hit.shape === "rush") {
      if (t <= hit.lock) {
        hit.lane = clamp(p.z, -68, 68)
        // Commit well beyond the locked target. Only a target pressed up
        // against the edge can bait a collision before the bull brakes.
        const distance = Math.abs(p.x - b.x)
        const room = hit.dir > 0 ? limits.right - b.x : b.x - limits.left
        const travel = Math.max(405, distance + 246)
        hit.endX = b.x + hit.dir * (room < distance + 112 ? travel : Math.min(room, travel))
      }
      if (t >= hit.on) {
        const progress = (t - hit.on + 1) / (hit.off - hit.on)
        const x = mix(b.from, hit.endX, progress)
        b.x = clamp(x, limits.left, limits.right)
        b.z = hit.lane
        if (x !== b.x) b.wall = true
      } else b.z = mix(b.fromZ, hit.lane, ease((t - hit.reveal) / Math.max(1, hit.on - hit.reveal)))
    } else if (t <= hit.lock && hit.shape !== "hip" && hit.shape !== "head") {
      hit.lane = clamp(p.z, b.z - 45, b.z + 45)
    }
    if (t === hit.on) emit("slam", { key: b.move, shape: hit.shape, dir: hit.dir })
  }
  if (!rush) b.x = mix(b.from, b.target, ease(t / b.threats[0].on))
  // Windows start as the last attack lands, including the visible follow-through.
  const opening = { lift: 43, kick: 30, drill: 78, arc: 66, twin: 130 }[b.move]
  b.window = t >= opening ? b.duration - t : 0
  if (b.move === "arc" && b.broken && t === 66) emit("fizzle")
}

export function pose(b) {
  // Compress only the recovery. Both contact frames and the final drawing
  // stay synchronized with the simulation and the action viewer.
  const pattern = patterns[b.move]
  const start = pattern?.recovery
  const t =
    b.phase === 2 && b.age >= start
      ? Math.round(mix(start, pattern.duration - 1, (b.age - start) / (pattern.enraged - 1 - start)))
      : b.age
  if (b.move === "twin") {
    if (t < 54) return ["paw", t]
    if (t < 72) return ["gallop", t - 54]
    // Reach the front-facing cel before the direction flips on tick 78.
    if (t < 78) return ["brake", (t - 72) * 3]
    if (t < 106) return ["turn", Math.round(((t - 78) * 20) / 28)]
    if (t < 130) return ["gallop", (t - 106) % 20]
    return ["land", t - 130]
  }
  if (b.move === "idle") return ["idle", t]
  return [b.move, t]
}

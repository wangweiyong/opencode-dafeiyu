import { clamp, ease, mix } from "./monster.js"
import { cheer, positions } from "./cels.js"

export function direct(hunt) {
  const shots = []
  const cues = []
  let bv = 0
  let oldP = 85,
    oldB = hunt.frames[0].b.hp
  let read = 0
  const turn = pivots(hunt.frames)
  for (const [i, frame] of hunt.frames.entries()) {
    const { p, b } = frame
    const { hunter, beast } = positions(p, b, turn.p.get(i), turn.b.get(i))
    const bx = i > 0 ? beast.x - shots[i - 1].beast.x : 0
    bv = mix(bv, bx, 0.48)
    if (p.move === "win" && p.age === 27) cues.push({ type: "foot", at: i, dir: p.dir })
    if (p.move === "win" && p.age === cheer) cues.push({ type: "cheer", at: i })
    if (b.warning && b.lead === 18 && hunt.frames[i - 1] !== frame) cues.push({ type: "tell", at: i })
    if (b.clip === "gallop" && b.at % 10 === 4 && hunt.frames[i - 1] !== frame) cues.push({ type: "hoof", at: i })
    if (b.clip === "paw" && [24, 40, 51].includes(b.at) && hunt.frames[i - 1] !== frame)
      cues.push({ type: "scrape", at: i })
    while (read < hunt.events.length && hunt.events[read].at === i) {
      cues.push(hunt.events[read++])
    }
    oldP = Math.max(p.hp, oldP - Math.max(0.12, (oldP - p.hp) * 0.042))
    oldB = Math.max(b.hp, oldB - Math.max(0.45, (oldB - b.hp) * 0.038))
    shots.push({
      ...frame,
      celebration: p.move === "win" ? p.age - cheer : undefined,
      retreat: i >= hunt.end && b.hp ? i - hunt.end : undefined,
      hunter,
      beast,
      oldP,
      oldB,
      bv,
    })
  }
  frameCamera(shots)
  closeUps(shots, cues)
  return { shots, cues }
}

// Cover reversals with a front-facing drawing on the pivot foot. Rush braking
// and the second charge already contain their own turn animation.
function pivots(frames) {
  const keys = { p: new Map(), b: new Map() }
  for (let i = 1; i < frames.length; i++) {
    for (const id of ["p", "b"]) {
      const hero = id === "p"
      const f = frames[i][id]
      if (f.dir === frames[i - 1][id].dir || (!hero && f.move === "twin" && f.age === 78)) continue
      const width = hero ? 7 : 12
      for (let j = -width; j < width; j++) {
        const data = frames[i + j]?.[id]
        if (!data) continue
        if (hero && ["hurt", "lost", "win"].includes(data.move)) continue
        if (hero && data.move === "D3" && data.age < 24) continue
        keys[id].set(i + j, width - Math.abs(j))
      }
    }
  }
  return keys
}

// A single focal length for the whole encounter. Sweep the stage bounds
// both ways to anticipate a long charge, with no impulse from hits or turns.
function frameCamera(shots) {
  const speed = 6
  const bounds = shots.map(({ beast: m, hunter: h }) => ({
    lo: Math.min(h.x - 160, m.x + m.flip * m.dx * m.scale, m.x + m.flip * (m.dx + m.w) * m.scale),
    hi: Math.max(h.x + 160, m.x + m.flip * m.dx * m.scale, m.x + m.flip * (m.dx + m.w) * m.scale),
  }))
  const reserve = (a, b) => {
    a.lo = Math.min(a.lo, b.lo + speed)
    a.hi = Math.max(a.hi, b.hi - speed)
  }
  for (let i = 1; i < bounds.length; i++) reserve(bounds[i], bounds[i - 1])
  for (let i = bounds.length - 2; i >= 0; i--) reserve(bounds[i], bounds[i + 1])
  const width = Math.max(1540, ...bounds.map((b) => b.hi - b.lo))
  const zoom = 1540 / width
  let x = 800
  const centers = bounds.map((b) => {
    x = clamp(x, b.hi - width / 2, b.lo + width / 2)
    return x
  })
  for (const [i, shot] of shots.entries()) {
    let sum = 0
    for (let k = -9; k <= 9; k++) sum += centers[clamp(i + k, 0, centers.length - 1)]
    shot.cx = sum / 19
    shot.cy = 740 - 290 / zoom
    shot.zoom = zoom
  }
}

// Only resolved evasions and unguarded launches earn a close-up. Anchor
// each shot once, so a changing silhouette cannot shake the lens.
function closeUps(shots, cues) {
  for (const cue of cues) {
    const evade = cue.type === "dodge"
    const launch = cue.launch
    if (!evade && !launch) continue
    // A dodge is confirmed at the end of the active frames. Center the
    // close-up on the actual pass, before the bull has cleared the player.
    let at = cue.at
    if (evade) {
      while (at > 0 && shots[at].b.move === cue.attack && shots[at].b.age > cue.on) {
        const { b, p } = shots[at]
        if (cue.shape === "rush" && (p.x - b.x) * b.dir >= 95) break
        at--
      }
    }
    const peak = launch ? 10 : 5
    const end = launch ? 31 : 23
    const anchor = shots[Math.min(shots.length - 1, at + peak)]
    const x = clamp(800 + (anchor.hunter.x - anchor.cx) * anchor.zoom * 1.55, 30, 1570)
    const y = clamp(450 + (anchor.hunter.y - 130 - anchor.cy) * anchor.zoom * 1.56, 470, 894)
    for (let t = -7; t < end; t++) {
      const shot = shots[at + t]
      if (!shot) continue
      const amount = ease((t + 8) / (peak + 8)) * (1 - ease((t - peak - 3) / (end - peak - 3)))
      const scale = 1 + amount * (launch ? 0.83 : 0.61)
      if (scale > (shot.focus?.scale ?? 1)) shot.focus = { x, y, scale, kind: launch ? "launch" : "evade" }
    }
  }
}

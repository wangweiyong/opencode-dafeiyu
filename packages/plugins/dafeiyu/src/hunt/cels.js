import { clamp, ease, mix } from "./monster.js"
import hero from "../../assets/hunt/hero.json"
import bull from "../../assets/hunt/bull.json"
import storm from "../../assets/hunt/storm.json"

export const atlases = { hero, bull, storm }
const landing = 32
export const cheer = landing + hero.frames.win.findIndex(([index]) => hero.names[index] === "hunter11")
const sceneWidth = 1600
export function actor(name, clip, t, dir, x, y, scale) {
  const a = atlases[name]
  const seq = a.frames[clip]
  const tick = Math.max(0, Math.floor(t))
  const hold = clip === "lost" || clip === "dead" || clip === "win"
  const [index, ax, ay, tx, ty, intact] = seq[hold ? Math.min(tick, seq.length - 1) : tick % seq.length]
  const [page, sx, sy, w, h, dx, dy] = a.atlas[index]
  const flip = name === "hero" ? dir : -dir
  return {
    name,
    index,
    intact,
    key: name + page,
    sx,
    sy,
    w,
    h,
    dx,
    dy,
    x,
    y,
    flip,
    scale,
    ax: x + ax * scale * flip,
    ay: y + ay * scale,
    tx: x + tx * scale * flip,
    ty: y + ty * scale,
  }
}

export function positions(p, b, pivotP, pivotB) {
  // Leave space for a large silhouette in a side-on projection.
  const side = Math.sign(b.x - p.x) || p.dir
  const space = 53 * ease((408 - Math.abs(b.x - p.x)) / 240) * ease(Math.abs(b.x - p.x) / 120)
  const retreat = p.move === "win" ? 150 * ease(p.age / 24) : 0
  const hop = p.move === "win" && p.age < landing
  const px = (p.x * sceneWidth) / 960 - side * (space + retreat)
  const bx = (b.x * sceneWidth) / 960 + side * space
  const py = 747 + p.z * 0.48
  const by = 740 + b.z * 0.48
  const clip = hop ? "D2" : pivotP == null ? p.clip : "pivot"
  const age = hop ? p.age : p.move === "win" ? p.age - landing : (pivotP ?? p.age)
  const jump = hop ? 42 * Math.sin(Math.PI * clamp(age / 27, 0, 1)) : p.air
  const hunter = actor("hero", clip, age, p.dir, px, py - jump, 1.045 + p.z * 0.00057)
  const beast = actor(
    b.phase === 1 ? "bull" : "storm",
    pivotB == null ? b.clip : "pivot",
    pivotB ?? b.at,
    b.dir,
    bx,
    by,
    1.24,
  )
  hunter.floor = py
  beast.floor = by
  return { hunter, beast }
}

// Look back up to 50 ms along this swing. The fast part of a sweep can
// cross the silhouette just before its damage tick, especially after a leap.
export function bladeContact(player, target, history) {
  for (let i = 0; i <= Math.min(3, history.length); i++) {
    const frame = i ? history.at(-i) : { p: player, b: target }
    if (frame.p.move !== player.move) break
    const { beast: b, hunter: h } = positions(frame.p, frame.b)
    const rows = atlases[b.name].outline[b.index]
    for (let n = 12; n <= 40; n++) {
      const x = mix(h.ax, h.tx, n / 40)
      const y = mix(h.ay, h.ty, n / 40)
      const row = rows[Math.floor(((y - b.y) / b.scale - b.dy) / 5)]
      if (!row) continue
      const local = ((x - b.x) * b.flip) / b.scale - b.dx
      for (let k = 0; k < row.length; k += 2) if (local >= row[k] && local <= row[k + 1]) return { x, y }
    }
  }
}

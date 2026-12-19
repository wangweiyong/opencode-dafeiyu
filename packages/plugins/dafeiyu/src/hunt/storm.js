import { atlases } from "./cels.js"
import { clamp, ease, mix, patterns } from "./monster.js"
import { bolt, glow, palette } from "./paint.js"

// Shoulder plate, hind quarter and trailing hoof in each cel's foot space.
// A head socket alone can't track the back through a kick or a gallop.
const anchors = {
  paw0: [-43, -160, 112, -161, 151, -14],
  paw1: [-46, -166, 102, -156, 154, -14],
  paw2: [-15, -130, 118, -147, 205, -12],
  paw3: [-3, -102, 107, -174, 201, -12],
  lift0: [-40, -153, 104, -154, 156, -13],
  lift1: [-67, -169, 68, -142, 165, -14],
  lift2: [-111, -205, 42, -163, 161, -14],
  lift3: [-25, -147, 112, -157, 208, -14],
  gore0: [3, -152, 124, -155, 172, -13],
  gore1: [-89, -143, 71, -141, 193, -12],
  gore2: [-87, -198, 39, -142, 154, -12],
  gore3: [-69, -275, 16, -177, 87, -13],
  turn0: [-87, -144, 86, -144, 113, -13],
  turn1: [-11, -158, 101, -147, 178, -12],
  turn2: [-17, -112, 93, -209, 109, -81],
  turn3: [-22, -127, 91, -220, 270, -205],
  gallop0: [-43, -172, 75, -215, 272, -178],
  gallop1: [-42, -141, 75, -176, 231, -121],
  gallop2: [-46, -128, 63, -149, -3, -29],
  gallop3: [-59, -177, 89, -147, 220, -12],
  fall0: [-87, -87, 48, -120, -24, -10],
  fall1: [-31, -114, 108, -146, 171, -13],
  fall2: [-19, -91, 81, -93, 58, -11],
  fall3: [-20, -84, 132, -89, 285, -35],
  pulse0: [-39, -154, 111, -142, 155, -14],
  pulse1: [-62, -163, 61, -141, 186, -12],
  pulse2: [-2, -89, 99, -140, 224, -10],
  pulse3: [-42, -114, 108, -140, 278, -11],
}

export function mantle(c, m, tick, clip, age) {
  if (m.name !== "storm") return
  const strength = clip === "dead" ? 1 - ease(age / 19) : clip === "topple" ? 0.23 : 1
  if (!strength) return
  const key = atlases.storm.names[m.index]
  const [sx, sy, hx, hy, fx, fy] = anchors[key]
  const ax = ((m.ax - m.x) * m.flip) / m.scale
  const ay = (m.ay - m.y) / m.scale
  const run = clip === "gallop"
  const wave = Math.sin(tick * 0.15)
  const crest = run ? 1 : 0.72 + 0.15 * wave
  const seed = Math.floor(tick / 6) * 7319
  const top = Math.min(sy - 135, ay - 38) - 12 * wave
  const back = hy - 102 + 16 * wave
  const side = sx - 72 - wave * 12
  const rear = hx + 91 + 15 * Math.cos(tick * 0.22)
  const ripple = Math.cos(tick * 0.29)
  c.save()
  c.translate(m.x, m.y)
  c.scale(m.scale * m.flip, m.scale)
  c.globalAlpha *= strength
  const gold = palette.gold
  glow(c, sx, top + 30, 167, 103, gold, 0.46 * crest)
  glow(c, hx + 17, hy - 43, 150, 123, gold, 0.38 * crest)
  // On the front view the arcs split at the crown instead of the shoulder.
  const front = key === "turn0"
  const root = front ? 0 : ax
  const high = front ? ay - 43 : ay - 13
  bolt(c, root, high, sx, top, seed, crest, gold, 1.56)
  bolt(c, front ? root : sx, front ? high : top, hx + 7, back, seed + 810, crest, gold, 1.65)
  bolt(c, hx + 7, back, rear, hy - 7, seed + 2040, crest, gold, 1.92)
  bolt(c, rear, hy - 7, fx, fy, seed + 90, crest * 0.82, gold, 1.49)
  bolt(c, sx, top, side, sy + 27, seed + 481, 0.44 - wave * 0.24, gold, 1.65)
  bolt(c, side, sy + 27, sx + 27, sy + 67, seed + 815, 0.52 - wave * 0.24, gold, 1.83)
  bolt(c, sx + 27, sy + 67, hx + 26, hy + 5, seed + 388, 0.55 - wave * 0.2, gold, 1.48)
  bolt(c, hx + 7, back, sx + 42, sy - 21, seed + 219, 0.34 + ripple * 0.23, gold, 2.06)
  bolt(c, side, sy + 27, sx - 19, Math.min(-7, sy + 154), seed - 344, 0.46 - ripple * 0.28, gold, 1.99)
  if (!front) {
    bolt(
      c,
      hx + 7,
      back,
      rear + (run ? 125 : 49),
      back - 42 * wave,
      seed + 757,
      crest * (0.45 + ripple * 0.28),
      gold,
      1.81,
    )
  }
  if (run) {
    const ground = Math.max(fx + 58, rear + 24) + 33 * ripple
    bolt(c, rear, hy - 7, rear + 181, hy + 48, seed + 433, 0.85, gold, 1.69)
    bolt(c, fx, fy, ground, -5, seed - 321, 0.88, gold, 1.95)
    bolt(c, ground, -5, ground + 153, -43 - 41 * wave, seed + 438, 0.7, gold, 1.8)
    glow(c, ground, -6, 122, 28, gold, 0.98)
    glow(c, ground, -6, 47, 13, "#fff2bf", 0.97)
  }
  for (const [x, y] of [
    [sx, top],
    [hx + 7, back],
    [fx, fy],
    [side, sy + 27],
  ]) {
    glow(c, x, y, 41, 37, gold, crest * 0.8)
    glow(c, x, y, 31, 4, "#ffef9a", crest)
  }
  c.restore()
}

// Build each pass from its own recorded positions. Scrubbing and hit stop
// must leave the charge on the street, independent of camera or facing.
export function rushTrail(shots, i, cue) {
  if (cue.type !== "slam" || cue.shape !== "rush" || i < cue.at) return
  const first = shots[cue.at]
  if (first.b.phase !== 2) return
  const hit = patterns.twin.hits.find(([on]) => on === first.b.age)
  if (!hit) return
  const stop = hit[0] + hit[1]
  let last = cue.at
  while (last < i) {
    const next = shots[last + 1].b
    if (next.move !== "twin" || next.age >= stop) break
    last++
  }
  if (i - last >= 46) return
  return { from: shots[cue.at - 1].beast.x, to: shots[last].beast.x, ground: first.beast.floor, age: i - last }
}

export function trail(c, track, tick) {
  const { from, to, ground, age } = track
  const distance = Math.abs(to - from)
  if (distance < 1 || age >= 46) return
  c.save()
  c.translate(from, ground)
  c.scale(Math.sign(to - from), 1)
  c.globalAlpha *= ease(distance / 105) * (1 - ease(age / 46))
  const seed = Math.floor(tick / 5) * 5371
  const color = palette.gold
  // Draw the newest section under the hind hooves. Older branches cool
  // in place, exposing the wet reflection as the charge moves away.
  const end = distance - 112
  for (let x = -212; x < end; x += 129) {
    const u = Math.min(x + 129, end)
    const fade = clamp(1 - (end - x) / 1240, 0.34, 1)
    const mid = mix(x, u, 0.5)
    const y = -19 - 14 * Math.sin(x + tick * 0.11)
    const h = -47 - 41 * Math.cos(x * 1.21 + tick * 0.15) - 25 * fade
    const fork = x - 12 + 39 * Math.sin(x * 0.76 + tick * 0.13)
    glow(c, mid, y, 153, 65, color, fade * 0.76)
    glow(c, mid, 21, 114, 14, color, fade * 0.66)
    glow(c, mid, 53, 81, 60, color, fade * 0.23)
    bolt(c, x, -5, mid, y, seed + x, fade, color, 1.86)
    bolt(c, mid, y, u, -5, seed - x, fade, color, 2.12)
    bolt(c, mid, y, fork, h, seed + x * 41, fade, color, 1.92)
    bolt(c, fork, h, fork - 76, h - 17, seed + x * 83, fade * 0.61, color, 1.58)
    bolt(c, x, 8, u, 13, seed + x - 561, fade * 0.4, color, 1.53)
    for (let j = 0; j < 5; j++) {
      const t = ((tick + j * 13 + Math.abs(x)) % 37) / 37
      const sx = mid + 52 * Math.sin(x + j * 13) - t * 43
      const sy = y - t * (60 + j * 21)
      glow(c, sx, sy, 10, 13, color, fade * (1 - t))
      glow(c, sx, sy, 4, 6, "#fff4ca", 1 - t)
    }
  }
  c.restore()
}

import { bolt, dust, fx, glow, palette, sparks, tau } from "./paint.js"
import { clamp, ease } from "./monster.js"
import { rng } from "./hunt.js"

export function cueState(run, i) {
  const info = { events: [], bright: 0, hurt: 0, swing: 0, echoes: [], kick: 0, brace: 0 }
  if (!run) return info
  for (const cue of run.cues) {
    if (cue.at > i) break
    const t = i - cue.at
    if (t >= 104) continue
    info.events.push({ cue, t, shot: run.shots[cue.at] })
    if (cue.type === "cut") {
      const heavy = cue.amount >= 25
      info.bright = Math.max(info.bright, (heavy ? 0.42 : 0.31) * clamp(1 - t / 9, 0, 1))
      info.kick += cue.dir * (heavy ? 12 : 5) * ease(t / 4) * (1 - ease((t - 4) / 13))
    }
    if (cue.type === "block") info.brace -= cue.dir * 9 * ease(t / 4) * (1 - ease((t - 6) / 13))
    if (cue.type === "wound") info.hurt = Math.max(info.hurt, 0.56 * clamp(1 - t / 11, 0, 1))
    if (cue.type === "swing") info.swing = 1 - ease((t - 9) / 10)
  }
  for (const dt of [3, 6, 9]) {
    if (i >= dt && run.shots[i].p.age >= dt) info.echoes.push(run.shots[i - dt].hunter)
  }
  return info
}
function streak(c, x, y, dir, length, power, color) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 12
    glow(c, -length * 0.27, a, length * (i % 2 ? 0.62 : 0.54), 2 + 2 * (i % 3), color, power * (i % 2 ? 0.5 : 0.95))
  }
  c.restore()
}

// White ignition, long red horizontal flare, then a dim afterimage.
// The line is a lens effect. Its length never represents attack reach.
export function warning(c, m, shape, lead) {
  if (!shape || lead <= 0 || lead > 19) return
  const rear = shape === "rear" || shape === "hip"
  const x = rear ? m.x + m.flip * 155 * m.scale : m.ax
  const y = rear ? m.y - (shape === "hip" ? 163 : 191) * m.scale : m.ay
  const t = 19 - lead
  const flash = ease((t + 1) / 2) * (1 - ease((t - 1) / 6))
  const peak = ease((t + 1) / 4) * (1 - ease((t - 5) / 11))
  const tail = ease((t + 1) / 3) * (1 - ease((t - 6) / 13))
  const reach = 265 + 609 * ease(t / 5)
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = "lighter"
  const beam = c.createLinearGradient(-reach, 0, reach, 0)
  for (const [stop, color] of [
    [0, "#ee001000"],
    [0.18, "#ff00122d"],
    [0.38, "#ff1b3aad"],
    [0.5, "#ffd9ceff"],
    [0.62, "#ff1b3aad"],
    [0.82, "#ff00122d"],
    [1, "#ee001000"],
  ])
    beam.addColorStop(stop, color)
  glow(c, 0, 0, reach, 57, "#fd0014", tail * 0.83)
  glow(c, 0, 0, reach, 21, "#ff0021", peak * 0.9)
  glow(c, 0, 0, 238, 118, "#ff0016", tail)
  glow(c, 0, 0, 176, 107, "#ffa494", flash)
  glow(c, 0, 0, 126, 71, "#fff2ee", flash)
  glow(c, 0, 0, 54, 32, "#ffebca", peak)
  c.fillStyle = beam
  c.globalAlpha = peak
  c.fillRect(-reach, -2.1, reach * 2, 4.2)
  c.globalAlpha = tail * 0.37
  c.fillRect(-reach, -19, reach * 2, 1.6)
  c.fillRect(-reach, 18, reach * 2, 1.6)
  c.globalAlpha = peak
  glow(c, 0, 0, reach * 0.78, 4.5, "#ffe5db", 1)
  c.restore()
}

// Curved ribbons of displaced air peel away from the point of the dodge.
function slipstream(c, h, t, dir) {
  if (t < 0 || t >= 24) return
  const fade = 1 - ease(t / 24)
  c.save()
  c.translate(h.x, h.floor - 67)
  c.scale(dir, 1)
  c.globalCompositeOperation = "lighter"
  const light = c.createLinearGradient(-219, 0, 118, 0)
  light.addColorStop(0, "#318aff00")
  light.addColorStop(0.55, "#259ef9")
  light.addColorStop(0.79, "#c9ffff")
  light.addColorStop(1, "#4fd2ff00")
  c.fillStyle = light
  for (let i = 0; i < 3; i++) {
    const y = 34 - t * (1.2 + 1.3 * i) + i * 17
    c.globalAlpha = fade * (i === 0 ? 0.86 : 0.45)
    c.beginPath()
    c.moveTo(-222, y - 52)
    c.bezierCurveTo(-91, y + 13, 189, y + 10, 79 + t * 2, y - 65)
    c.bezierCurveTo(164, y + 27 - i * 4, -89, y + 32 - i * 5, -222, y - 52)
    c.fill()
  }
  c.restore()
}

function wake(c, shot) {
  const { beast: m, b } = shot
  const gold = b.phase === 2
  const color = gold ? "#ffb038" : "#e3c596"
  const random = rng(2201)
  const speed = ease((Math.abs(shot.bv) - 4) / 19)
  c.save()
  c.translate(m.x, m.floor)
  c.scale(-b.dir, 1)
  for (let i = 0; i < (gold ? 29 : 16); i++) {
    const cycle = (shot.tick * 0.061 + random()) % 1
    const y = -12 - random() * 237 - 41 * cycle
    const x = 65 + 502 * cycle
    const alpha = Math.sin(cycle * Math.PI) * speed
    glow(c, x, y, 54 + 225 * random(), 1.5 + 3 * random(), color, alpha * 0.71)
    if (gold) glow(c, x - 51, y, 8, 4, "#ffe4ac", alpha)
  }
  glow(c, 224, -14, 375, 34, color, speed * 0.5)
  c.restore()
}

function swing(c, art, run, i, age, cue) {
  const shot = run.shots[i]
  const h = shot.hunter
  const heavy = cue.key === "A4" || cue.key === "A6"
  const scale = heavy ? 1.26 : 1
  const life = heavy ? 23 : 17
  if (age > life || shot.p.move !== cue.key) return
  const alpha = ease(age / 5) * (1 - ease((age - 7) / (life - 7)))
  if (cue.key === "A2") {
    fx(c, art, 2, h.tx - h.flip * 85, h.ty, 501, 164, -0.02 * h.flip, alpha, h.flip)
    streak(c, h.tx - 120 * h.flip, h.ty, h.flip, 271, alpha, palette.blue)
  } else if (cue.key === "A5") {
    fx(c, art, 1, h.x + 62 * h.flip, h.ay, 536, 334, 0.19 * h.flip, alpha, h.flip)
  } else {
    const start = Math.max(0, i - Math.min(age + 1, 9))
    c.save()
    c.globalCompositeOperation = "lighter"
    // Sweep a continuous edge through the recorded tips. Hit stop holds
    // the same cel for several ticks and must not add extra light.
    for (let j = start + 1; j <= i; j++) {
      const a = run.shots[j - 1].hunter
      const b = run.shots[j].hunter
      if (a.tx === b.tx && a.ty === b.ty) continue
      const prev = run.shots[Math.max(start, j - 2)].hunter
      const next = run.shots[Math.min(i, j + 1)].hunter
      const u = (j - start) / (i - start)
      const tail = (1 - u) * 0.7
      c.globalAlpha = alpha * (0.08 + 0.64 * u)
      c.beginPath()
      c.moveTo(a.tx, a.ty)
      c.bezierCurveTo(
        a.tx + (b.tx - prev.tx) / 6,
        a.ty + (b.ty - prev.ty) / 6,
        b.tx - (next.tx - a.tx) / 6,
        b.ty - (next.ty - a.ty) / 6,
        b.tx,
        b.ty,
      )
      c.lineWidth = 4 * u + 0.8
      c.strokeStyle = "#b2f3ff"
      c.stroke()
      c.lineTo(b.ax + (b.tx - b.ax) * tail, b.ay + (b.ty - b.ay) * tail)
      c.lineTo(a.ax + (a.tx - a.ax) * tail, a.ay + (a.ty - a.ay) * tail)
      const g = c.createLinearGradient(b.tx, b.ty, b.ax, b.ay)
      g.addColorStop(0, "#abf6ffed")
      g.addColorStop(0.085, "#1097f7df")
      g.addColorStop(0.46, "#0253ce6c")
      g.addColorStop(1, "#102e7800")
      c.fillStyle = g
      c.fill()
    }
    c.restore()
    const up = cue.key === "A3" || cue.key === "E4" || (cue.key === "A1" && shot.p.age < 22)
    fx(
      c,
      art,
      0,
      h.x + 100 * h.flip,
      h.floor - shot.p.air - 129,
      332 * scale,
      324 * scale,
      (up ? -0.34 : 0.32) * h.flip,
      alpha * 0.68,
      -h.flip,
    )
  }
  glow(c, h.tx, h.ty, 94, 84, palette.blue, alpha * 0.94)
}

function charge(c, art, shot, t) {
  const { hunter: h, p } = shot
  if (p.move === "D3") {
    const a = ease(p.age / 6) * (1 - ease((p.age - 24) / 10))
    glow(c, h.ax, h.ay, 74, 197, palette.blue, a * 0.71)
    fx(c, art, 2, h.ax, h.ay - 53, 273, 98, -1.46 * h.flip, a * 0.69)
  }
  if (p.move === "A4" && p.age < 112) {
    const power = ease(p.age / 96)
    const n = Math.floor(t * 19)
    for (let k = 0; k < 22; k++) {
      const r = 1 - ((p.age * 1.51 + k * 7) % 23) / 23
      const angle = k * 11.1
      const x = h.ax + Math.sin(angle) * r * 134
      const y = h.ay + Math.cos(angle) * r * 119
      glow(c, x, y, 9, 9, palette.blue, power * (1 - r))
    }
    bolt(c, h.ax, h.ay, h.tx, h.ty, n, power, palette.blue)
    fx(c, art, 2, h.ax, h.ay - 11, 328, 185, 0, power * 0.71, h.flip)
    glow(c, h.ax, h.ay, 149, 138, palette.blue, power * 0.57)
  }
}
export function effects(c, art, run, i, info) {
  if (!run) return
  const current = run.shots[i]
  charge(c, art, current, i / 60)
  if (current.b.move === "twin" && Math.abs(current.bv) > 4) wake(c, current)
  for (const { cue, t, shot } of info.events) {
    const h = shot.hunter,
      m = shot.beast
    const x = h.x,
      y = h.y
    const k = cue.type
    const fade = 1 - ease(t / 16)
    if (k === "cut" || k === "wound" || k === "block") {
      const cut = k === "cut"
      const block = k === "block"
      const heavy = cue.amount >= 25
      const color = cut ? palette.gold : block ? palette.blue : palette.red
      const a = cut ? cue.spark.x : block ? h.ax + 34 * h.flip : x + h.flip * 36
      const b = cut ? cue.spark.y : y - 123
      const s = heavy ? 1.36 : 1
      const dir = cut ? h.flip : -h.flip
      if (t < 21) {
        glow(c, a, b, 146 * s, 144 * s, color, fade * 0.59)
        glow(c, a, h.floor, 184 * s, 26 * s, color, fade * 0.61)
        if (block) fx(c, art, 11, a, b, 271 + t * 6, 271 + t * 6, 0.68 * dir, fade * 0.79, dir)
        else {
          glow(c, a, b, 112 * s, 20 * s, palette.white, fade * 0.34)
          fx(c, art, 5, a, b, 286 * s, 221 * s, Math.PI * 0.2 * dir, fade * 0.61, dir)
          fx(c, art, 2, a, b, 347 * s, 192 * s, -dir * 0.73, fade * 0.52, dir)
        }
      }
      if (t < 42) sparks(c, a, b, t / 42, cue.at, heavy ? 21 : 11, dir, color)
      if (heavy) dust(c, a, h.floor, 247, t / 30)
    }
    if (cue.launch) {
      sparks(c, x, y - 97, t / 36, cue.at + 81, 15, -h.flip, "#ffa252")
      dust(c, current.hunter.x, current.hunter.floor, 230, (t - 15) / 22)
    }
    if (k === "swing") swing(c, art, run, i, t, cue)
    if (k === "dodge" || k === "foot") {
      dust(c, x, h.floor, k === "dodge" ? 192 : 103, t / 24, k === "dodge" ? 0 : cue.dir)
      if (k === "dodge") {
        streak(c, x, y - 96, cue.dir, 198, fade * 0.65, palette.blue)
        slipstream(c, h, t, cue.dir)
      }
    }
    if (k === "hoof" || k === "scrape" || k === "wall") {
      const d = m.flip
      dust(c, m.x - d * 131, m.floor, 246, t / 25, -d)
      if (k !== "scrape") dust(c, m.x + d * 126, m.floor, 191, t / 27, -d)
      if (k === "wall") sparks(c, m.ax, m.ay, t / 35, i - t, 24, m.flip, palette.gold)
    }
    if (k === "slam" && t < 38) {
      const dir = cue.shape === "rear" || cue.shape === "hip" ? -cue.dir : cue.dir
      const x = m.x + dir * 269
      const y = m.floor - 94
      const high = cue.shape === "head" || cue.shape === "hip"
      const rush = cue.shape === "rush"
      const a = rush ? current.beast.x + dir * 243 : x
      glow(c, a, y, 285, 137, palette.red, fade * 0.84)
      glow(c, a, m.floor, 232, 44, palette.red, fade)
      if (rush || cue.shape === "front") streak(c, a, y, dir, 393, fade, palette.red)
      if (shot.b.phase === 2 && !rush && !high && t < 16) {
        const seed = cue.at + Math.floor(t / 3)
        const rear = cue.shape === "rear"
        bolt(c, rear ? x - dir * 64 : m.ax, rear ? y : m.ay, x, m.floor, seed, fade)
        bolt(c, x, m.floor, x + dir * (64 + t * 7), m.floor - 7, seed + 31, fade * 0.8)
        glow(c, x, m.floor - 6, 158, 39, palette.gold, fade * 0.83)
      }
      if (high) {
        const j = Math.floor(t / 4)
        const z = 1 - ease((t - 5) / 19)
        fx(c, art, 6 + (j % 2), x, m.floor - 464, 587, 1034, 0, z, j % 3 ? dir : -dir)
        fx(c, art, 8, x, m.floor - 29, 444, 121, 0, z * 0.87, -dir)
        glow(c, x, m.floor - 168, 183, 360, palette.gold, fade * 0.66)
        sparks(c, x, m.floor, t / 38, cue.at, 26, -dir, palette.gold)
      }
      if (cue.shape === "low") {
        glow(c, x, m.floor - 49, 311, 29, palette.red, fade)
        sparks(c, x, m.floor, t / 25, cue.at, 12, dir, palette.red)
      }
      dust(c, x, m.floor, rush ? 258 : 320, t / 28, rush ? dir : 0)
    }
    if (k === "phase") {
      const seed = Math.floor(t / 2)
      for (const d of [-1, 1])
        fx(
          c,
          art,
          8,
          m.ax + d * 166,
          m.ay - 89,
          409,
          246,
          -d * (0.37 + 0.23 * Math.sin(seed * 1.6)),
          1 - ease(t / 37),
          d,
        )
      fx(c, art, 6 + (Math.floor(seed / 3) % 2), m.ax, m.ay - 242, 549, 563, 0, 1 - ease(t / 34))
      glow(c, m.ax, m.ay, 576, 592, palette.gold, (1 - ease(t / 40)) * 0.78)
      fx(c, art, 5, m.ax, m.ay, 1024, 835, 0.72, 1 - ease(t / 27))
      sparks(c, m.ax, m.ay, t / 64, 50, 36, m.flip, palette.gold)
    }
    if (k === "break" || k === "fizzle") {
      const part = k === "break"
      const a = part ? m.ax : m.x + m.flip * 130
      const b = part ? m.ay : m.y - 206
      sparks(c, a, b, t / 49, cue.at, part ? 23 : 6, -m.flip, palette.gold)
      glow(c, a, b, 206, 206, palette.gold, fade)
      if (!part) {
        const f = 1 - ease(t / 16)
        fx(c, art, 8, a, b, 188, 92, 0.36 * m.flip, f * 0.81, -m.flip)
      }
      if (part) {
        fallingBell(c, art, m, t, shot.hunter)
        const random = rng(563)
        for (let j = 0; j < 9; j++) {
          const speed = random() * 13 - 6.5
          const lift = random() * 15
          const size = 4 + random() * 12
          if (t > 65) continue
          c.save()
          c.translate(a + t * speed, Math.min(m.floor, b - lift * t + 0.38 * t * t))
          c.rotate(t * 0.19 + j * 2)
          c.fillStyle = j % 3 ? "#cf9c51" : "#ffdb8d"
          c.globalAlpha = 1 - ease((t - 27) / 38)
          c.beginPath()
          c.moveTo(-size * 0.57, 0)
          c.lineTo(-3, -size * 0.24)
          c.lineTo(size * 0.36, 0)
          c.lineTo(0, size * 0.54)
          c.fill()
          c.restore()
        }
      }
    }
    if (k === "boss" && (cue.key === "dead" || cue.key === "topple") && t > 21)
      dust(c, m.x, m.floor, 539, (t - 21) / 37)
  }
}

function fallingBell(c, art, m, t, h) {
  const dir = Math.sign(h.x - m.x) || 1
  const y = m.floor - 15
  const bounce =
    t < 28 ? 0 : t < 39 ? 27 * Math.sin((Math.PI * (t - 28)) / 11) : t < 46 ? 9 * Math.sin((Math.PI * (t - 39)) / 7) : 0
  const fall = clamp(t / 28, 0, 1)
  const x = m.ax + dir * (104 + (1 - (1 - fall) ** 2) * 156 + Math.min(24, Math.max(0, t - 28)) * 2.4)
  const z = m.ay + (y - m.ay) * fall * fall - 66 * Math.sin(fall * Math.PI) - bounce
  c.save()
  c.globalAlpha = 1 - ease((t - 73) / 29)
  c.translate(x, z)
  c.rotate(dir * (fall * 6.3 + 1.6 * ease((t - 28) / 20)))
  c.drawImage(art.bell, -30, -54, 69, 69)
  c.restore()
  glow(c, x, z, 66, 51, palette.gold, 0.49 * (1 - ease((t - 41) / 18)))
  dust(c, x, y + 14, 101, (t - 28) / 21)
}

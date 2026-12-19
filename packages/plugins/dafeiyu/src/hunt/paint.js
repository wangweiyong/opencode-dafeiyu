import { clamp } from "./monster.js"
import { rng } from "./hunt.js"

export const tau = Math.PI * 2
export const palette = {
  blue: "#43bdff",
  gold: "#ffa738",
  white: "#d9f6ff",
  red: "#ff3620",
  violet: "#a772ff",
  dark: "#040912",
  mint: "#61ecc5",
}
export function surface(w, h) {
  const page = document.createElement("canvas")
  page.width = w
  page.height = h
  return page.getContext("2d")
}
const lamps = new Map()
function lamp(color) {
  const s = surface(192, 192)
  const a = s.createRadialGradient(96, 96, 0, 96, 96, 96)
  for (const [r, opacity] of [
    [0, "ff"],
    [0.08, "e8"],
    [0.23, "92"],
    [0.45, "48"],
    [0.69, "1a"],
    [1, "00"],
  ])
    a.addColorStop(r, color + opacity)
  s.fillStyle = a
  s.fillRect(0, 0, 192, 192)
  lamps.set(color, s.canvas)
  return s.canvas
}
export function glow(ctx, x, y, w, h, color, intensity) {
  if (intensity < 0.004) return
  ctx.save()
  ctx.globalAlpha *= Math.min(1, intensity)
  ctx.globalCompositeOperation = "lighter"
  ctx.drawImage(lamps.get(color) ?? lamp(color), x - w, y - h, w * 2, h * 2)
  ctx.restore()
}

export function shadow(ctx, x, y, w, h, alpha) {
  ctx.save()
  ctx.globalAlpha *= clamp(alpha, 0, 1)
  ctx.drawImage(lamps.get("#000000") ?? lamp("#000000"), x - w, y - h, w * 2, h * 2)
  ctx.restore()
}
export function gradient(ctx, top, bottom, from, to) {
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  return g
}

export function fx(ctx, art, id, x, y, w, h, angle = 0, opacity = 1, flip = 1) {
  if (opacity <= 0.005) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(flip, 1)
  ctx.globalAlpha *= clamp(opacity, 0, 1)
  ctx.globalCompositeOperation = "lighter"
  const tile = id % 6
  ctx.drawImage(
    id < 6 ? art.foil : art.lightning,
    (tile % 3) * 512,
    Math.floor(tile / 3) * 512,
    512,
    512,
    -w / 2,
    -h / 2,
    w,
    h,
  )
  ctx.restore()
}
export function dust(ctx, x, y, size, t, side = 0) {
  if (t < 0 || t >= 1) return
  const width = size * (0.22 + Math.sqrt(t) * 0.62)
  const a = (1 - t) ** 1.6
  const rand = rng(size * 711)
  glow(ctx, x - side * width * 0.3, y - 4, width, 17, "#8dc7ed", 0.33 * a)
  for (let i = 0; i < 14; i++) {
    const dir = side ? -side * rand() : rand() - 0.5
    const u = x + width * dir
    const v = y - (0.02 + rand() * 0.15) * size * 4 * t * (1 - t)
    if (i < 6) glow(ctx, u, v, width * 0.37, size * 0.12, "#879fbb", a * 0.16)
    glow(ctx, u, v, 4.5, 3, "#c6eaff", a * 0.9)
  }
}

export function bolt(ctx, x1, y1, x2, y2, seed, power, color = palette.gold, amp = 1) {
  const rand = rng(seed)
  const dx = x2 - x1,
    dy = y2 - y1
  const d = Math.max(0.1, Math.hypot(dx, dy))
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  ctx.globalAlpha *= clamp(power, 0, 1)
  ctx.beginPath()
  function fork(x, y, u, v, amplitude, depth) {
    if (depth < 1) {
      ctx.lineTo(u, v)
      return
    }
    const t = 0.4 + rand() * 0.2
    const jitter = amplitude * (rand() - 0.5)
    const midX = x + (u - x) * t - (jitter * dy) / d
    const midY = y + (v - y) * t + (jitter * dx) / d
    fork(x, y, midX, midY, amplitude * 0.51, depth - 1)
    fork(midX, midY, u, v, amplitude * 0.51, depth - 1)
  }
  ctx.moveTo(x1, y1)
  fork(x1, y1, x2, y2, Math.min(99, d * 0.24) * amp, Math.min(6, Math.ceil(d / 129) + 3))
  ctx.lineJoin = "bevel"
  ctx.strokeStyle = color + "18"
  ctx.lineWidth = 13
  ctx.stroke()
  ctx.strokeStyle = color + "69"
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 2.7
  ctx.stroke()
  ctx.strokeStyle = "#fff8dd"
  ctx.lineWidth = 1.25
  ctx.stroke()
  ctx.restore()
}

export function sparks(ctx, x, y, time, seed, strength, dir, color) {
  if (time < 0 || time > 1) return
  const rand = rng(seed + 777)
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  ctx.lineCap = "round"
  for (let i = 0; i < strength * 2 + 12; i++) {
    const angle = (rand() - 0.5) * Math.PI * (rand() < 0.65 ? 1 : 2) - 0.25
    const speed = (rand() * 0.88 + 0.12) * (85 + strength * 15)
    const speedX = Math.cos(angle) * speed * dir
    const speedY = Math.sin(angle) * speed - 38
    const progress = time * (1.55 + rand()) * 0.74
    const width = rand() * 2.1 + 1
    if (progress > 1) continue
    const t = 1 - (1 - progress) ** 2
    const u = Math.max(0, t - (1 - progress) * 0.18)
    const fall = progress * progress * 195
    ctx.globalAlpha = 1 - progress
    ctx.strokeStyle = i % 3 ? color : "#ffeec4"
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x + speedX * u, y + speedY * u + fall * (1 - (1 - progress) * 0.28))
    ctx.lineTo(x + speedX * t, y + speedY * t + fall)
    ctx.stroke()
  }
  ctx.restore()
}

import { ease, clamp } from "./score.js"

const tau = 2 * Math.PI
const rnd = (i) => Math.sin(124.67 * i + 47.12) * 0.5 + 0.5
export function halo(c, x, y, r, color, opacity) {
  c.save()
  c.globalAlpha = clamp(opacity)
  c.globalCompositeOperation = "lighter"
  const gradient = c.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, "#fff6dc")
  gradient.addColorStop(0.14, color + "ab")
  gradient.addColorStop(0.5, color + "35")
  gradient.addColorStop(1, color + "00")
  c.fillStyle = gradient
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}

export function lightning(c, x, y, r, seed, alpha) {
  c.save()
  c.translate(x, y)
  c.rotate(seed * 2.4)
  c.globalCompositeOperation = "lighter"
  c.globalAlpha = clamp(alpha)
  c.shadowColor = "#83caff"
  c.shadowBlur = 11
  c.strokeStyle = "#c8eaff"
  c.lineWidth = 1.4
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 1; i <= 12; i++) {
    const px = (r * (i + rnd(i * 23 + seed))) / 13
    const py = (rnd(seed + i * 17) - 0.5) * r * 0.28
    c.lineTo(px, py)
    if (i === 6) {
      c.lineTo(px + 9, py - 10)
      c.lineTo(px + 15, py - 7)
      c.lineTo(px + 24, py - 17)
      c.moveTo(px, py)
    }
  }
  c.stroke()
  c.restore()
}

export function weather(c, time) {
  c.save()
  c.lineWidth = 0.75
  c.strokeStyle = "#aacfff66"
  c.beginPath()
  for (let i = 0; i < 410; i++) {
    const z = rnd(i * 19)
    const y = ((rnd(i * 17) * 920 + time * (310 + 580 * z)) % 920) - 60
    const x = ((1500 * rnd(i * 7) + 1600 - y * 0.24) % 1500) - 30
    c.moveTo(x, y)
    c.lineTo(x - 3 * z, y + 13 * z)
  }
  c.stroke()
  c.strokeStyle = "#b1dcff"
  for (let i = 0; i < 86; i++) {
    const t = (rnd(i * 41) + time * 1.67) % 1
    c.globalAlpha = (1 - t) * 0.39
    c.beginPath()
    c.ellipse(1280 * rnd(i * 23), 545 + 172 * rnd(i * 31), 1 + 13 * t, 1 + 2 * t, 0, 0, tau)
    c.stroke()
  }
  c.restore()
}

export function sparks(c, x, y, t, duration, n, ink, water) {
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = "lighter"
  for (let i = 1; i <= n; i++) {
    const life = duration * (0.5 + 0.5 * rnd(i * 3))
    if (t > life) continue
    const dir = water ? -Math.PI * rnd(i * 5) : tau * rnd(i * 5)
    const speed = (water ? 83 : 196) * (0.28 + 0.72 * rnd(i * 17))
    const dx = Math.cos(dir) * speed,
      dy = Math.sin(dir) * speed
    const u = t / life
    const d = 1 - (1 - u) ** 3
    const a = dx * d,
      b = dy * d + u * u * (water ? 68 : 100)
    if (water && b > 3) continue
    c.globalAlpha = clamp((1 - u) * 1.6) * (water ? 0.41 : 0.79)
    c.fillStyle = i % 4 === 0 ? "#fffcdb" : ink
    const width = ((i % 3) + 1) * (1 - u * 0.7) * 0.009
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(a + dy * width, b - dx * width)
    c.lineTo(a - dx * (1 - u) * 0.31, b - (dy * (1 - u) - u * 46) * 0.31)
    c.fill()
  }
  c.restore()
}

export function arc(c, x, y, t, side, r, thrust = false) {
  if (t <= 0 || t >= 1) return
  c.save()
  c.translate(x, y)
  c.scale(side, 1)
  c.rotate(-0.13)
  c.globalCompositeOperation = "lighter"
  c.shadowColor = "#3893ff"
  c.shadowBlur = 15
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    c.globalAlpha = Math.sin(t * Math.PI) * (j === 0 ? 0.86 : 0.47)
    for (let i = 0; i <= 64; i++) {
      const u = 1 - Math.abs(i / 32 - 1)
      const edge = Math.sin(u * Math.PI) * (i < 32 ? 1 : -1) * (j === 0 ? 3.8 : 1.5)
      const a = 1.8 * u - 1.56 + (t - 0.31) * 2.68 - j * 0.14
      const radius = r + j * 9 + edge
      if (thrust) c.lineTo(30 + (radius - 30) * u * ease(t / 0.48), edge + j * 6 * u)
      else c.lineTo(radius * Math.cos(a), radius * 0.61 * Math.sin(a))
    }
    c.fillStyle = ["#beffff", "#288aff", "#81ccff"][j]
    c.fill()
  }
  c.restore()
}

function label(c, text, x, y, size, color, spacing = 0) {
  c.fillStyle = color
  c.letterSpacing = spacing + "px"
  c.font = "bold " + size + "px KaiTi,STKaiti,serif"
  c.fillText(text, x, y)
}

function meter(c, right, name, hp, max, sub, ink, detail) {
  c.save()
  c.translate(right ? 1222 : 58, 47)
  c.textAlign = right ? "right" : "left"
  label(c, name, 0, 0, 25, "#fff4d9", 3)
  label(c, hp + " / " + max, right ? -316 : 316, 0, 16, "#d3e5f0", 1)
  label(c, detail, 0, 48, 16, "#edd9ac", 1)
  c.scale(right ? -1 : 1, 1)
  c.transform(1, 0, -0.55, 1, 0, 0)
  c.fillStyle = "#0b1424de"
  c.fillRect(0, 10, 328, 11)
  c.fillStyle = ink
  c.fillRect(2, 12, (324 * hp) / max, 7)
  c.fillStyle = "#f8efd977"
  c.fillRect(2, 12, (324 * hp) / max, 2)
  c.fillStyle = "#edd9ac"
  c.fillRect(2, 25, 242 * sub, 2)
  c.restore()
}

export function caption(c, time, f, b, major, dt, flash, { hunt, hits, ending }, en) {
  c.save()
  const shade = c.createLinearGradient(0, 0, 0, 720)
  shade.addColorStop(0, "#02091ee8")
  shade.addColorStop(0.25, "#030c1700")
  shade.addColorStop(0.78, "#02061800")
  shade.addColorStop(1, "#03071792")
  c.fillStyle = shade
  c.fillRect(0, 0, 1280, 720)
  c.textAlign = "center"
  const end = ease((time - ending + 0.22) / 0.72)
  const intro = 1 - ease((time - 0.7) / 1.08)
  c.shadowColor = "#081226"
  c.shadowBlur = 7
  c.globalAlpha = (1 - end) * (1 - intro)
  meter(
    c,
    false,
    en ? "Dafeiyu" : "大肥鱼",
    f.hp,
    hunt.hp,
    f.energy / hunt.frames[0].fish.energy,
    "#65dce9",
    (en ? "STA " : "体力 ") + f.energy,
  )
  meter(
    c,
    true,
    en ? "Thunderhorn" : "雷角兽",
    b.hp,
    hunt.bossHp,
    b.part / 100,
    "#f79766",
    (en ? "Horn " : "角 ") + b.part + "%" + (b.broken ? "" : "  ⚡" + b.charge),
  )
  label(c, en ? "Moonlit Storm" : "雨 夜  ·  鸣 雷", 640, 51, 17, "#edd9b3", 3)
  for (const hit of hits) {
    const age = time - hit.start
    if (age < 0 || age > 0.72) continue
    const hurt = hit.kind === "hurt"
    c.globalAlpha = 1 - ease((age - 0.3) / 0.42)
    label(
      c,
      "−" + hit.damage,
      hurt ? 356 : 924,
      107 + 12 * ease(age / 0.07) - 43 * age,
      29,
      hurt ? "#ff956d" : "#ffdfa1",
    )
  }
  if (major) {
    const hurt = major.kind === "hurt"
    const color = hurt ? "#ff996f" : "#ffe4aa"
    c.globalAlpha = flash * 0.19
    c.fillStyle = color
    c.fillRect(0, 0, 1280, 720)
    c.globalAlpha = ease(dt / 0.11) * ease((1 - dt) / 0.38)
    const title = hurt
      ? major.interrupted
        ? ["出招受挫", "Interrupted"]
        : ["遭受重击", "Heavy hit"]
      : major.kind === "finish"
        ? ["终式破阵", "Final blow"]
        : major.broken
          ? ["回身断角", "Horn broken"]
          : ["反制成功", "Riposte"]
    label(c, title[en], 640, 102 + 14 * ease(dt / 0.18), en ? 33 : 42, color, 5)
    label(
      c,
      hurt
        ? (major.fallen ? ["倒下", "Fallen"] : major.stagger ? ["硬直", "Staggered"] : ["受伤", "Wounded"])[en]
        : (major.hit === "counter" ? ["反制", "Counter"] : major.ranged ? ["远击", "Ranged"] : ["斩击", "Strike"])[en],
      640,
      149,
      16,
      "#fff5df",
      3,
    )
  }
  if (intro || end) {
    c.globalAlpha = Math.max(intro, end)
    c.fillStyle = "#07102432"
    c.fillRect(0, 0, 1280, 720)
    const title = end
      ? hunt.result === "won"
        ? ["讨伐成功", "Victory"]
        : ["讨伐失败", "Defeat"]
      : ["雨夜鸣雷", "Moonlit Storm"]
    label(c, title[en], 640, 231, en ? 58 : 71, "#fff4dc", en ? 5 : 14)
    c.fillStyle = "#d7b574"
    c.fillRect(452, 259, 376, 1)
    const sub = end
      ? hunt.part
        ? ["雷角已破坏", "Horn broken"]
        : ["雷角兽", "Thunderhorn"]
      : ["大 肥 鱼    /    狩 猎 手 记", "Dafeiyu  /  Hunt journal"]
    label(c, sub[en], 640, 299, 22, "#f3d5a5", 4)
  }
  c.restore()
}

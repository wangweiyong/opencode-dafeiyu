import { skills, names } from "./catalog.js"
import { life, clamp, ease } from "./monster.js"
import { gradient, glow, palette } from "./paint.js"

export const type = '"STKaiti","KaiTi","Noto Serif SC",serif'
const sans = '"Microsoft YaHei", sans-serif'
const caps = 'Georgia,"Times New Roman",serif'
const ids = Object.keys(skills)
const ivory = "#fff5df"
const pale = "#efcca1"

function ink(c, value, x, y, size, col = ivory, align = "left", font = type, bold = true) {
  c.save()
  c.textAlign = align
  c.textBaseline = "middle"
  c.font = (bold ? "bold " : "") + size + "px " + font
  c.shadowColor = "#000b14"
  c.shadowBlur = 5
  c.shadowOffsetY = 2
  c.fillStyle = col
  c.fillText(value, x, y)
  c.restore()
}
function diamond(c, x, y, r, color, solid) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.PI / 4)
  c.strokeStyle = c.fillStyle = color
  c.lineWidth = 1.4
  solid ? c.fillRect(-r, -r, r * 2, r * 2) : c.strokeRect(-r, -r, r * 2, r * 2)
  c.restore()
}
function bar(c, y, width, h, value, linger, tint, light) {
  c.save()
  c.translate(58, y)
  c.transform(1, 0, -0.55, 1, 0, 0)
  c.fillStyle = "#030d17e3"
  c.fillRect(-4, -3, width + 8, h + 6)
  c.fillStyle = "#435269"
  c.fillRect(0, 0, width, h)
  c.fillStyle = "#fff0cdba"
  c.fillRect(0, 0, width * linger, h)
  c.fillStyle = gradient(c, 0, h, light, tint)
  c.fillRect(0, 0, width * value, h)
  c.fillStyle = "#fffce3"
  c.fillRect(0, 0, width * value, 1.15)
  c.restore()
}
function vitals(c, x, hunter, shot) {
  const data = hunter ? shot.p : shot.b
  const color = hunter ? "#83efff" : "#ffbd83"
  const hp = hunter ? 85 : life
  const old = hunter ? shot.oldP : shot.oldB
  const name = hunter ? "大肥鱼" : "雷角兽"
  c.save()
  c.translate(x, 0)
  c.scale(hunter ? 1 : -1, 1)
  bar(c, 75, 480, 13, data.hp / hp, old / hp, hunter ? "#0ba1ce" : "#d3401a", color)
  bar(
    c,
    97,
    342,
    5,
    hunter ? data.stamina / 85 : data.poise / 100,
    0,
    hunter ? "#46b890" : "#e39834",
    hunter ? "#b1ffdd" : "#ffdf94",
  )
  c.strokeStyle = "#ffe2a587"
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(44, 71)
  c.lineTo(543, 71)
  c.lineTo(552, 80)
  c.lineTo(561, 80)
  c.moveTo(44, 92)
  c.lineTo(528, 92)
  c.lineTo(541, 79)
  c.stroke()
  diamond(c, 565, 80, 3.2, pale, true)
  diamond(c, 39, 81, 14, "#091829", true)
  diamond(c, 39, 81, 14, "#dcb684")
  diamond(c, 39, 81, 10, "#dcb68477")
  if (hunter) {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(39, 81)
      c.rotate(side * 0.72)
      c.fillStyle = color
      c.fillRect(-0.92, -9, 1.84, 18)
      c.fillRect(-3, 4, 6, 1.6)
      c.restore()
    }
  } else {
    c.strokeStyle = color
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(32, 74)
    c.quadraticCurveTo(29, 83, 39, 85)
    c.quadraticCurveTo(49, 83, 46, 74)
    c.moveTo(39, 85)
    c.lineTo(39, 89)
    c.stroke()
  }
  c.restore()
  const d = hunter ? 1 : -1
  const align = hunter ? "left" : "right"
  ink(c, name, x + d * 57, 48, 34, ivory, align)
  ink(c, data.hp + "  /  " + hp, x + d * 536, 52, 21, "#fff0d7", hunter ? "right" : "left", caps)
  if (!hunter) {
    const b = shot.b
    ink(c, b.phase === 1 ? "六角镇铃" : "角冠开裂", x - 185, 51, 18, pale, "right", sans, false)
    ink(
      c,
      b.part === 0 ? "角  破坏" : "角  " + Math.ceil(b.part) + "%",
      x - 57,
      124,
      17,
      b.part ? "#e1d3bd" : "#ffbd65",
      "right",
      sans,
      false,
    )
  }
}
function move(c, art, id, onPlayer, strength) {
  if (strength <= 0) return
  const name = onPlayer ? skills[id]?.name : names[id]
  if (!name) return
  const x = onPlayer ? 60 : 1540,
    d = onPlayer ? 1 : -1
  c.save()
  c.globalAlpha = strength
  const g = c.createLinearGradient(x - d * 60, 0, x + d * 329, 0)
  g.addColorStop(0, "#04101c00")
  g.addColorStop(0.24, "#04101cba")
  g.addColorStop(0.62, "#04101c9c")
  g.addColorStop(1, "#04101c00")
  c.fillStyle = g
  c.fillRect(onPlayer ? 0 : 1210, 796, 390, 66)
  const tint = onPlayer ? "#8eeaff" : "#ff9262"
  c.fillStyle = tint
  c.fillRect(onPlayer ? 63 : 1361, 860, 176, 1.5)
  diamond(c, x + d * 184, 861, 3, tint, true)
  if (onPlayer) {
    const n = ids.indexOf(id)
    c.globalCompositeOperation = "screen"
    c.drawImage(art.icons, (n % 5) * 192, Math.floor(n / 5) * 192, 192, 192, x, 801, 55, 55)
    c.globalCompositeOperation = "source-over"
  }
  ink(c, name, onPlayer ? 126 : x, 832, 32, ivory, onPlayer ? "left" : "right")
  c.restore()
}
export function hud(c, art, shot, info) {
  if (shot.celebration !== undefined || shot.retreat !== undefined) {
    const won = shot.celebration !== undefined
    const age = won ? shot.celebration : shot.retreat - 22
    const reveal = ease((age + 5) / 24)
    c.save()
    c.globalAlpha = reveal
    c.fillStyle = gradient(c, 0, 425, "#06091acc", "#06091a00")
    c.fillRect(0, 0, 1600, 425)
    c.letterSpacing = "16px"
    ink(c, won ? "讨伐成功" : shot.p.hp ? "夜色将尽" : "力尽", 808, 123 - 12 * reveal, 93, ivory, "center")
    const w = 263 * reveal
    c.fillStyle = pale
    c.fillRect(800 - w, 181, w * 2, 1.5)
    diamond(c, 800 - w, 182, 4, pale, true)
    diamond(c, 800 + w, 182, 4, pale, true)
    c.letterSpacing = "6px"
    c.globalAlpha = ease((age - 6) / 22)
    ink(c, shot.b.part ? (won ? "雷角兽" : "撤回营地") : "雷角已破坏", 803, 223, 30, pale, "center")
    c.restore()
    return
  }
  c.fillStyle = gradient(c, 0, 148, "#010a17d5", "#01081800")
  c.fillRect(0, 0, 1600, 148)
  vitals(c, 22, true, shot)
  vitals(c, 1578, false, shot)
  const seconds = Math.floor(shot.tick / 60)
  const clock = String(Math.floor(seconds / 60)).padStart(2, "0") + " : " + String(seconds % 60).padStart(2, "0")
  ink(c, clock, 800, 49, 27, ivory, "center", caps, false)
  diamond(c, 728, 50, 3, pale, true)
  diamond(c, 872, 50, 3, pale, true)
  const active = info.events.findLast((entry) => entry.cue.type === "action")
  if (active) move(c, art, active.cue.key, true, 1 - ease((active.t - 66) / 22))
  move(c, art, shot.b.move, false, ease((shot.b.age + 4) / 11))
  const boost = info.events.findLast((entry) => entry.cue.type === "proc" || entry.cue.type === "brace")
  if (boost && boost.t <= 63) {
    c.save()
    c.globalAlpha = 1 - ease((boost.t - 38) / 23)
    const trigger = boost.cue.trigger
    const id = trigger ?? boost.cue.key
    const glyph = ids.indexOf(id)
    const label = skills[id].name + (trigger ? "  →  " + skills[boost.cue.key].name : "")
    const text = trigger ? "#f6d8ff" : "#ffdd8f"
    c.fillStyle = "#05101bb3"
    c.fillRect(78, 116, trigger ? 186 : 109, 38)
    c.globalCompositeOperation = "screen"
    c.drawImage(art.icons, (glyph % 5) * 192, Math.floor(glyph / 5) * 192, 192, 192, 80, 117, 35, 35)
    c.globalCompositeOperation = "source-over"
    ink(c, label, 122, 136, 21, text, "left")
    c.restore()
  }
  if (shot.p.bonus) diamond(c, 458, 101, 5, "#e2bdff", true)
  const part = info.events.findLast(
    (entry) => entry.cue.type === "break" || entry.cue.type === "wall" || entry.cue.type === "fizzle",
  )
  if (part) {
    c.save()
    c.globalAlpha = 1 - ease((part.t - 59) / 38)
    ink(
      c,
      part.cue.type === "wall" ? "撞壁倒地" : part.cue.type === "break" ? "角部破坏" : "回雷中断",
      1434,
      163,
      26,
      "#ffdb8d",
      "right",
    )
    c.restore()
  }
}

export function numbers(c, info) {
  for (const { t, cue, shot } of info.events) {
    if (t >= 47) continue
    const type = cue.type
    if (!["wound", "cut", "block", "dodge"].includes(type)) continue
    const hero = type !== "cut"
    const large = cue.amount >= 25
    const text =
      type === "dodge" ? "闪避" : type === "block" ? "架挡" : type === "cut" ? String(cue.amount) : "−" + cue.amount
    const dx = hero ? -shot.hunter.flip * 21 : shot.hunter.flip * (208 + (cue.index || 0) * 57)
    const y = shot.hunter.floor - (hero ? 271 : 218) - Math.sqrt(t) * 13 - (cue.index || 0) * 35
    const col = hero ? (type === "wound" ? "#ff9677" : "#9aeaff") : large ? "#ffe198" : ivory
    c.save()
    c.globalAlpha = (1 - ease((t - 22) / 23)) * (0.5 + 0.5 * ease(t / 4))
    const w = (cue.amount ? (large ? 46 : 34) : 27) * (1 + 0.32 * (1 - ease(t / 8)))
    const x = shot.hunter.x + dx
    if (large) glow(c, x, y, 57, 34, palette.gold, 0.12)
    ink(c, text, x, y, w, col, "center", cue.amount ? caps : '"KaiTi","Microsoft YaHei"')
    c.restore()
  }
}

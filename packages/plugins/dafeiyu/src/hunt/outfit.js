import { attacks, counter, defense, effects, examples, presets, skills, synergy, triggers } from "./catalog.js"
import { actor, atlases } from "./cels.js"
import { still } from "./figures.js"
import { ease } from "./monster.js"
import { dust, fx, glow, gradient, palette, shadow } from "./paint.js"

const groups = [
  ["刀法", attacks, 2],
  ["生存", defense, 2],
  ["条件", triggers, 1],
  ["收益", effects, 1],
]
const moves = Object.keys(skills)

function attributes(id) {
  const skill = skills[id]
  if (attacks[id] || id === "E4") {
    const a = id === "E4" ? counter : skill
    return [
      ["伤害", a.hits.map((h) => h[1]).join(" + ")],
      ["首击", (a.hits[0][0] / 60).toFixed(2) + " 秒"],
      ["周期", (a.duration / 60).toFixed(2) + " 秒"],
      ["体力", a.cost],
    ]
  }
  if (defense[id])
    return [
      ["类型", skill.kind],
      ["持续", id === "D4" ? "随刀法" : (skill.duration / 60).toFixed(2) + " 秒"],
      ["冷却", (skill.cd / 60).toFixed(2) + " 秒"],
      ["体力", skill.cost],
    ]
  return []
}

export function outfit(art, kit, get) {
  const ctx = get("preview").getContext("2d")
  const select = new Map()
  const slots = new Map()
  const sets = []
  const current = () => [...slots.values()].flat()
  let active = "",
    origin = -1
  function inspect(id) {
    if (id === active) return
    active = id
    origin = -1
    const skill = skills[id]
    get("detail").innerHTML =
      "<h2>" + skill.name + "</h2><span>" + (skill.kind ?? (triggers[id] ? "触发条件" : "触发收益")) + "</span>"
    get("description").textContent =
      (triggers[id] ? skill.detail + "，发动所选收益。" : skill.detail) + (skill.note ?? "")
    const attributesHTML = attributes(id)
      .map(([label, n]) => "<div><small>" + label + "</small><strong>" + n + "</strong></div>")
      .join("")
    get("parameters").innerHTML =
      attributesHTML || "<span>动作演示　·　" + (id === "E1" ? "中段调息" : skills[examples[id]].name) + "</span>"
  }
  function render() {
    const ids = current()
    for (const [id, btn] of select) {
      const equipped = ids.includes(id)
      const selected = slots.get(id[0])
      btn.setAttribute("aria-pressed", String(equipped))
      btn.classList.toggle("next", selected.length === 2 && id === selected[0])
    }
    sets.forEach((btn, index) =>
      btn.setAttribute("aria-pressed", String(presets[index].kit.every((k) => ids.includes(k)))),
    )
    get("chain").textContent = skills[ids[4]].name + "　→　" + skills[ids[5]].name
    get("pair").textContent = synergy(ids)
    get("pair").classList.toggle("conflict", get("pair").textContent.startsWith("当前"))
  }
  function equip(id) {
    const list = slots.get(id[0])
    const index = list.indexOf(id)
    if (index >= 0) list.unshift(...list.splice(index, 1))
    else {
      list.shift()
      list.push(id)
    }
    render()
    inspect(id)
  }
  function apply(ids) {
    for (const [, group] of groups) {
      const chosen = ids.filter((k) => group[k])
      slots.set(chosen[0][0], chosen)
    }
    render()
    inspect(ids[0])
  }
  for (const preset of presets) {
    const btn = document.createElement("button")
    btn.textContent = preset.name
    btn.onclick = () => apply(preset.kit)
    sets.push(btn)
    get("presets").append(btn)
  }
  for (const [title, group, size] of groups) {
    const row = document.createElement("div")
    row.className = "row"
    row.innerHTML = "<div class=kind>" + title + "<small>选 " + size + "</small></div>"
    for (const [id, skill] of Object.entries(group)) {
      const button = document.createElement("button")
      const n = moves.indexOf(id)
      const pic = document.createElement("canvas")
      pic.width = pic.height = 192
      pic.getContext("2d").drawImage(art.icons, (n % 5) * 192, Math.floor(n / 5) * 192, 192, 192, 0, 0, 192, 192)
      button.dataset.skill = id
      button.append(pic, skill.name)
      button.onpointerenter = button.onfocus = () => inspect(id)
      button.onclick = () => equip(id)
      select.set(id, button)
      row.append(button)
    }
    get("choices").append(row)
  }
  apply(kit)
  return {
    current,
    preview(t) {
      if (origin < 0) origin = t
      preview(ctx, art, active, t - origin)
    },
  }
}

function preview(c, art, id, time) {
  const key = examples[id] ?? id
  const duration = atlases.hero.frames[key].length
  const age = time % (duration + 30)
  const clip = age >= duration ? "idle" : key
  const tick = age >= duration ? age - duration : age
  const held = key === "D3" || id === "D4"
  const advance = key === "A2" ? 148 : key === "D2" ? -116 : 31
  const x =
    (key === "D2" ? 336 : key === "A2" ? 172 : 266) +
    advance * (ease((age - 4) / (key === "A2" ? 19 : 26)) - ease((age - duration + 3) / 28))
  const floor = 337
  const lift = key === "A6" ? 78 * Math.sin(ease((age - 9) / 39) * Math.PI) : 0
  const scale = key === "A6" ? 0.68 : key === "A4" ? 0.8 : 0.84
  const h = actor("hero", clip, tick, 1, x, floor - lift, scale)
  const tint = id === "E1" ? palette.mint : id[0] === "T" ? palette.gold : id[0] === "E" ? palette.violet : palette.blue
  c.drawImage(
    art.street,
    0,
    art.street.height * 0.435,
    art.street.width * 0.52,
    art.street.height * 0.565,
    0,
    0,
    640,
    375,
  )
  c.fillStyle = gradient(c, 0, 375, "#07172668", "#0411204a")
  c.fillRect(0, 0, 640, 375)
  shadow(c, x, floor, 146, 26, 0.96)
  glow(c, x, floor, 186, 23, tint, 0.34)
  if (held || id[0] === "E") glow(c, x, h.y - 92, 168, 210, id === "D4" ? palette.gold : tint, 0.58)
  still(c, art, h)
  if (id === "E1") {
    const power = ease((age - 4) / 11) * (1 - ease((age - 29) / 21))
    glow(c, x, h.y - 99, 112, 152, palette.mint, power * 0.65)
    c.save()
    c.globalAlpha = power
    c.font = "bold 33px Georgia, serif"
    c.fillStyle = "#b8fff0"
    c.shadowColor = "#075144"
    c.shadowBlur = 6
    c.fillText("+12", x + 159, h.y - 127 - 43 * ease(age / 48))
    c.restore()
  }
  const a = attacks[key] ?? (key === "E4" ? counter : null)
  if (a)
    for (const [when] of a.hits) {
      const power = Math.max(0, 1 - Math.abs(age - when) / 10)
      if (power > 0)
        fx(c, art, key === "A5" ? 1 : key === "A2" ? 2 : 0, x + 115, h.y - 106, 312, 235, 0, power * 0.84, -1)
      if (key === "A4") glow(c, h.ax, h.ay, 148, 163, tint, ease(age / 96) * (1 - ease((age - 114) / 19)))
    }
  if (key === "D1" || key === "D2") dust(c, x, floor, 157, (age - 4) / 28, 1)
  if (key === "D3") glow(c, h.ax, h.ay - 64, 70, 136, tint, ease(age / 9) * (1 - ease((age - 20) / 8)))
}

import { HuntArt } from "../field.js"
import { HuntBeast } from "../rig.js"
import { huntMoves, huntSwordForms } from "../../game/battle/catalog.js"
import { recordedFrame } from "../../game/replay/frames.js"
import { ease } from "./score.js"
import { weather, sparks, arc, halo, lightning, caption } from "./effects.js"

// Atlas bounds and planted foot pivot in pixels. Keep the same ground contact on pose changes.
const poses = [
  [8, 10, 347, 322, 185, 322],
  [369, 10, 351, 320, 538, 316],
  [735, 17, 350, 319, 895, 322],
  [1088, 82, 360, 251, 1240, 322],
  [38, 381, 285, 321, 196, 689],
  [384, 359, 271, 344, 532, 690],
  [674, 397, 424, 307, 825, 689],
  [1098, 372, 350, 331, 1233, 689],
  [1, 746, 350, 323, 220, 1053],
  [386, 789, 331, 280, 542, 1053],
  [750, 785, 326, 286, 913, 1053],
  [1095, 721, 342, 348, 1280, 1053],
]
function pose(f) {
  const age = f.age
  switch (f.action) {
    case "slip":
    case "retreat":
    case "hide":
      return age < 0.07 ? 10 : age < 0.38 ? 3 : 10
    case "rest":
      return 10
    case "shield":
    case "armor":
      return 4
    case "stagger":
      return age < 0.26 ? 8 : age < 0.48 ? 9 : 10
    case "counter":
      return age < 0.17 ? 4 : age < 0.39 ? 5 : age < 0.58 ? 6 : age < 0.84 ? 7 : 0
    case "thrust":
      return age < 0.16 ? 10 : age < 0.74 ? 4 : age < 0.95 ? 5 : age < 1.24 ? 6 : age < 1.71 ? 7 : 0
    case "blade":
    case "quick":
    case "charge":
    case "vault":
    case "parry":
    case "hammer":
    case "spray":
    case "cannon": {
      const form = huntSwordForms[f.action]
      const impact = form ? form.impact / 30 : { blade: 0.16, hammer: 0.77, spray: 0.21, cannon: 0.65 }[f.action]
      const dt = age - impact
      return dt < -0.28 ? 4 : dt < -0.06 ? 5 : dt < 0.15 ? 6 : dt < 0.45 ? 7 : 0
    }
    case "cheer":
      return age < 0.32 ? 7 : age < 0.55 ? 0 : 11
    default:
      return f.walking ? 1 + (Math.floor(f.stride / 30) % 2) : 0
  }
}

export class Kirin extends HuntBeast {
  constructor(image = "./pet-sprites/kirin.webp") {
    super("thunderhorn", image, {
      regions: {
        torso: [5, 5, 617, 403],
        head: [705, 5, 544, 435],
        fore: [1405, 5, 306, 482],
        hind: [5, 525, 349, 472],
        tail: [705, 525, 668, 254],
        trophy: [1405, 525, 455, 497],
      },
      layout: {
        head: { width: 72, height: 57.6, x: -12, y: 7 },
        crest: { width: 37, height: 40, x: -8, y: 19 },
        tail: { width: 79, height: 30, x: 33, y: 7 },
      },
    })
  }
  draw(c, b, species, time) {
    c.save()
    if (!b.hp) c.globalAlpha *= 1 - ease((b.age - 0.21) / 0.51)
    super.draw(c, b, species, time)
    c.restore()
  }
  effect(c, b, clip, phase) {
    if (clip !== "ram" && clip !== "windup-ram") return super.effect(c, b, clip, phase)
    if (b.broken) return
    const horn = this.bones.find((bone) => bone.setup.name === "trophy").world
    const dir = Math.cos(b.angle) > 0 ? -1 : 1
    const power = clip === "ram" ? 0.32 * (1 - phase) : phase
    c.save()
    c.translate(dir * 1.12 * horn.e, -1.12 * horn.f)
    c.scale(dir, 1)
    halo(c, -12, -23, 42, "#ffad37", 0.62 * power)
    for (let i = 0; i < 3; i++) lightning(c, -10, -22, 35 + i * 8, phase * 30 + i * 71, power)
    c.restore()
  }
}

class Street extends HuntArt {
  drawHunter(c, f, time) {
    const index = pose(f)
    const [left, top, w, h, x, y] = poses[index]
    const side = Math.cos(f.angle) > 0 ? 1 : -1
    const lift = index === 8 ? 11 * Math.sin((Math.PI * f.age) / 0.26) : index === 1 ? 4 : 0
    const lunge = index === 6 ? 6 : index === 8 ? -6 : 0
    c.save()
    c.translate(f.x + side * lunge, f.y - lift)
    c.scale(side * 0.283, 0.283)
    if (index === 0 || index === 11) c.rotate(0.013 * Math.sin(4 * time))
    if (index === 4) c.rotate(-0.13 * ease(f.age / 0.7))
    c.drawImage(this.motion, left, top, w, h, left - x, top - y, w, h)
    if (index === 5) halo(c, -94, -303, 80, "#7cdcff", 0.48 + 0.2 * Math.sin(30 * time))
    if (index === 4) halo(c, -137, -90, 100, "#58beff", 0.74 * ease(f.age / 0.7))
    if (index === 0) halo(c, 134, -131, 45, "#5dcaff", 0.27 + 0.24 * Math.sin(time * 4))
    c.restore()
  }
  // The charge and its warning share the move's locked heading, reach and half-width.
  footprint(c, b) {
    if (b.move !== "ram") return super.footprint(c, b)
    if ((b.stage !== "windup" && b.stage !== "active") || !b.hp) return
    c.save()
    c.translate(b.x, b.y)
    c.rotate(b.angle)
    c.scale(1.75, 1)
    const move = huntMoves.ram
    const t = b.age / b.duration
    const reach = move.reach
    const width = move.width
    const active = b.stage === "active"
    const color = active ? "#ffc069" : "#fb8247"
    const line = c.createLinearGradient(0, 0, reach, 0)
    line.addColorStop(0, color + "00")
    line.addColorStop(0.85, color + "c0")
    line.addColorStop(1, color + "ff")
    c.fillStyle = line
    c.globalAlpha = active ? 0.06 : 0.06 + 0.09 * t
    c.fillRect(0, -width, reach, width * 2)
    c.globalAlpha = active ? 0.42 : 0.75
    c.shadowColor = color
    c.shadowBlur = 8
    c.strokeStyle = line
    c.lineWidth = 1.7
    c.beginPath()
    c.moveTo(0, -width)
    c.lineTo(reach, -width)
    c.moveTo(reach, width)
    c.lineTo(0, width)
    c.stroke()
    for (let i = 0; i < 3 && !active; i++) {
      const x = reach * ((t + i / 3) % 1)
      c.beginPath()
      c.moveTo(x - 9, -14)
      c.lineTo(x, 0)
      c.lineTo(x - 9, 14)
      c.stroke()
    }
    c.restore()
  }
}

function faceDuel(fish, boss) {
  const x = fish.x - boss.x
  const y = fish.y - boss.y
  return -Math.atan2(y, Math.abs(x)) * Math.tanh(x / 8) * 0.83
}

const stages = new WeakMap()
export async function createDuel(canvas, score, assets, language = 0, heading) {
  const { hunt, hits, ending, battleTime, fps } = score

  // Keep the larger silhouettes apart. Filter the lateral path across nine samples so
  // a dodge crossing the camera axis can't swap the actors in one frame, even on seek.
  const positions = hunt.frames.map(({ fish, boss, time }) => {
    const yaw = heading ? heading(time) : faceDuel(fish, boss)
    const x = (fish.x - boss.x) * Math.cos(yaw) - (fish.y - boss.y) * Math.sin(yaw)
    return Math.sign(x) * Math.min(420, Math.abs(x) * (1 + Math.max(0, 168 - Math.abs(x) * 0.86) / Math.hypot(x, 21)))
  })
  const path = positions.map((_, i) => {
    let sum = 0
    for (let j = -4; j <= 4; j++) sum += positions[i + j] ?? positions[i]
    return sum / 9
  })

  // Reuse one WebGL compositor and decoded atlas when opening consecutive journal entries.
  if (!stages.has(canvas)) {
    const scene = document.createElement("canvas")
    scene.width = 1920
    scene.height = 1080
    stages.set(canvas, { scene, art: new Street(0, true, new Kirin(assets.kirin), assets) })
  }
  const { scene, art } = stages.get(canvas)
  await art.ready
  const c = canvas.getContext("2d")
  const width = 650
  const unit = 1280 / width
  return (time) => {
    const t = battleTime(time)
    const frame = recordedFrame(hunt, t)
    const f = frame.fish,
      b = frame.boss
    const major = hits.findLast((hit) => hit.kind !== "strike" && time > hit.start - 0.62 && time < hit.start + 1.17)
    const dt = major ? time - major.start : 0
    const cut = major ? ease((dt + 0.62) / 0.65) * ease((1.17 - dt) / 0.65) : 0
    const hurt = major?.kind === "hurt"
    const flash = major && dt >= 0 ? Math.exp(-dt * 12) : 0
    // Swing around the line of attack when the duel runs into the depth of the street.
    const yaw = heading ? heading(t) : faceDuel(f, b)
    const dx = f.x - b.x,
      dy = f.y - b.y
    const cursor = t * fps
    const i = Math.min(path.length - 2, Math.floor(cursor))
    const compress = hurt ? ease((dt + 0.36) / 0.36) * ease((0.97 - dt) / 0.68) : 0
    const separation = path[i] + (path[i + 1] - path[i]) * Math.min(1, cursor - i)
    const x = separation * (1 - (b.broken ? 0.48 : 0.34) * compress)
    const y = dx * Math.sin(yaw) + dy * Math.cos(yaw)
    const fish = {
      ...f,
      x: 450 + x / 2,
      y: 230 + y / 2,
      angle: f.action === "slip" ? f.angle + yaw : x > 0 ? Math.PI : 0,
    }
    const boss = { ...b, x: 450 - x / 2, y: 230 - y / 2, angle: b.angle + yaw, flash: b.flash * 0.45 }
    if (hurt && dt >= 0 && f.action === "stagger") {
      fish.age = Math.max(f.age, 0.11)
      fish.flash *= 0.58
    }
    if (!f.hp && time >= ending - 0.55) {
      fish.action = "stagger"
      fish.age = 0.33
    }
    if (major && !hurt && !major.ranged && dt >= 0 && dt < major.hold + 0.18) {
      fish.action = "counter"
      fish.age = 0.44 + Math.max(0, dt - major.hold) * 0.6
    }
    if (t < 0.001) {
      fish.walking = false
      boss.walking = false
      frame.time = time
    }
    art.draw(scene, { ...frame, fish, boss, shots: [], splashes: [], view: { width, height: (width * 9) / 16 } })
    const px = 640 + (x * unit) / 2,
      py = 720 * 0.815 + Math.sign(y) * Math.min(720 * 0.095, Math.abs(y) * unit * 0.24)
    const bx = 1280 - px,
      by = 1440 * 0.815 - py
    const zoom = Math.min(
      1040 / (Math.abs(x) * unit + 180),
      1.05 + 0.14 * ease((time - 1.45) / 1.4) + cut * (hurt ? 0.74 : 0.65) + ease((time - ending + 0.7) / 1.2) * 0.19,
    )
    const focal = 640 + (px - 640) * (hurt ? 0.46 : 0.18) * cut
    const tx = Math.min(0, Math.max(1280 - 1280 * zoom, 640 - focal * zoom)) + flash * 17 * Math.sin(dt * 152)
    const ty = 720 * (1 - zoom) + flash * 9 * Math.sin(dt * 109)
    c.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0)
    c.save()
    c.translate(tx, ty)
    c.scale(zoom, zoom)
    c.drawImage(scene, 0, 0, 1280, 720)
    weather(c, time)
    for (const shot of frame.shots) {
      // Transform the projectile along the same projected line as the combatants.
      const sx = shot.x - f.x,
        sy = shot.y - f.y
      const along = -(sx * dx + sy * dy) / (dx * dx + dy * dy)
      const offset = (sx * dy - sy * dx) / Math.hypot(dx, dy)
      const ox = px + along * (bx - px),
        oy = py - 72 + along * (by - py) + offset * 0.6
      halo(c, ox, oy, 40, "#33baff", 0.95)
      c.save()
      c.translate(ox, oy)
      c.rotate(shot.angle + yaw)
      const trail = c.createLinearGradient(-82, 0, 0, 0)
      trail.addColorStop(0, "#68ddff00")
      trail.addColorStop(1, "#dcfaff")
      c.strokeStyle = trail
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(-82, 0)
      c.lineTo(0, 0)
      c.stroke()
      c.restore()
    }
    if (cut) {
      const shade = c.createRadialGradient(640, 480, 80, 640, 480, 423)
      shade.addColorStop(0, "#07132c00")
      shade.addColorStop(1, "#020e29a8")
      c.fillStyle = shade
      c.globalAlpha = cut
      c.fillRect(0, 0, 1280, 720)
      c.globalAlpha = 1
    }
    if (b.stage === "roar") {
      const power = ease(b.age / 0.17) * ease((b.duration - b.age) / 0.42)
      halo(c, bx, by - 151, 260, "#54bfff", 0.48 * power)
      for (let i = 0; i < 5; i++) lightning(c, bx, by - 151, 110 + i * 12, i * 4 + Math.floor(time * 13), power * 0.6)
    }
    if (boss.stage === "active" && b.move === "ram") sparks(c, bx, by, b.age, 0.4, 36, "#8dcaff", true)
    if (["slip", "retreat", "hide"].includes(f.action)) {
      sparks(c, px, py, f.age, 0.5, 24, "#99e7ff", true)
      arc(c, px, py - 34, f.age / 0.54, Math.cos(fish.angle) > 0 ? 1 : -1, 55)
    }
    for (const hit of hits) {
      const age = time - hit.start
      const heavy = hit.kind !== "strike"
      if (age < -0.24 || age > 1) continue
      const side = px < bx ? 1 : -1
      const cx = hit.kind === "hurt" ? px + side * (b.broken ? 34 : 58) : bx - side * 157
      const cy = hit.kind === "hurt" ? py - 72 : by - (hit.kind === "finish" ? 133 : 87)
      if (hit.kind !== "hurt" && !hit.ranged)
        arc(c, px, py - 54, (age + 0.24) / (heavy ? 0.76 : 0.49), side, Math.min(230, Math.abs(px - cx) + 22), !heavy)
      if (age < 0) continue
      if (heavy && hit.kind !== "hurt" && !hit.ranged) {
        c.save()
        c.globalCompositeOperation = "lighter"
        c.globalAlpha = ease((hit.hold + 0.14 - age) / 0.29)
        c.shadowColor = "#4892ff"
        c.shadowBlur = 11
        c.strokeStyle = "#9be6ff"
        c.lineWidth = 2.4
        c.beginPath()
        c.moveTo(px + side * 143, py - 78)
        c.quadraticCurveTo(px + side * 166, py - 79, cx, cy)
        c.stroke()
        c.restore()
      }
      const ink = hit.kind === "hurt" ? "#ff7948" : hit.kind === "break" ? "#ffc464" : "#76deff"
      halo(c, cx, cy, heavy ? 173 : 100, ink, 0.84 * Math.exp(-age * 4))
      halo(c, cx, cy, heavy ? 65 : 45, ink, Math.exp(-age * 2.8))
      c.save()
      c.translate(cx, (py + by) * 0.5 + 12)
      c.scale(1, 0.17)
      halo(c, 0, 0, heavy ? 171 : 98, ink, 0.45 * Math.exp(-age * 4))
      c.restore()
      sparks(c, cx, cy, age, heavy ? 0.91 : 0.58, heavy ? 74 : 34, ink, false)
      if (hit.broken) {
        for (let i = 0; i < 5; i++)
          lightning(c, cx, cy, 105 + i * 18, Math.floor(age * 24) + i * 23, 0.7 * Math.exp(-age * 5))
        c.save()
        c.translate(cx + age * 210 * side, cy - 425 * age + 596 * age * age)
        c.rotate(age * 13)
        c.globalAlpha = ease((0.75 - age) / 0.23)
        const horn = art.beast.slots.find((slot) => slot.bone.setup.name === "trophy")
        c.drawImage(horn.image, ...horn.rect, -14, -16, 28, 32)
        halo(c, 0, 0, 45, "#ffa421", 0.45)
        c.restore()
      }
    }
    if (!b.hp && hits.length) {
      const age = time - hits.at(-1).start - hits.at(-1).hold
      if (age > 0) {
        for (let i = 0; i < 9; i++) {
          const delay = age - i * 0.048
          if (delay > 0)
            sparks(c, bx + 142 - i * 39, by - 32 - i * 11, delay, 1.54, 23, i % 3 ? "#78d9ff" : "#ffcf8f", true)
        }
        halo(c, bx, by - 67, 210, "#659eea", 0.45 * ease(age / 0.38) * ease((1.5 - age) / 1.1))
      }
    }
    c.restore()
    caption(c, time, f, b, major, dt, flash, score, language)
    return frame
  }
}

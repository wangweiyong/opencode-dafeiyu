import { huntSwordForms, huntSpecies, huntMoves, huntSkills, legacySpecies } from "../game/battle/catalog.js"
import { huntField, huntView, huntLimit, huntFishRadius, huntDepth } from "../game/battle/field.js"
import { huntPose, huntTravelClips } from "./motion.js"
import { HuntBeast } from "./rig.js"
import { drawBackdrop } from "./scenery.js"

export class HuntArt {
  constructor(target, modern, beast) {
    const image = (path) => {
      const resource = new Image()
      resource.src = "./pet-sprites/" + path + ".webp"
      return resource
    }
    this.swords = Object.fromEntries(Object.keys(huntSwordForms).map((name) => [name, image("sword-" + name)]))
    this.motion = image("battle-motion")
    const species = huntSpecies[target]
    this.field = image("field-" + (species.field ?? species.id))
    const loads = [this.field, this.motion, ...Object.values(this.swords)].map((i) => i.decode())
    if (modern) {
      this.beast = beast ?? new HuntBeast(species.id)
      loads.push(this.beast.ready)
    } else {
      this.legacy = image("hunt-monsters")
      loads.push(this.legacy.decode())
    }
    this.ready = Promise.all(loads)
  }
  polygon(c, color, points, stroke) {
    c.beginPath()
    c.moveTo(...points[0])
    for (const p of points.slice(1)) c.lineTo(...p)
    c.closePath()
    c.fillStyle = color
    c.fill()
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = 1
      c.stroke()
    }
  }

  footprint(c, b) {
    if (!["windup", "active", "echo", "backswing"].includes(b.stage)) return
    const active =
      (b.stage === "backswing" && b.age > 0.28) || b.stage === "active" || (b.stage === "echo" && b.age >= 0.65)
    const t = Math.min(1, b.age / b.duration)
    c.save()
    const center = b.move === "dive" ? b.target : b
    c.translate(center.x, center.y)
    c.rotate(b.angle)
    c.strokeStyle = active ? "#ffe1a4" : "#fac286"
    c.fillStyle = active ? "#f5a04e99" : "#dc8b5333"
    c.lineWidth = active ? 3 : 2
    if (!active) c.setLineDash([7, 5])
    c.beginPath()
    if (b.move === "surge") c.arc(0, 0, huntMoves.surge.reach, 0, Math.PI * 2)
    else if (b.stage === "backswing") c.arc(0, 0, 168, 0, Math.PI * 2)
    else if (b.stage === "echo") {
      c.arc(0, 0, 171, 0, Math.PI * 2)
      c.moveTo(119, 0)
      c.arc(0, 0, 119, 0, Math.PI * 2, true)
    } else if (b.move === "dive") c.arc(0, 0, huntMoves.dive.reach, 0, Math.PI * 2)
    else if (b.move === "breath" || b.move === "ram") {
      const m = huntMoves[b.move]
      c.rect(0, -m.width, m.reach, 2 * m.width)
    } else {
      c.moveTo(0, 0)
      c.arc(0, 0, huntMoves.sweep.reach, -Math.PI * 0.8, Math.PI * 0.8)
      c.closePath()
    }
    c.fill()
    c.stroke()
    c.setLineDash([])
    if (b.move === "breath" || b.move === "ram") {
      const length = huntMoves[b.move].reach * (active ? 1 : t)
      this.polygon(c, active ? "#ffe29d" : "#e5a56caa", [
        [0, -3],
        [length * 0.6, -5],
        [length, 0],
        [length * 0.62, 6],
        [0, 3],
      ])
    } else {
      c.beginPath()
      const r = b.stage === "echo" ? 119 + 26 * Math.min(1, b.age / 0.65) : huntMoves[b.move].reach * (active ? 1 : t)
      c.arc(0, 0, r, b.move === "sweep" ? -Math.PI * 0.8 : 0, b.move === "sweep" ? Math.PI * 0.8 : Math.PI * 2)
      c.strokeStyle = "#fec58499"
      c.stroke()
    }
    c.restore()
  }

  drawHunter(c, fish, time) {
    const clip = huntPose[fish.action] || fish.action || (fish.walking ? "run" : "ready")
    const sword = huntSwordForms[clip]
    const texture = sword ? this.swords[clip] : this.motion
    const frame = sword
      ? Math.min(sword.frames - 1, Math.floor(fish.age * 30 + 0.001))
      : clip === "run"
        ? Math.floor((fish.stride / 53) * 16) % 16
        : clip === "ready"
          ? Math.floor((time / 1.5) * 16) % 16
          : Math.min(15, Math.floor((fish.age / (huntSkills[clip]?.duration ?? 0.72)) * 16))
    const columns = sword ? 8 : 16
    const row = sword ? Math.floor(frame / columns) : Math.max(0, huntTravelClips.indexOf(clip))
    const size = 140,
      flip = clip === "retreat" ? Math.cos(fish.angle) > 0 : Math.cos(fish.angle) < 0
    c.save()
    c.translate(fish.x, fish.y)
    if (flip) c.scale(-1, 1)
    if (fish.flash > 0) c.globalAlpha = 0.83
    c.drawImage(texture, (frame % columns) * 192, row * 192, 192, 192, -size * 0.45, -size * 0.88, size, size)
    c.restore()
  }
  draw(canvas, state) {
    const c = canvas.getContext("2d")
    const w = canvas.width,
      h = canvas.height,
      f = state.fish
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.imageSmoothingQuality = "high"
    const modern = state.version >= 4
    const view = state.view ?? huntView
    const z = Math.min(w / view.width, h / view.height)
    const midX = (f.x + state.boss.x) / 2
    drawBackdrop(c, this.field, huntLimit(midX / huntField.width, 0, 1))

    // Both paintings have a narrow stone floor. Project depth onto that strip,
    // leaving the actors upright and the simulation and recorded positions intact.
    const gap = Math.abs(f.y - state.boss.y)
    const depth = Math.min(0.48, (h * 0.19) / Math.max(1, gap * z))
    const groundY = (y) => f.y + (y - f.y) * depth
    const b = { ...state.boss, y: groundY(state.boss.y) }
    const midY = (f.y + b.y) / 2
    c.setTransform(z, 0, 0, z, w / 2 - midX * z, h * 0.815 - midY * z)
    c.save()
    c.translate(0, f.y)
    c.scale(1, depth)
    c.translate(0, -f.y)
    this.footprint(c, state.boss)
    c.restore()
    const radius = (modern ? huntSpecies : legacySpecies)[state.species].radius
    c.fillStyle = "#130d23a1"
    for (const [actor, r] of [
      [b, radius],
      [f, huntFishRadius],
    ]) {
      c.beginPath()
      c.ellipse(actor.x, actor.y, r, r * huntDepth * (modern ? 0.32 : 0.72), 0, 0, Math.PI * 2)
      c.fill()
    }
    const bossInFront = (!modern || b.hp > 0) && state.boss.y + (radius - huntFishRadius) * huntDepth * 0.5 >= f.y
    const drawBoss = () => {
      if (modern) {
        c.save()
        c.translate(b.x, b.y)
        if (bossInFront && Math.abs(f.x - b.x) < 66 && Math.abs(f.y - b.y) < 55) c.globalAlpha = 0.72
        this.beast.draw(c, b, state.species, state.time)
        c.restore()
        return
      }
      const col = ["recover", "down"].includes(b.stage)
        ? 3
        : b.stage === "windup" || b.stage === "roar"
          ? 1
          : ["active", "echo", "backswing"].includes(b.stage)
            ? 2
            : 0
      const leap = b.move === "dive" && b.stage === "windup" ? Math.sin((Math.PI * b.age) / b.duration) * 34 : 0
      const sw = this.legacy.naturalWidth / 4,
        sh = this.legacy.naturalHeight / 3
      c.save()
      c.translate(b.x, b.y + 13 - leap)
      if (Math.cos(b.angle) > 0) c.scale(-1, 1)
      c.drawImage(this.legacy, col * sw, state.species * sh, sw, sh, -96, -134 * 0.86, 192, 134)
      c.restore()
    }
    if (!bossInFront) drawBoss()
    this.drawHunter(c, f, state.time)
    if (f.protected || f.armored || f.action === "hide") {
      c.beginPath()
      c.ellipse(f.x, f.y - 44, 50, 60, 0, 0, Math.PI * 2)
      c.fillStyle = f.armored ? "#ffd86840" : "#71e5ff55"
      c.fill()
      c.strokeStyle = f.armored ? "#ffe48e" : "#b8f8ff"
      c.stroke()
    }
    if (b.stage === "recharge" || b.slowed) {
      c.beginPath()
      c.ellipse(b.x, b.y, radius + 14, radius * 0.5, 0, 0, Math.PI * 2)
      c.strokeStyle = b.slowed ? "#adfaff" : "#fff68a"
      c.lineWidth = 4
      c.stroke()
    }
    if (bossInFront) drawBoss()
    for (const s of state.shots) {
      c.save()
      c.translate(s.x, groundY(s.y))
      c.rotate(s.angle)
      this.polygon(c, "#87def2", [
        [12, 0],
        [0, -8],
        [-36, -1],
        [-6, 7],
      ])
      this.polygon(c, "#e7fffa", [
        [8, 0],
        [1, -4],
        [-24, 0],
        [1, 3],
      ])
      c.restore()
    }
    for (const s of state.splashes) {
      c.save()
      c.translate(s.x, groundY(s.y) - 23)
      c.globalAlpha = Math.max(0, 1 - s.age / 0.4)
      if (s.action === "counter") {
        c.rotate(-0.55)
        this.polygon(c, "#96eeff", [
          [-75, 3],
          [-8, -3],
          [80, -4],
          [8, 3],
        ])
        this.polygon(c, "#f3fffa", [
          [-50, 2],
          [0, -1],
          [60, -3],
          [10, 1],
        ])
      } else {
        c.beginPath()
        c.ellipse(0, 0, 8 + s.age * 80, 5 + s.age * 35, 0, 0, Math.PI * 2)
        c.strokeStyle = "#c9f8ed"
        c.lineWidth = 2
        c.stroke()
      }
      c.restore()
    }
  }
}

// Use the original date as the star seed so each print keeps its composition at both sizes.

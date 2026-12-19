import { huntSpecies, huntMoves } from "../game/battle/catalog.js"
import { huntField, huntView, huntLimit, huntFishRadius, huntDepth } from "../game/battle/field.js"
import { huntPose, huntTravelClips, swordClips, playbackSeconds } from "./motion.js"
import { HuntBeast } from "./rig.js"
import { Kirin } from "./moonhunt/kirin.js"
import { drawBackdrop } from "./scenery.js"
import { lighting } from "./lighting.js"
import { shoeShadows } from "./ground.js"

// The curled tail is wide and low. The open wings need more vertical clearance.
const framing = {
  mossshell: { size: 1.62, spacing: 183, bias: 0.21, pullback: 0.09 },
  cloudwing: { size: 1.2, spacing: 90, bias: 0.11, pullback: 0.23 },
}

// Planted shoe centre in each frame of the two alternating steps.
const stride = [-10, 7, 3, 0, -3, -6, -10, -13, 17, 14, 11, 7, 4, 1, -3, -6]

export class HuntArt {
  constructor(target, beast, sprites) {
    const image = (path) => {
      const resource = new Image()
      resource.src = sprites?.[path] ?? "./pet-sprites/" + path + ".webp"
      return resource
    }
    this.swords = sprites?.hunter
      ? {}
      : Object.fromEntries(Object.keys(swordClips).map((name) => [name, image("sword-" + name)]))
    this.motion = image(sprites?.hunter ? "hunter" : "battle-motion")
    const species = huntSpecies[target]
    this.location = species.id
    this.field = image("field-" + this.location)
    // Browsers restrict WebGL texture uploads from external file:// images.
    this.lit = (!!sprites || !beast) && !this.field.src.startsWith("file:")
    const loads = [this.field, this.motion, ...Object.values(this.swords)].map((i) => i.decode())
    this.beast = beast ?? (species.id === "thunderhorn" ? new Kirin() : new HuntBeast(species.id))
    this.ready = Promise.all([...loads, this.beast.ready])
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

  drawHunter(c, fish, time, ground) {
    const clip = huntPose[fish.action] || fish.action || (fish.walking ? "run" : "ready")
    const sword = swordClips[clip]
    const texture = sword ? this.swords[clip] : this.motion
    const frame = sword
      ? Math.min(sword.frames - 1, Math.floor(fish.age * 30 + 0.001))
      : clip === "run"
        ? Math.floor((fish.stride / 53) * 16) % 16
        : clip === "ready"
          ? Math.floor((time / 1.5) * 16) % 16
          : Math.min(15, Math.floor((fish.age / (playbackSeconds[clip] ?? 0.72)) * 16))
    const columns = sword ? 8 : 16
    const row = sword ? Math.floor(frame / columns) : Math.max(0, huntTravelClips.indexOf(clip))
    const size = 140,
      flip = clip === "retreat" ? Math.cos(fish.angle) > 0 : Math.cos(fish.angle) < 0
    if (ground) {
      const lift =
        clip === "vault"
          ? 18 * huntLimit((16 - Math.abs(frame - 30)) / 11, 0, 1)
          : clip === "stagger" || clip === "retreat" || clip === "cheer"
            ? (clip === "stagger" ? 8 : 5) * Math.sin((frame / 15) * Math.PI)
            : 0
      shoeShadows(ground, fish, clip === "run" ? [stride[frame] * (flip ? -1 : 1)] : [-19, 19], lift)
    }
    c.save()
    c.translate(fish.x, fish.y)
    if (flip) c.scale(-1, 1)
    if (fish.flash > 0 && !this.lit) c.globalAlpha = 0.83
    c.drawImage(texture, (frame % columns) * 192, row * 192, 192, 192, -size * 0.45, -size * 0.88, size, size)
    c.restore()
  }
  draw(canvas, state) {
    const light = this.lit && lighting(canvas)
    if (light) light.begin(this.field)
    const ground = light ? light.ground : canvas.getContext("2d")
    const c = light ? light.actors : ground
    const w = canvas.width,
      h = canvas.height
    ground.resetTransform()
    ground.imageSmoothingQuality = "high"
    c.imageSmoothingQuality = "high"
    const view = state.view ?? huntView
    const boss = state.boss
    const lens = framing[this.beast.id]
    const size = lens?.size ?? 1
    // Apply the same horizontal projection to the warning, hunter and projectiles.
    // Leave long approaches at their recorded distance and open up close combat.
    const dx = state.fish.x - boss.x
    const spread = lens ? 1 + Math.max(0, lens.spacing - Math.abs(dx) * 0.62) / Math.hypot(dx, 34) : 1
    const groundX = (x) => boss.x + (x - boss.x) * spread
    const f = { ...state.fish, x: groundX(state.fish.x) }
    const midX = boss.x + (f.x - boss.x) * (0.5 - (lens?.bias ?? 0))
    const focus = huntLimit((state.fish.x + boss.x) / (2 * huntField.width), 0, 1)
    // Hold the wider shot through the last wing beat. Return on impact.
    const pullback = lens && boss.move === "dive" ? lens.pullback * diveZoom(boss) : 0
    const z = Math.min(w / view.width, h / view.height) / (1 + pullback)
    if (!light) drawBackdrop(ground, this.field, focus)

    // The paintings have a narrow stone floor. Project depth onto that strip,
    // leaving the actors upright and the simulation and recorded positions intact.
    const gap = Math.abs(f.y - boss.y)
    const depth = Math.min(0.48, (h * (lens ? 0.09 : 0.19)) / Math.max(1, gap * z))
    const groundY = (y) => f.y + (y - f.y) * depth
    const b = { ...boss, y: groundY(boss.y) }
    if (boss.move === "breath" && boss.target) b.target = { x: groundX(boss.target.x), y: groundY(boss.target.y) }
    const midY = (f.y + b.y) / 2
    ground.setTransform(z, 0, 0, z, w / 2 - midX * z, h * 0.815 - midY * z)
    ground.save()
    ground.translate(b.x, f.y)
    ground.scale(spread, depth)
    ground.translate(-b.x, -f.y)
    this.footprint(ground, boss)
    ground.restore()
    const radius = huntSpecies[state.species].radius * (this.beast.scale ?? size)
    c.setTransform(ground.getTransform())
    const bossInFront =
      !view.hunterInFront &&
      !lens &&
      b.hp > 0 &&
      boss.y + (radius - huntFishRadius) * huntDepth * 0.5 >= f.y
    const drawBoss = () => {
      c.save()
      c.translate(b.x, b.y)
      if (bossInFront) c.globalAlpha = 0.7 + 0.3 * huntLimit((Math.hypot(f.x - b.x, f.y - b.y) - 40) / 45, 0, 1)
      this.beast.draw(c, b, state.species, state.time, { ground, size, spread, depth })
      c.restore()
    }
    if (!bossInFront) drawBoss()
    this.drawHunter(c, f, state.time, ground)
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
      c.translate(groundX(s.x), groundY(s.y))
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
      c.translate(groundX(s.x), groundY(s.y) - 23)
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
    if (light) light.render(this.location, f, b, focus, this.beast.light)
  }
}

function diveZoom(boss) {
  const phase = huntLimit(boss.age / boss.duration, 0, 1)
  if (boss.stage === "windup") return Math.sin((Math.min(1, phase / 0.7) * Math.PI) / 2) ** 2
  if (boss.stage === "active") return Math.cos((phase * Math.PI) / 2) ** 2
  return 0
}

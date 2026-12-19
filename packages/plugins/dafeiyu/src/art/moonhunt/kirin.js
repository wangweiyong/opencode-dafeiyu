import huntBeastData from "../../../assets/generated/rigs.json"
import { HuntBeast } from "../rig.js"
import { ease } from "../../hunt/monster.js"
import { halo, lightning } from "./effects.js"

// Each piece has an atlas rectangle and a joint measured from its upper left.
// The two pairs of legs have different silhouettes and sit under the skirt plates.
const regions = huntBeastData.thunderhorn.regions
const unit = 0.11
function piece(path, x, y) {
  const [, , w, h] = regions[path]
  return { path, width: w * unit, height: h * unit, x: (w / 2 - x) * unit, y: (y - h / 2) * unit }
}
const layout = {
  "far-hind": piece("farHind", 114, 45),
  "far-fore": piece("farFore", 174, 74),
  tail: piece("tail", 27, 33),
  hind: piece("hind", 68, 38),
  fore: piece("fore", 79, 38),
  body: piece("torso", 355, 206),
  head: piece("head", 540, 589),
  crest: piece("trophy", 115, 272),
}
// Offsets from the chest, except for the breakable spire which follows the head.
const joints = {
  neck: [-170, 25],
  trophy: [-173, 317],
  tail: [322, 6],
  fore: [-50, -196],
  hind: [320, -178],
  farFore: [-256, -237],
  farHind: [184, -201],
}
// Hoof offsets in rig space and ground height, back to front.
const feet = {
  fore: [-14 * unit, -289 * unit, -2],
  hind: [74 * unit, -280 * unit, 0],
  farFore: [-99 * unit, -205 * unit, 2],
  farHind: [-51 * unit, -219 * unit, 4],
}

export class Kirin extends HuntBeast {
  constructor(image = "./pet-sprites/kirin.webp", scale = 1) {
    super("thunderhorn", image, { layout, feet })
    this.scale = scale
    this.brokenScale = 0
    for (const bone of this.bones) {
      const offset = joints[bone.setup.name]
      if (offset) bone.setup = { ...bone.setup, x: offset[0] * unit, y: offset[1] * unit }
    }
    this.slots = Object.values(layout).map((part) => this.slots.find((s) => s.region.path === part.path))
    this.horn = this.slots.find((s) => s.region.path === "trophy")
  }
  pose(clip, phase, broken, flash) {
    super.pose(clip, phase, broken, flash)
    // Retain the gait and recoil tracks, but anchor the shorter legs under the armour.
    for (const bone of this.bones) {
      const foot = feet[bone.setup.name]
      if (!foot) continue
      const m = bone.world
      const p = bone.parent.world
      const x = bone.setup.x,
        y = bone.setup.y
      m.e = p.e + p.a * x + p.c * y
      m.f = p.f + p.b * x + p.d * y
      const reach = -(m.b * foot[0] + m.d * foot[1])
      if (reach <= 0) continue
      const stretch = (m.f - foot[2]) / reach
      const scale = Math.max(0.46, Math.min(clip === "idle" ? 1.2 : 1, stretch))
      m.b *= scale
      m.d *= scale
    }
  }
  draw(c, b, species, time, stage) {
    c.save()
    c.scale(this.scale, this.scale)
    if (!b.hp) c.globalAlpha *= 1 - ease((b.age - 0.21) / 0.51)
    super.draw(c, b, species, time, stage)
    c.restore()
  }
  // Project a point on the spire into the same coordinates as the combatants.
  hornPoint(b, x, y) {
    const m = this.horn.bone.world
    const dir = Math.cos(b.angle) > 0 ? -1 : 1
    return { x: dir * 1.12 * (m.e + x * m.a + y * m.c), y: -1.12 * (m.f + x * m.b + y * m.d) }
  }
  effect(c, b, clip, phase) {
    const charging = clip === "ram" || clip === "windup-ram"
    if (!charging) super.effect(c, b, clip, phase)
    if (b.broken || !b.hp) {
      this.light = undefined
      return
    }
    const glow = this.hornPoint(b, -4, 13)
    this.light = { x: glow.x * this.scale, y: glow.y * this.scale, scale: this.scale }
    const power = clip === "ram" ? 0.32 * (1 - phase) : clip === "windup-ram" ? phase : 0
    halo(c, glow.x, glow.y, 36, "#ffac22", 0.2 + 0.49 * power)
    if (!power) return
    const tip = this.hornPoint(b, -7, 27)
    for (let i = 0; i < 3; i++) lightning(c, tip.x, tip.y, 31 + i * 8, phase * 30 + i * 71, power)
  }
}

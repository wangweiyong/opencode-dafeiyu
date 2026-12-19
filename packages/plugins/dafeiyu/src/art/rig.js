import { huntMoves } from "../game/battle/catalog.js"
import { shade } from "./ground.js"

import huntBeastData from "../../assets/generated/rigs.json"
// A Canvas player for the region attachments and linear bone tracks used by the Spine 4.2 rigs.
export class HuntBeast {
  constructor(id, texture = "./monster-rig/" + id + ".png", skin) {
    const { data, regions } = huntBeastData[id]
    this.image = new Image()
    this.image.src = texture
    this.id = id
    this.clips = data.animations
    this.brokenScale = id === "thunderhorn" ? 0.37 : 0.62
    const bones = new Map()
    this.bones = data.bones.map((setup) => {
      const bone = { setup, parent: bones.get(setup.parent), world: new DOMMatrix() }
      bones.set(setup.name, bone)
      return bone
    })
    this.slots = data.slots.map((slot) => {
      const attachment = data.skins[0].attachments[slot.name][slot.attachment]
      const region = skin ? { ...attachment, ...skin.layout[slot.name] } : attachment
      return {
        bone: bones.get(slot.bone),
        region,
        rect: regions[region.path ?? slot.attachment],
        color: slot.color,
        image: this.image,
      }
    })
    this.feet = this.slots
      .filter((slot) => /^(fore|middle|hind|farFore|farMiddle|farHind)$/.test(slot.bone.setup.name))
      .map((slot) => {
        const r = slot.region
        const name = slot.bone.setup.name
        // The lowest curl is right of centre. The pointed claws land to the left.
        const [x, y, floor] = skin?.feet?.[name] ?? [
          r.x + (id === "mossshell" ? 9 : -5),
          r.y - r.height * 0.49,
          name.startsWith("far") ? 4 : 0,
        ]
        return { m: slot.bone.world, x, y, floor, width: r.width * 0.73 }
      })
    this.ready = this.image.decode().then(() => {
      for (const slot of this.slots.filter((s) => s.color)) {
        const [, , w, h] = slot.rect
        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const c = canvas.getContext("2d")
        c.drawImage(this.image, ...slot.rect, 0, 0, w, h)
        c.globalCompositeOperation = "multiply"
        c.fillStyle = "#" + slot.color.slice(0, 6)
        c.fillRect(0, 0, w, h)
        c.globalCompositeOperation = "destination-in"
        c.drawImage(this.image, ...slot.rect, 0, 0, w, h)
        slot.image = canvas
        slot.rect = [0, 0, w, h]
      }
    })
  }

  pose(name, time, broken, flash) {
    const clip = this.clips[name].bones
    for (const bone of this.bones) {
      const b = bone.setup,
        tracks = clip[b.name],
        m = bone.world
      const impact = flash > 0 ? this.clips.hit.bones[b.name] : null
      const t = 1 - flash / 0.18
      const angle =
        (((b.rotation ?? 0) + huntTrack(tracks?.rotate, time, "value") + huntTrack(impact?.rotate, t, "value")) *
          Math.PI) /
        180
      const x = (b.x ?? 0) + huntTrack(tracks?.translate, time, "x") + huntTrack(impact?.translate, t, "x")
      const y = (b.y ?? 0) + huntTrack(tracks?.translate, time, "y") + huntTrack(impact?.translate, t, "y")
      const shrink = broken && b.name === "trophy" ? this.brokenScale : 1
      const ca = Math.cos(angle),
        sa = Math.sin(angle)
      const sx = (b.scaleX ?? 1) * shrink,
        sy = (b.scaleY ?? 1) * shrink
      const p = bone.parent?.world
      if (p) {
        m.a = (p.a * ca + p.c * sa) * sx
        m.b = (p.b * ca + p.d * sa) * sx
        m.c = (p.c * ca - p.a * sa) * sy
        m.d = (p.d * ca - p.b * sa) * sy
        m.e = p.a * x + p.c * y + p.e
        m.f = p.b * x + p.d * y + p.f
      } else {
        m.a = ca * sx
        m.b = sa * sx
        m.c = -sa * sy
        m.d = ca * sy
        m.e = x
        m.f = y
      }
    }
  }

  draw(c, boss, species, time, stage = {}) {
    let clip = boss.stage,
      phase = Math.min(1, boss.age / boss.duration)
    if (clip === "stalk") {
      clip = boss.walking ? "walk" : "idle"
      phase = boss.walking ? (boss.stride / [77, 62, 70][species]) % 1 : (time / 1.7) % 1
    } else if (clip === "windup") clip = "windup-" + boss.move
    else if (clip === "active") clip = boss.move
    if (clip === "recover" && this.clips["recover-" + boss.move]) clip = "recover-" + boss.move
    if (clip === "down" && boss.hp === 0) clip = "defeat"
    this.pose(clip, phase, boss.broken, boss.hp === 0 ? 0 : boss.flash)
    // Interpolation between rotated keyframes can lift every foot at once.
    // Seat the lowest supporting foot, preserving the clearance of swinging legs.
    if (clip === "walk" || clip === "idle") {
      const lift = Math.min(...this.feet.map(({ m, x, y, floor }) => m.b * x + m.d * y + m.f - floor))
      for (const foot of this.feet) foot.m.f -= lift
    }
    c.save()
    const scale = 1.12 * (stage.size ?? 1)
    c.scale(Math.cos(boss.angle) > 0 ? -scale : scale, -scale)
    if (stage.ground) {
      stage.ground.save()
      stage.ground.setTransform(c.getTransform())
      stage.ground.globalAlpha = c.globalAlpha
      this.shadow(stage.ground)
      stage.ground.restore()
    }
    this.drawPose(c)
    c.restore()
    this.effect(c, boss, clip, phase, stage)
  }

  // Work in the rig's own coordinates (+Y up), including its facing and camera scale.
  shadow(c) {
    const lift = Math.max(0, this.bones[0].world.f)
    const turtle = this.id === "mossshell"
    const density = 1 / (1 + lift * 0.04)
    shade(c, 0, 1, (turtle ? 108 : 85) + lift * 0.4, 15 + lift * 0.2, 0.63 * density)
    if (turtle) {
      const neck = this.bones.find((b) => b.setup.name === "neck").world
      shade(c, neck.e - 26 * neck.a, 1, 48, 9, 0.48 * density)
    }
    if (lift > 12) return
    for (const { m, x, y, floor, width } of this.feet) {
      const height = m.b * x + m.d * y + m.f
      const air = Math.max(lift, height - floor)
      if (air >= 12) continue
      shade(c, m.a * x + m.c * y + m.e, Math.min(height, floor), width, width * 0.22, 0.8 * (1 - air / 12))
    }
  }

  drawPose(c) {
    for (const slot of this.slots) {
      const m = slot.bone.world,
        r = slot.region
      c.save()
      c.transform(m.a, m.b, m.c, m.d, m.e, m.f)
      c.translate(r.x ?? 0, r.y ?? 0)
      if (r.rotation) c.rotate((r.rotation * Math.PI) / 180)
      c.scale(r.scaleX ?? 1, -(r.scaleY ?? 1))
      c.drawImage(slot.image, ...slot.rect, -r.width / 2, -r.height / 2, r.width, r.height)
      c.restore()
    }
  }

  effect(c, boss, clip, t, { size = 1, spread = 1, depth = 1 } = {}) {
    const arc = clip === "sweep" || clip === "backswing"
    const storm = ["recharge", "windup-surge", "surge"].includes(clip)
    if (!arc && !storm && clip !== "breath" && clip !== "windup-breath" && clip !== "dive" && clip !== "ram") return
    const left = Math.cos(boss.angle) < 0
    const color = {
      thunderhorn: "#ffdc65",
      mossshell: "#c5f292",
      cloudwing: "#c3dcff",
    }[this.id]
    c.save()
    c.lineCap = "round"
    c.lineJoin = "round"
    c.strokeStyle = color
    c.fillStyle = color
    if (arc) {
      const progress = clip === "sweep" ? t : Math.max(0, (t - 0.45) / 0.55)
      c.scale((clip === "sweep") === left ? spread : -spread, 0.39)
      c.globalAlpha *= Math.sin(progress * Math.PI)
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        c.lineWidth = 6 - j * 2
        c.ellipse(0, -38, 133 - j * 9, 117 - j * 7, 0, progress * 3 - 2.5, progress * 3 + 0.48)
        c.stroke()
      }
    } else if (clip === "dive" || clip === "ram") {
      const impact = clip === "dive" ? Math.max(0, (t - 0.08) / 0.92) : t
      c.globalAlpha *= Math.sin(Math.PI * impact)
      c.lineWidth = 3
      c.beginPath()
      c.ellipse(0, -3, 18 + 76 * impact, 5 + 24 * impact, 0, 0, Math.PI * 2)
      c.stroke()
    } else {
      const joint = this.bones.find((b) => b.setup.name === (storm ? "trophy" : "neck")).world
      const [x, y] = storm
        ? [-10, 24]
        : ({ mossshell: [-31, -10], cloudwing: [-24, 9] }[this.id] ?? [-38, 4])
      const sx = (joint.e + joint.a * x + joint.c * y) * (left ? 1.12 : -1.12) * size
      const sy = -(joint.f + joint.b * x + joint.d * y) * 1.12 * size
      c.translate(sx, sy)
      const r = clip === "surge" ? 38 : 8 + 19 * t
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, r)
      glow.addColorStop(0, "#fffdeb")
      glow.addColorStop(0.3, color + "d0")
      glow.addColorStop(1, color + "00")
      c.fillStyle = glow
      c.fillRect(-r, -r, r * 2, r * 2)
      if (storm) {
        c.globalAlpha *= clip === "surge" ? 1 - t : 0.28 + 0.6 * t
        for (let j = 0; j < 7; j++) {
          c.rotate((Math.PI * 2) / 7)
          c.beginPath()
          c.moveTo(0, 0)
          const length = clip === "surge" ? 125 + 65 * t : 13 + 26 * t
          for (let k = 1; k <= 6; k++)
            c.lineTo((length * k) / 6, Math.sin(k * 13 + j * 37 + Math.floor(t * 18)) * length * 0.11)
          c.lineWidth = clip === "surge" ? 3 : 1.6
          c.stroke()
        }
      } else if (clip === "breath") {
        const dx = Math.cos(boss.angle) * huntMoves.breath.reach * spread - sx
        const dy = Math.sin(boss.angle) * huntMoves.breath.reach * depth - sy
        // The raised muzzle aims at the locked position, even after a dodge.
        const ax = boss.target ? boss.target.x - boss.x - sx : 0
        const ay = boss.target ? boss.target.y - boss.y - sy - 30 : 0
        c.globalAlpha *= Math.min(1, t * 12, (1 - t) * 9)
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(ax * 0.8, ay, ax + (dx - ax) / 14, ay + (dy - ay) / 14)
        for (let i = 3; i <= 28; i++) {
          const wave = Math.sin(i * 0.68 - t * 17) * i * 0.27
          c.lineTo(ax + ((dx - ax) * i) / 28, ay + ((dy - ay) * i) / 28 + wave)
        }
        for (const [width, ink] of [
          [32, color + "70"],
          [17, color],
          [6, "#fffce2"],
        ]) {
          c.lineWidth = width
          c.strokeStyle = ink
          c.stroke()
        }
      }
    }
    c.restore()
  }
}

function huntTrack(keys, time, axis) {
  if (!keys?.length || time < (keys[0].time ?? 0)) return 0
  const next = keys.findIndex((k) => k.time > time)
  if (next < 0) return keys.at(-1)[axis] ?? 0
  const a = keys[next - 1],
    b = keys[next]
  const from = a[axis] ?? 0,
    to = b[axis] ?? 0
  return from + ((to - from) * (time - (a.time ?? 0))) / (b.time - (a.time ?? 0))
}

// Miniatures sample the same stage names, durations and poses as recorded hunts.

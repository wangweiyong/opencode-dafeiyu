import { fx, glow, gradient, palette, shadow, surface } from "./paint.js"
import { ease } from "./monster.js"
import { mantle } from "./storm.js"
import { warning } from "./effects.js"

function blade(c, a, art, light, litOnly = false) {
  if (a.intact) return
  const dx = ((a.tx - a.ax) * a.flip) / a.scale
  const dy = (a.ty - a.ay) / a.scale
  const len = Math.hypot(dx, dy)
  const x = ((a.ax - a.x) * a.flip) / a.scale
  const y = (a.ay - a.y) / a.scale
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(dy, dx) + 0.043)
  if (!litOnly) c.drawImage(art.edge, -3, -18, len + 6, 37)
  if (light > 0) {
    glow(c, len * 0.55, 1, len * 0.63, 21, palette.blue, light * 0.7)
    glow(c, len * 0.8, -2, len * 0.36, 8, palette.white, light * 0.73)
    // This spark has an opaque black matte. Only add it over the painted
    // combat scene, never onto the transparent gallery canvas.
    if (litOnly) fx(c, art, 2, len * 0.87, -4, 114, 55, 0, light * 0.92)
  }
  c.restore()
}

function sprite(c, art, a, light = 0) {
  c.save()
  c.translate(a.x, a.y)
  c.scale(a.scale * a.flip, a.scale)
  c.drawImage(art[a.key], a.sx, a.sy, a.w, a.h, a.dx, a.dy, a.w, a.h)
  if (a.name === "hero") blade(c, a, art, light)
  c.restore()
}

export function still(c, art, a, light = 0.38) {
  sprite(c, art, a, light)
}

export function figures(art) {
  const layers = [surface(834, 585), surface(610, 525)]
  function render(c, a, hero, flash, lit, warm, power, light) {
    const layer = layers[Number(hero)]
    const image = layer.canvas
    const ox = hero ? 254 : 430,
      oy = hero ? 460 : 539
    layer.clearRect(0, 0, image.width, image.height)
    layer.save()
    layer.translate(ox, oy)
    layer.drawImage(art[a.key], a.sx, a.sy, a.w, a.h, a.dx, a.dy, a.w, a.h)
    layer.globalCompositeOperation = "source-atop"
    layer.fillStyle = gradient(layer, 0, a.dy, "#09233f70", "#234e7a30")
    layer.fillRect(a.dx, a.dy, a.w, a.h)
    if (lit > 0) {
      const x = ((a.ax - a.x) * a.flip) / a.scale
      const y = (a.ay - a.y) / a.scale
      const g = layer.createRadialGradient(x, y, 4, x, y, hero ? 210 : 324)
      g.addColorStop(0, warm + "ad")
      g.addColorStop(1, warm + "00")
      layer.globalAlpha = lit
      layer.fillStyle = g
      layer.fillRect(a.dx, a.dy, a.w, a.h)
    }
    if (flash > 0) {
      layer.globalAlpha = flash
      layer.fillStyle = hero ? "#ffb195" : "#fff8db"
      layer.fillRect(a.dx, a.dy, a.w, a.h)
    }
    layer.restore()
    if (hero) {
      layer.save()
      layer.translate(ox, oy)
      blade(layer, a, art, 0)
      layer.restore()
    }
    shadow(c, a.x, a.floor, hero ? 174 : 353, hero ? 29 : 57, hero ? 0.69 : 0.76)
    shadow(c, a.x, a.floor + 4, hero ? 110 : 290, hero ? 11 : 22, hero ? 0.74 : 0.88)
    // The puddles reflect only the lowest part of the silhouette. Break
    // the reflection across the stones, keeping the ripples fixed in place.
    c.save()
    c.translate(a.x, a.floor)
    c.scale(a.flip * a.scale, -0.59 * a.scale)
    const surfaceY = oy + (a.floor - a.y) / a.scale
    for (let strip = 0; strip < 8; strip++) {
      c.globalAlpha = 0.15 * (1 - strip / 8)
      const y = (strip + 1) * 11
      c.drawImage(image, 0, surfaceY - y, image.width, 11, -ox + Math.sin(strip * 11) * strip, -y, image.width, 11)
    }
    c.restore()
    if (a.floor === a.y) {
      c.save()
      c.translate(a.x, a.floor + 2)
      c.scale(a.flip * a.scale, -0.32)
      c.globalAlpha = 0.66
      c.drawImage(image, 0, oy - 20, image.width, 22, -ox, -20, image.width, 22)
      c.restore()
    }
    c.save()
    c.translate(a.x, a.y)
    c.scale(a.flip * a.scale, a.scale)
    c.drawImage(image, -ox, -oy)
    if (power > 0.01) {
      c.globalCompositeOperation = "lighter"
      c.globalAlpha = power
      c.drawImage(image, -ox, -oy)
    }
    if (hero && light > 0.01) {
      c.globalAlpha = 1
      blade(c, a, art, light, true)
    }
    c.restore()
  }

  function draw(c, shot, t, info) {
    const { p, b, hunter: h, beast: m } = shot
    const intensity = b.warning && b.lead > 0 ? ease((21 - b.lead) / 7) * ease(b.lead / 13) : 0
    const bladePower = p.clip === "A4" ? ease(p.age / 75) * (1 - ease((p.age - 117) / 30)) : 0
    const blue = p.move === "D3" || p.move === "D1" || p.boost || bladePower || p.poise
    const light = blue ? 1 : Math.min(1, info.swing + 0.35 + 0.08 * Math.sin(t * 5))
    if (Math.abs(shot.bv) > 7) {
      c.save()
      for (let j = 3; j > 0; j--) {
        c.translate(-shot.bv * 0.67, 0)
        c.globalAlpha = 0.06 + (j - 1) * 0.03
        sprite(c, art, m)
      }
      c.restore()
    }
    c.save()
    c.translate(info.kick, 0)
    render(
      c,
      m,
      false,
      info.bright,
      b.warning === "rear" || b.warning === "hip" ? 0 : intensity * 0.4,
      "#fa1026",
      b.phase === 2 ? 0.085 : 0,
      0,
    )
    mantle(c, m, shot.tick, b.clip, b.at)
    if (b.phase === 2 && b.clip !== "dead") {
      glow(c, m.ax, m.ay, 147, 127, palette.gold, (b.part === 0 ? 0.17 : 0.42) + 0.08 * Math.cos(t * 14))
      fx(c, art, 2, m.ax, m.ay, 164, 87, 0, b.part === 0 ? 0.24 : 0.82)
    } else if (b.clip !== "dead" && b.clip !== "topple") {
      glow(c, m.ax, m.ay, 17, 10, palette.gold, 0.9)
    }
    warning(c, m, b.warning, b.lead)
    c.restore()
    if (p.move === "D1" || p.move === "A2" || p.move === "A5" || p.move === "D2") {
      for (const [i, ghost] of info.echoes.entries()) {
        c.save()
        c.globalAlpha = 0.19 - i * 0.057
        c.globalCompositeOperation = "lighter"
        sprite(c, art, ghost, 0.12)
        c.restore()
      }
    }
    if (blue) {
      glow(c, h.x, h.y - 103, 182, 183, p.poise ? palette.gold : palette.blue, 0.34)
      glow(c, h.x, h.floor, 212, 26, palette.blue, 0.47)
    }
    c.save()
    c.translate(info.brace, 0)
    render(c, h, true, info.hurt, blue ? 0.49 : 0, p.poise ? palette.gold : palette.blue, blue ? 0.16 : 0.06, light)
    if (shot.celebration >= 0 && shot.celebration < 28) {
      const shimmer = Math.sin((Math.PI * shot.celebration) / 28)
      glow(c, h.tx, h.ty, 78, 78, palette.gold, shimmer * 0.58)
      fx(c, art, 2, h.tx, h.ty, 209, 76, -0.25 * h.flip, shimmer)
    }
    c.restore()
  }
  return draw
}

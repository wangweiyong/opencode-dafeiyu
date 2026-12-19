import { clamp, ease } from "./monster.js"
import { glow, gradient, surface, tau } from "./paint.js"
import { rng } from "./hunt.js"

// Lanterns on the plugin's night street, measured in the 1600 x 900 stage.
const lamps = [
  [155, 518, 108],
  [351, 335, 75],
  [480, 404, 49],
  [506, 628, 94],
  [641, 548, 168],
  [1086, 510, 79],
  [1296, 508, 79],
  [1466, 629, 97],
  [1506, 519, 88],
]

export function weather(art) {
  const random = rng(1116)
  const flies = Array.from({ length: 42 }, () => ({
    x: random() * 1600,
    y: 75 + random() * 646,
    speed: 0.42 + random() * 0.61,
    phase: random() * tau,
  }))
  const vignette = surface(1280, 720)
  const falloff = vignette.createRadialGradient(640, 363, 265, 640, 363, 762)
  falloff.addColorStop(0, "#02081700")
  falloff.addColorStop(0.72, "#070a1818")
  falloff.addColorStop(1, "#02041687")
  vignette.fillStyle = falloff
  vignette.fillRect(0, 0, 1280, 720)

  function back(c, shot, t) {
    // Anchor the street at the paving so a high camera never raises a
    // character's feet onto the shop steps. Pan the lights with the houses.
    const zoom = 1.035
    const offset = clamp((800 - shot.cx) * 0.23, -799 * (zoom - 1), 799 * (zoom - 1))
    const y = clamp((450 - shot.cy) * 0.33, -214 * (zoom - 1), 684 * (zoom - 1))
    c.save()
    c.translate(800 + offset, 685 + y)
    c.scale(zoom, zoom)
    c.translate(-800, -685)
    c.drawImage(art.street, 0, 0, 1600, 900)
    const storm = shot.b.phase === 2
    const charge = storm && shot.b.move === "roar" ? ease((shot.b.age - 28) / 21) : Number(storm)
    if (charge) {
      c.globalAlpha = charge
      c.fillStyle = gradient(c, 0, 890, "#14144d54", "#24133d1d")
      c.fillRect(0, 0, 1600, 900)
      c.globalAlpha = 1
    }
    for (const [x, y, r] of lamps) {
      const flicker = 0.095 + Math.sin(t * 3.2 + x) * 0.024 + Math.cos(t * 5.3 + x) * 0.014
      glow(c, x, y, r, r * 1.17, "#76ceff", flicker)
      if (y > 600) glow(c, x, y + 41, r * 1.2, 16, "#77bde6", flicker * 0.85)
    }
    for (const p of flies) {
      const a = p.speed * t + p.phase
      const light = Math.max(0, Math.cos(a * 1.82)) ** 2
      if (light < 0.02) continue
      const x = p.x + 32 * Math.cos(a) + 8 * Math.sin(a * 3)
      const y = p.y + 19 * Math.sin(a * 1.4)
      glow(c, x, y, 15, 15, "#6fbdff", light * 0.29)
      glow(c, x, y, 3.4, 3.4, "#b5e5ff", light * 0.74)
    }
    c.restore()
  }

  function front(c, shot, t) {
    c.drawImage(vignette.canvas, 0, 0, 1600, 900)
    if (shot.p.hp > 0 && shot.p.hp <= 24 && shot.b.hp > 0) {
      const beat = 0.56 + 0.15 * Math.sin(t * 5)
      c.fillStyle = gradient(c, 900, 765, "rgba(154,9,19," + beat * 0.55 + ")", "#99081700")
      c.fillRect(0, 765, 1600, 135)
    }
  }
  return { back, front }
}

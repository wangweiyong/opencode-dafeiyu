// In stage units, so the penumbra follows the camera through a close-up.
export function shade(c, x, y, width, height, opacity) {
  c.save()
  c.translate(x, y)
  c.scale(width, height)
  c.globalAlpha *= opacity
  const ink = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  ink.addColorStop(0, "#090912")
  ink.addColorStop(0.38, "#0b0b18bd")
  ink.addColorStop(0.76, "#100f202c")
  ink.addColorStop(1, "#100f2000")
  c.fillStyle = ink
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

export function shoeShadows(c, f, soles, lift = 0) {
  shade(c, f.x, f.y, 48 + lift, 9 + lift * 0.3, 0.55 / (1 + lift * 0.08))
  if (lift >= 8) return
  for (const x of soles) shade(c, f.x + x, f.y, 14, 3.8, 0.76 * (1 - lift / 8))
}

const clamp = (x) => Math.max(0, Math.min(1, x))
const rnd = (i) => Math.sin(124.67 * i + 47.12) * 0.5 + 0.5
export function halo(c, x, y, r, color, opacity) {
  c.save()
  c.globalAlpha = clamp(opacity)
  c.globalCompositeOperation = "lighter"
  const gradient = c.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, "#fff6dc")
  gradient.addColorStop(0.14, color + "ab")
  gradient.addColorStop(0.5, color + "35")
  gradient.addColorStop(1, color + "00")
  c.fillStyle = gradient
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}

export function lightning(c, x, y, r, seed, alpha) {
  c.save()
  c.translate(x, y)
  c.rotate(seed * 2.4)
  c.globalCompositeOperation = "lighter"
  c.globalAlpha = clamp(alpha)
  c.shadowColor = "#83caff"
  c.shadowBlur = 11
  c.strokeStyle = "#c8eaff"
  c.lineWidth = 1.4
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 1; i <= 12; i++) {
    const px = (r * (i + rnd(i * 23 + seed))) / 13
    const py = (rnd(seed + i * 17) - 0.5) * r * 0.28
    c.lineTo(px, py)
    if (i === 6) {
      c.lineTo(px + 9, py - 10)
      c.lineTo(px + 15, py - 7)
      c.lineTo(px + 24, py - 17)
      c.moveTo(px, py)
    }
  }
  c.stroke()
  c.restore()
}

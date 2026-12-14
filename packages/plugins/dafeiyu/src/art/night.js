export function drawNightCard(canvas, scene, date) {
  const c = canvas.getContext("2d")
  c.setTransform(canvas.width / 900, 0, 0, canvas.height / 460, 0, 0)
  const whale = scene === "whale"
  const sky = c.createLinearGradient(0, 0, 0, 460)
  sky.addColorStop(0, whale ? "#121949" : "#321d4b")
  sky.addColorStop(0.68, whale ? "#49aabf" : "#faab97")
  sky.addColorStop(0.69, "#365079")
  sky.addColorStop(1, "#111838")
  c.fillStyle = sky
  c.fillRect(0, 0, 900, 460)
  const moon = whale ? 615 : 240
  c.fillStyle = "#fff7cf"
  c.beginPath()
  c.arc(moon, 135, 79, 0, Math.PI * 2)
  c.fill()
  for (let i = 0; i < 105; i++) {
    const x = ((date % 900) + i * 653) % 900,
      y = (i * i * 47 + (date % 300)) % 300
    c.fillRect(x, y, 1 + (i % 3), 1 + (i % 3))
    if (!whale && i % 14 === 0) {
      c.strokeStyle = "#ffe7bdad"
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 85, y - 54)
      c.stroke()
    }
  }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = ["#4e6684", "#404e75", "#314468", "#23365a", "#19264d"][i]
    c.beginPath()
    c.moveTo(0, 330)
    for (let x = 0; x <= 900; x += 15)
      c.lineTo(x, 248 + i * 13 + Math.sin(i * 12 + x / 93) * 26 + Math.cos(x / 34 + i) * 9)
    c.lineTo(900, 330)
    c.fill()
  }
  c.fillStyle = "#ffebb296"
  for (let i = 0; i < 26; i++) c.fillRect(moon + Math.sin(i * 93) * i * 1.8 - 18, 333 + i * 5, 26 + i, 2)
  if (whale) {
    c.fillStyle = "#152951"
    c.fill(
      new Path2D(
        "M190 165 Q248 62 434 137 Q550 189 666 166 Q688 109 770 111 Q735 136 720 166 Q752 175 776 213 Q715 223 667 184 Q530 248 408 237 Q363 283 302 267 L351 224 Q211 229 190 165Z",
      ),
    )
    c.fillStyle = "#fee8a8"
    c.beginPath()
    c.arc(243, 171, 5, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = "#62c6d5"
    c.lineWidth = 3
    c.stroke(new Path2D("M191 165 Q244 208 311 196 M403 155 Q487 190 557 185"))
  }
  c.fillStyle = "#0e1832"
  c.fill(new Path2D("M0 370 Q100 360 182 400 L392 422 L450 460 H0Z M900 380 Q830 410 689 429 L637 460 H900Z"))
  c.fillStyle = "#ffe39a"
  for (let i = 0; i < 16; i++) c.fillRect(20 + i * 56, 345 + Math.sin(i * 7) * 12, 6, 6)
}

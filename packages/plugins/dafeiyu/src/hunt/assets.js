import { lighting } from "../art/lighting.js"
import { atlases } from "./cels.js"

// Render the journal's night street once, before any UI or combat lights.
// Keeping the final bitmap lets the temporary WebGL pass be collected.
async function nightStreet(image) {
  const canvas = document.createElement("canvas")
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  // Local file previews cannot upload or read back pixels from sibling files.
  if (location.protocol === "file:") {
    const c = canvas.getContext("2d")
    c.filter = "grayscale(85%)"
    c.drawImage(image, 0, 0)
    c.filter = "none"
    c.globalCompositeOperation = "multiply"
    c.fillStyle = "#83bcff"
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.globalCompositeOperation = "lighter"
    c.fillStyle = "#071322"
    c.fillRect(0, 0, canvas.width, canvas.height)
    return canvas
  }
  const light = lighting(canvas)
  if (light) {
    light.begin(image)
    const offstage = { x: -1000, y: -1000 }
    light.render("thunderhorn", offstage, offstage, 0.5)
    return createImageBitmap(canvas)
  }

  // Canvas-only browsers still need blue paper windows and cool paving.
  const c = canvas.getContext("2d")
  c.drawImage(image, 0, 0)
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height)
  const data = pixels.data
  for (let y = 0; y < canvas.height; y++) {
    const ground = 2 ** -(((y / canvas.height - 0.818) * 11) ** 2)
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4
      const value = data[i] * 0.27 + data[i + 1] * 0.62 + data[i + 2] * 0.11
      const t = Math.min(1, Math.max(0, ((data[i] - data[i + 2]) / 255 - 0.23) / 0.44))
      const lamp = t * t * (3 - 2 * t)
      const wash = ground * 2 ** -(((x / canvas.width - 0.5) * 2.5) ** 2) * (115 + value * 3)
      const color = 0.35 * (1 - lamp)
      data[i] = (value + (data[i] - value) * color) * 0.64 + 13 * lamp + 7 + 0.012 * wash
      data[i + 1] = (value + (data[i + 1] - value) * color) * 0.94 + 41 * lamp + 12 + 0.065 * wash
      data[i + 2] = (value + (data[i + 2] - value) * color) * 1.21 + 46 * lamp + 15 + 0.122 * wash
    }
  }
  c.putImageData(pixels, 0, 0)
  return canvas
}

export async function loadArt(progress, signal) {
  const art = {}
  const pages = Object.entries(atlases).flatMap(([key, sheet]) =>
    Array.from(new Set(sheet.atlas.map(([page]) => key + page))),
  )
  const assets = ["street", "icons", "edge", "foil", "bell", "lightning", ...pages]
  progress.max = assets.length
  for (let i = 0; i < assets.length; i += 3) {
    if (signal.aborted) return
    await Promise.all(
      assets.slice(i, i + 3).map(async (key) => {
        const image = new Image()
        image.src = key === "street" ? "./pet-sprites/field-thunderhorn.webp" : "./hunt/" + key + ".webp"
        await image.decode()
        if (signal.aborted) return
        // Predecode the atlas pages to avoid a stall during the first charge.
        if (pages.includes(key)) {
          const atlas = document.createElement("canvas")
          atlas.width = image.naturalWidth
          atlas.height = image.naturalHeight
          atlas.getContext("2d").drawImage(image, 0, 0)
          art[key] = atlas
        } else art[key] = key === "street" ? await nightStreet(image) : image
        progress.value++
      }),
    )
  }
  return art
}

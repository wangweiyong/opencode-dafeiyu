// Offline art tool. Run from a scratch directory with sharp available.
const sharp = require("sharp")
const fs = require("node:fs")
const clips = require("./timing.cjs")
const { sprites } = require("./sprites.cjs")
const { hero, beast, storm, pulse, rest, hunter } = require("./poses.cjs")
if (!process.env.DAFEIYU_ART_DIR) throw new Error("Set DAFEIYU_ART_DIR to the original artwork directory")
const source = process.env.DAFEIYU_ART_DIR + "/"
const dest = __dirname + "/../../assets/hunt/"
const actors = {
  hero: { sheets: hero, w: 448, h: 384, cx: 194, cy: 337, scale: 0.61 },
  bull: { sheets: { ...beast, breathe: rest }, w: 800, h: 544, cx: 416, cy: 520, scale: 0.84 },
  storm: {
    sheets: { ...storm, pulse },
    w: 800,
    h: 544,
    cx: 416,
    cy: 520,
    scale: 0.84,
  },
}
// Draw the rigid odachi from the grip and tip on each original illustration.
async function separate(png, [x, y, u, v], key) {
  // Keep the integrated blade in cels where it crosses the face or is
  // foreshortened by the victory bow.
  if (/^victory[1245]$/.test(key)) return png
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  const length = Math.hypot(u - x, v - y)
  const original = Buffer.from(data)
  const overBody = ["evade0", "evade1", "evade2", "slash1", "heavy4", "mobility4", "jump0", "jump5"].includes(key)
  // On the close guard and the bow, the hair touches the back of the
  // blade. Cut just the steel and leave the guard and cheek intact.
  const nearFace = { stance3: 72, victory3: 72, victory0: 55 }[key]
  const a = (u - x) / length,
    b = (v - y) / length
  for (let i = 0; i < info.width * info.height; i++) {
    const dx = (i % info.width) - x,
      dy = Math.floor(i / info.width) - y
    const s = dx * a + dy * b,
      t = dy * a - dx * b
    if (key === "evade5" && s > 83 && Math.abs(t) < 27) data[i * 4 + 3] = 0
    if (key === "jump1" && i / info.width < 138 && i % info.width > 221) data[i * 4 + 3] = 0
    if (s < (nearFace ? 7 : key.startsWith("hunter") ? 5 : 2) || s > length + 7) continue
    const overlap = [
      "heavy0",
      "jump1",
      "jump2",
      "dive0",
      "dive1",
      "slash5",
      "heavy1",
      "run0",
      "run3",
      "run2",
      "run5",
      "mobility4",
      "evade1",
      "evade3",
      "evade4",
      "evade5",
    ].includes(key)
    const middle =
      {
        evade0: 5,
        evade1: 4,
        evade2: 9,
        evade3: 10,
        evade4: 6,
        evade5: 13,
        victory0: 3,
        victory3: 6,
        mobility3: -5,
        jump2: 22,
        dive0: 18,
        dive1: 6,
        heavy1: 12,
        slash5: 18,
        stance3: 10,
        jump1: 12,
        heavy0: 10,
      }[key] ?? 6
    const arc = (middle * 4 * s * (length - s)) / (length * length)
    if (["slash5", "jump2", "dive0", "heavy1"].includes(key) && s > 65 && t > 1 && t < 35) data[i * 4 + 3] = 0
    if (nearFace && s < nearFace && t < arc - 4) continue
    if (Math.abs(t - arc) >= (overBody ? 6 : overlap || nearFace ? 8 : 14)) continue
    data[i * 4 + 3] = 0
    if (!overBody) continue
    // Continue the surrounding fabric or leg under the separate steel layer.
    const pixel = (offset) => 4 * (i + Math.round(-b * offset) + info.width * Math.round(a * offset))
    const l = pixel(arc - t - 7),
      r = pixel(arc - t + 7)
    const k = Math.min(1, Math.max(0, (t - arc + 7) / 14))
    if (original[l + 3] < 100 && original[r + 3] < 100) continue
    if ((original[l + 3] < 100 && k < 0.46) || (original[r + 3] < 100 && k > 0.54)) continue
    const weight = original[l + 3] < 100 ? 1 : original[r + 3] < 100 ? 0 : k
    for (let j = 0; j < 4; j++) data[i * 4 + j] = Math.round(original[l + j] * (1 - weight) + original[r + j] * weight)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}
async function normalize(actor) {
  const { sheets, w, h, cx, cy, scale } = actors[actor]
  const dir = actor + "/keys"
  fs.mkdirSync(dir, { recursive: true })
  const anchors = {}
  for (const [sheet, poses] of Object.entries(sheets)) {
    const art = await sprites(source + sheet + ".png")
    if (art.length !== poses.length) throw Error(sheet + ": " + art.length)
    for (const [i, pose] of poses.entries()) {
      const key = sheet.replace("2", "") + i
      const s = art[i]
      const [x, size, lift, x1, y1, x2, y2] = pose
      const k = size * scale
      const left = Math.round(cx + (s.lo - 4 - x) * k)
      const top = Math.round(cy - (s.end - s.top + 5 + lift) * k)
      const width = Math.round((s.hi - s.lo + 9) * k)
      const height = Math.round((s.end - s.top + 9) * k)
      if (left < 0 || top < 0 || left + width > w || top + height > h)
        throw Error(sheet + i + " " + [left, top, width, height])
      const input = await s.get().resize(width, height, { fit: "fill" }).png().toBuffer()
      const frame = sharp({ create: { width: w, height: h, channels: 4, background: "#00000000" } }).composite([
        { input, left, top },
      ])
      const png = await frame.png().toBuffer()
      const buf =
        actor === "hero"
          ? await separate(
              png,
              [cx + (x1 - x) * k, cy + (y1 - s.end - lift) * k, cx + (x2 - x) * k, cy + (y2 - s.end - lift) * k],
              key,
            )
          : png
      fs.writeFileSync(dir + "/" + key + ".png", buf)
      anchors[key] = [(x1 - x) * k, (y1 - s.end - lift) * k, (x2 - x) * k, (y2 - s.end - lift) * k].map(Math.round)
    }
  }
  if (actor === "hero") {
    // Retain the plugin's silhouettes and stance pivots at one fixed scale.
    // Fit the same odachi as the combat cels to the original hands.
    const sheet = sharp(__dirname + "/../../assets/pet-sprites/hunter.webp")
    const k = 0.78
    for (const [key, [left, top, width, height, x, y, gx, gy, tx, ty]] of Object.entries(hunter)) {
      const input = await sheet
        .clone()
        .extract({ left, top, width, height })
        .resize(Math.round(width * k))
        .png()
        .toBuffer()
      const frame = sharp({ create: { width: w, height: h, channels: 4, background: "#00000000" } })
      const png = await frame
        .composite([{ input, left: cx + Math.round((left - x) * k), top: cy + Math.round((top - y) * k) }])
        .png()
        .toBuffer()
      const grip = [(gx - x) * k, (gy - y) * k, (tx - x) * k, (ty - y) * k].map(Math.round)
      anchors[key] = grip
      const buf = await separate(png, [cx + grip[0], cy + grip[1], cx + grip[2], cy + grip[3]], key)
      fs.writeFileSync(dir + "/" + key + ".png", buf)
    }
  }
  fs.writeFileSync(actor + "/sockets.json", JSON.stringify(anchors))
}
const dirs = ["hero", "bull", "storm"]
async function main() {
  const names = process.argv.slice(3)
  for (const actor of names.length ? names : dirs) {
    if (process.argv[2] === "keys" || process.argv[2] === "all") await normalize(actor)
    if (process.argv[2] === "pack" || process.argv[2] === "all") await pack(actor)
  }
}

// Preserve the visible silhouette for blade contact and spark placement.
// Reach, lane and timing remain independent of the camera and display scale.
function spans(data, info, x, y, x1, y1) {
  const result = []
  for (let v = y; v <= y1; v += 5) {
    const row = []
    let active = false
    const offset = Math.min(v + 2, y1) * info.width
    for (let u = x; u <= x1; u++) {
      const solid = data[(offset + u) * 4 + 3] >= 104
      if (solid !== active) row.push(u - x)
      active = solid
    }
    if (active) row.push(x1 - x + 1)
    result.push(row)
  }
  return result
}

async function trim(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  let x = info.width,
    y = info.height,
    x1 = 0,
    y1 = 0
  for (let i = 0; i < data.length / 4; i++) {
    if (data[i * 4 + 3] < 16) continue
    const u = i % info.width,
      v = (i / info.width) | 0
    if (u < x) x = u
    if (v < y) y = v
    if (u > x1) x1 = u
    if (v > y1) y1 = v
  }
  return {
    file,
    x,
    y,
    width: x1 - x + 1,
    height: y1 - y + 1,
    outline: file.startsWith("hero/") ? undefined : spans(data, info, x, y, x1, y1),
  }
}
async function pack(actor) {
  const poses = JSON.parse(fs.readFileSync(actor + "/sockets.json"))
  const { cx, cy } = actors[actor]
  const names = [...new Set(Object.values(clips[actor]).flatMap((seq) => seq.map(([, key]) => key)))]
  const drawings = Object.fromEntries(
    names.map((key, index) => {
      const [x, y, u, v] = poses[key]
      if (actor !== "hero") return [key, [index, x, y, u, v]]
      if (/^victory[1245]$/.test(key)) return [key, [index, x, y, u, v, 1]]
      // The plugin's lowered short blade would hit the paving at odachi length.
      const angle = key === "hunter7" ? Math.asin((-12 - y) / 192) : Math.atan2(v - y, u - x)
      const tipX = Math.round(x + Math.cos(angle) * 192)
      const tipY = Math.min(5, Math.round(y + Math.sin(angle) * 192))
      return [key, [index, x, y, tipX, tipY]]
    }),
  )
  const frames = {}
  // Hold the nearest authored pose on the 60 Hz timeline. The image,
  // blade and horn sockets always change together at the same cut.
  for (const [clip, seq] of Object.entries(clips[actor])) {
    const order = []
    for (let i = 1; i < seq.length; i++) {
      const [start, from] = seq[i - 1]
      const [end, to] = seq[i]
      // At the midpoint advance to the next pose so the outgoing sword
      // cannot linger into the next strike's contact window.
      for (let t = start; t < end; t++) order.push(drawings[t - start < end - t ? from : to])
    }
    frames[clip] = order
  }
  const atlas = []
  const files = names.map((key) => "keys/" + key + ".png")
  const sprites = []
  for (let i = 0; i < files.length; i += 8) {
    sprites.push(...(await Promise.all(files.slice(i, i + 8).map((name) => trim(actor + "/" + name)))))
  }
  const width = 3072
  const height = 3072
  const pages = []
  for (const sprite of sprites.toSorted((a, b) => b.height - a.height)) {
    let page = pages.at(-1)
    let row = page?.rows.find((row) => row.height >= sprite.height + 4 && row.next + sprite.width + 4 <= width)
    if (!page || (!row && page.bottom + sprite.height + 4 > height)) {
      page = { rows: [], bottom: 0, items: [] }
      pages.push(page)
    }
    if (!row) {
      row = { next: 0, y: page.bottom, height: sprite.height + 4 }
      page.rows.push(row)
      page.bottom += row.height
    }
    const i = sprites.indexOf(sprite)
    atlas[i] = [pages.length - 1, row.next + 2, row.y + 2, sprite.width, sprite.height, sprite.x - cx, sprite.y - cy]
    page.items.push({ sprite, left: row.next + 2, top: row.y + 2 })
    row.next += sprite.width + 4
  }
  const outline = actor === "hero" ? undefined : sprites.map((s) => s.outline)
  fs.writeFileSync(dest + actor + ".json", JSON.stringify({ names, atlas, frames, outline }))
  console.log(actor, atlas.length, pages.length)
  for (const [p, page] of pages.entries()) {
    const layers = await Promise.all(
      page.items.map(async ({ sprite, left, top }) => ({
        left,
        top,
        input: await sharp(sprite.file)
          .extract({ left: sprite.x, top: sprite.y, width: sprite.width, height: sprite.height })
          .png({ compressionLevel: 1 })
          .toBuffer(),
      })),
    )
    await sharp({ create: { width, height: page.bottom, channels: 4, background: "#00000000" } })
      .composite(layers)
      .webp({ quality: actor === "hero" ? 86 : 84, alphaQuality: 85, effort: 4, smartSubsample: true })
      .toFile(dest + actor + p + ".webp")
  }
}
async function scene() {
  await sharp(source + "lightning.png")
    .webp({ quality: 94, effort: 5 })
    .toFile(dest + "lightning.webp")
  await sharp(source + "bell.png")
    .resize(212)
    .webp({ quality: 94, alphaQuality: 94, effort: 5 })
    .toFile(dest + "bell.webp")
  await sharp(source + "foil.png")
    .webp({ quality: 94, effort: 5 })
    .toFile(dest + "foil.webp")
  await sharp(source + "edge.png")
    .extract({ left: 340, top: 282, width: 1810, height: 162 })
    .resize({ width: 724 })
    .webp({ lossless: true })
    .toFile(dest + "edge.webp")
  await sharp(source + "icons.png")
    .resize(960, 768, { fit: "fill" })
    .webp({ quality: 92 })
    .toFile(dest + "icons.webp")
}
if (process.argv[2] === "scene") scene()
else main()

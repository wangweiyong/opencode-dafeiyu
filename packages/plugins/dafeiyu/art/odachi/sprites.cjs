const sharp = require("sharp")

// The tips of swords and horns can extend into an adjacent grid cell.
// Label connected silhouettes and preserve their antialiased edges.
async function sprites(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const nodes = width * height
  const ids = new Int32Array(nodes)
  const stack = new Int32Array(nodes)
  const list = []
  let id = 0
  for (let pixel = 0; pixel < nodes; pixel++) {
    if (ids[pixel] || data[4 * pixel + 3] < 128) continue
    let lo = width,
      hi = 0,
      top = height,
      end = 0
    let start = 0,
      count = 1
    ids[pixel] = ++id
    stack[0] = pixel
    while (start < count) {
      const p = stack[start++]
      const x = p % width,
        y = (p / width) | 0
      lo = Math.min(x, lo)
      hi = Math.max(x, hi)
      top = Math.min(y, top)
      end = Math.max(y, end)
      for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) {
        for (let i = Math.max(0, x - 1); i <= Math.min(width - 1, x + 1); i++) {
          const k = j * width + i
          if (ids[k] || data[4 * k + 3] < 65) continue
          ids[k] = id
          stack[count++] = k
        }
      }
    }
    if (count < 700) continue
    list.push({ id, lo, top, hi, end, count, cx: (lo + hi) / 2, cy: (top + end) / 2 })
  }
  list.sort((a, b) => Math.floor((a.cy * 2) / height) - Math.floor((b.cy * 2) / height) || a.cx - b.cx)
  return list.map((box) => ({
    ...box,
    get() {
      const w = box.hi - box.lo + 9
      const h = box.end - box.top + 9
      const dst = Buffer.alloc(w * h * 4)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const k = (box.top + y - 4) * width + box.lo + x - 4
          const a = data[4 * k + 3]
          if (!a) continue
          if (ids[k] !== box.id && (a > 64 || ![k - width, k + width, k - 1, k + 1].some((p) => ids[p] === box.id)))
            continue
          dst.writeUInt32LE(data.readUInt32LE(k * 4), (y * w + x) * 4)
        }
      return sharp(dst, { raw: { width: w, height: h, channels: 4 } })
    },
  }))
}
module.exports = { sprites }
if (require.main === module)
  (async () => {
    for (const n of process.argv.slice(2)) {
      const data = await sprites(n)
      console.log(n, data.map((c) => [c.lo, c.top, c.hi, c.end].join(",")).join(" | "))
    }
  })()

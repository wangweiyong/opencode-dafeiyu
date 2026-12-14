import { encode } from "fast-png"
import { GifReader } from "omggif"

// Keep long animations from producing hundreds of image parts or full-size PNGs.
const MAX_FRAMES = 32
const MAX_PIXELS = 24_000_000

export function animatedGif(bytes: Uint8Array | undefined) {
  if (!bytes) return
  try {
    const gif = new GifReader(bytes)
    if (gif.numFrames() > 1) return gif
  } catch {
    // An unrecognized GIF follows the existing media validation path.
    return
  }
}

export function gifFrames(gif: GifReader, name?: string) {
  try {
    const count = gif.numFrames()
    const pixels = gif.width * gif.height
    if (!pixels || pixels > MAX_PIXELS / 2) return "the GIF canvas is too large to split"
    const limit = Math.min(count, MAX_FRAMES, Math.floor(MAX_PIXELS / pixels))
    const frames: { data: string; name: string; index: number; time: number }[] = []
    const canvas = new Uint8Array(pixels * 4)
    let time = 0
    for (let i = 0; i < count; i++) {
      const frame = gif.frameInfo(i)
      if (frame.x + frame.width > gif.width || frame.y + frame.height > gif.height)
        return "a GIF frame exceeds the canvas"
      // GIF frames can be transparent patches. Even skipped frames affect the next canvas.
      const previous = frame.disposal === 3 ? canvas.slice() : undefined
      gif.decodeAndBlitFrameRGBA(i, canvas)
      if (i === Math.round((frames.length * (count - 1)) / (limit - 1))) {
        const png = encode({ width: gif.width, height: gif.height, data: canvas, channels: 4 })
        frames.push({
          data: Buffer.from(png).toString("base64"),
          name: `${name?.replace(/\.[^.]*$/, "") || "animation"}-frame-${i + 1}.png`,
          index: i + 1,
          time,
        })
      }
      time += frame.delay * 10
      if (previous) canvas.set(previous)
      if (frame.disposal === 2) {
        for (let row = frame.y; row < frame.y + frame.height; row++) {
          const offset = (row * gif.width + frame.x) * 4
          canvas.fill(0, offset, offset + frame.width * 4)
        }
      }
    }
    const order = frames.map((frame) => `#${frame.index} at ${frame.time} ms`).join(", ")
    return { frames, text: `Animated GIF (${frames.length} of ${count} frames, ${time} ms), in order: ${order}.` }
  } catch {
    return "the GIF could not be decoded"
  }
}

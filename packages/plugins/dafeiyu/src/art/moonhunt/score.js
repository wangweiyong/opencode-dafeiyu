export const clamp = (x) => Math.max(0, Math.min(1, x))
export function ease(x) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

// The journal stores battle seconds. Only the presentation clock includes slow motion and hit stops.
export function scoreHunt(hunt) {
  const fps = hunt.frameRate ?? 12
  const hits = hunt.events
    .filter((e) => e.hit)
    .map((e) => {
      const index = Math.min(hunt.frames.length - 1, Math.ceil(e.time * fps - 1e-6))
      const at = Math.min(hunt.duration, index / fps)
      const broken = hunt.events.some((event) => event.part && event.time === e.time)
      const lethal = hunt.frames[index].boss.hp === 0
      const kind =
        e.hit === "hurt" ? "hurt" : lethal ? "finish" : broken ? "break" : e.hit === "counter" ? "counter" : "strike"
      return {
        ...e,
        at,
        kind,
        broken,
        ranged: e.hit === "cannon" || e.hit === "spray",
        hold: { strike: 0.055, hurt: 0.21, counter: 0.21, break: 0.32, finish: 0.44 }[kind],
      }
    })
  const timeline = []
  let length = 1.5
  let cursor = 0
  function segment(end, rate) {
    if (end <= cursor) return
    timeline.push({ start: length, from: cursor, rate })
    length += (end - cursor) / rate
    cursor = end
  }
  for (const [i, hit] of hits.entries()) {
    const major = hit.kind !== "strike"
    segment(hit.at - (major ? 0.34 : 0.1), 1)
    segment(hit.at, major ? 0.52 : 1)
    hit.start = length
    timeline.push({ start: length, from: cursor, rate: 0 })
    length += hit.hold
    // A second impact can arrive before recovery, including on the last partial frame.
    const next = hits[i + 1]?.at ?? hunt.duration
    segment(Math.min(hit.at + (major ? 0.28 : 0.16), (hit.at + next) / 2), major ? 0.48 : 0.85)
  }
  segment(hunt.duration, 1)
  const ending = length + (hunt.result === "lost" ? 0.85 : 0)
  function battleTime(time) {
    const s = timeline.findLast((s) => s.start <= time)
    return s ? Math.min(hunt.duration, s.from + (time - s.start) * s.rate) : 0
  }
  function cueTime(time) {
    if (time <= 0) return 0
    const hit = hits.find((h) => h.time === time || h.at === time)
    if (hit) return hit.start
    const s = timeline.findLast((s) => s.from <= time)
    return s ? s.start + (s.rate ? (time - s.from) / s.rate : 0) : 0
  }
  return { hunt, hits, ending, duration: ending + 2.9, battleTime, cueTime, fps }
}

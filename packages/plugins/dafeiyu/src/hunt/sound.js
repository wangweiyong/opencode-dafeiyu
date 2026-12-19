import { bell, chime, drone, drum, growl, hz, noise, steel, string, wind } from "./instruments.js"
import { rng } from "./hunt.js"
import { clamp } from "./monster.js"

function score(mix, from, until, storm) {
  const beat = 60 / (storm ? 142 : 108)
  const chord = storm ? [38, 36, 34, 33, 38, 41, 36, 33] : [38, 38, 36, 33, 34, 36, 38, 33]
  const melody = [
    [62, 69, 72, 74, 69],
    [67, 69, 65, 62],
    [60, 67, 69, 72, 67],
    [57, 64, 67, 69],
    [58, 65, 69, 72, 74],
    [60, 67, 72, 76],
    [62, 65, 67, 69, 72],
    [57, 64, 67, 69, 64],
  ]
  const flute = [74, 72, 69, 67, 65, 67, 69, 62]
  const random = rng(838)
  for (let n = 0; from + n * 4 * beat < until; n++) {
    const at = from + beat * 4 * n
    const i = n % 8,
      root = chord[i]
    const hit = (offset, sound, level, pan = 0, rate = 1) => {
      const time = at + beat * offset
      if (time >= until) return
      const d = until - time
      mix(time, sound, level, pan, rate, d + 0.18)
    }
    hit(0, drone(root), 0.088, -0.27)
    hit(0.1, drone(root + 7), 0.052, 0.38)
    hit(0, string(root + 12), 0.17, -0.12)
    if (!storm && n % 4 !== 0) hit(0.09, wind(flute[i]), 0.075, 0.15)
    if (storm) {
      hit(0, drone(root + 12), 0.068, 0.07)
      hit(2, drum(63), 0.135, 0)
      hit(3.25, drum(131), 0.081, 0.38)
      hit(3.5, drum(103), 0.117, -0.34)
      if (n % 2) hit(3.75, drum(103), 0.08, -0.31)
      for (const off of [0.5, 1, 1.5, 2.5, 3.5]) {
        hit(off, string(root + 12 + (off === 1.5 ? 7 : 0), true), 0.114, -0.32)
      }
    }
    hit(0, drum(55), storm ? 0.26 : 0.19, 0.02)
    hit(1.5, drum(98), storm ? 0.139 : 0.096, -0.31)
    hit(2.75, drum(127), 0.09, 0.44)
    if (n % 4 === 3) {
      hit(3, drum(69), 0.14, 0.18)
      hit(3.5, bell(588), 0.059, -0.12)
    }
    const notes = melody[storm ? (i + 4) % 8 : i]
    const pattern = storm ? [0, 0.5, 1.25, 2, 2.5, 3.25, 3.5] : [0, 0.75, 1.5, 2.5, 3.5]
    pattern.forEach((pos, k) => {
      if (!storm && i % 2 && k === 2) return
      const pitch = notes[k % notes.length]
      hit(
        pos + random() * 0.016,
        string(pitch, k % 3 === 1),
        (0.135 + random() * 0.06) * (k === 0 ? 1 : 0.85),
        k % 2 ? 0.39 : -0.46,
      )
    })
  }
}
function foley(mix, cues, shots, seed) {
  const random = rng(seed)
  for (const cue of cues) {
    const { type, key } = cue
    const shot = shots[cue.at]
    const t = cue.at / 60
    const from =
      type === "boss" || ["hoof", "scrape", "wall", "slam", "phase", "fizzle", "break", "turn", "tell"].includes(type)
        ? shot.beast
        : shot.hunter
    const pan = clamp((from.x - shot.cx) / 1024, -0.7, 0.7)
    const hit = (delay, wave, volume, pitch = 1, move = 0) => mix(t + delay, wave, volume, pan + move, pitch)
    const swing = type === "swing"
    if (type === "action" && key === "A4") {
      hit(0.08, noise(2.06, 256, 2030, 1.65, 13), 0.15)
      hit(0.23, bell(293, 2), 0.11)
      hit(1.27, bell(880), 0.09)
    }
    if (type === "boss") {
      if (key === "twin" || key === "lift") {
        hit(0.05, bell(key === "twin" ? 586 : 489), 0.26)
        if (key === "twin") hit(0.28, bell(734), 0.15)
      }
      if (key === "kick") hit(0.16, noise(0.41, 333, 3821, 0.17, 23), 0.17)
      if (key === "roar" || key === "drill") {
        hit(0.02, growl(), key === "roar" ? 0.33 : 0.19, key === "roar" ? 0.94 : 1.42)
        hit(0.04, noise(0.93, 34, 1340, 0.5, 8), 0.19)
      }
      if (key === "arc") {
        hit(0.03, bell(439), 0.22)
        hit(0.04, noise(1.36, 1374, 5106, 0.46, 3), 0.115)
      }
      if (key === "topple" || key === "dead") {
        hit(0.03, growl(), 0.25, key === "dead" ? 0.81 : 1.1)
        hit(0.39, drum(42), 0.54)
        hit(0.39, noise(1.04, 23, 482, 0.014, 6), 0.32)
        hit(0.43, noise(0.82, 822, 4372, 0.028, 7), 0.17)
      }
    }
    if (type === "turn") hit(0.013, bell(733), 0.32, 1.016)
    if (type === "tell") {
      hit(0, chime(82), 0.146, 1.14)
      hit(0, noise(0.22, 720, 5700, 0.014, 21), 0.16)
    }
    if (type === "cheer") {
      hit(0, chime(86), 0.12)
      hit(0.13, bell(1760), 0.075)
    }
    if (type === "hoof" || type === "foot" || type === "scrape") {
      const heavy = type === "hoof"
      const f = 0.89 + random() * 0.2
      if (type !== "scrape") hit(0, drum(heavy ? 71 : 143), heavy ? 0.293 : 0.086, f)
      hit(0.008, noise(0.24, 390, 3781, 0.012, 27), heavy ? 0.15 : 0.071, f)
      if (heavy) hit(0.074, noise(0.21, 293, 2253, 0.004, 23), 0.14, 1.21 - f * 0.16)
      if (type === "scrape") hit(0.016, noise(0.33, 177, 1485, 0.061, 15), 0.12)
    }
    if (type === "slam") {
      const electric = cue.shape === "head" || cue.shape === "hip"
      const rush = cue.shape === "rush"
      hit(-0.092, noise(0.51, 94, 1666, 0.105, 8), rush ? 0.295 : 0.21, rush ? 0.78 : 1)
      hit(0, drum(rush ? 64 : 53), 0.34)
      if (rush) hit(-0.07, growl(), 0.127, 2.1)
      if (rush && shot.b.phase === 2) {
        hit(0, noise(0.65, 780, 4660, 0.012, 61), 0.135)
        for (let n = 0; n < 6; n++)
          hit(0.09 * n, noise(0.115, 1620, 7600, 0.002, 41 + n), 0.13 - n * 0.015, 1 + 0.13 * n, cue.dir * n * 0.1)
      }
      if (electric || key === "drill") {
        hit(0, noise(0.45, 950, 7658, 0.004, 12), 0.26)
        for (let n = 1; n < 8; n++) hit(0.038 * n, noise(0.08, 1284, 7120, 0.002, 68), 0.18, random() + 0.4)
        hit(0.018, noise(1.56, 15, 154, 0.03, 3.2), 0.275)
      }
    }
    if (type === "block" || type === "brace") {
      const block = type === "block"
      hit(0, bell(block ? 858 : 495), block ? 0.43 : 0.18)
      hit(0.007, bell(1326), block ? 0.21 : 0.09)
      hit(0, noise(0.32, 533, 7643, 0.003, 35), block ? 0.32 : 0.09)
      if (block) hit(0.004, drum(81), 0.35)
    }
    if (type === "wound" || type === "wall") {
      hit(0, drum(50), 0.55)
      hit(0.002, noise(0.51, 28, 2784, 0.009, 16), 0.48)
      hit(0.052, bell(236), 0.144)
    }
    if (swing || type === "dodge" || (type === "action" && ["D1", "D2", "D3"].includes(key))) {
      const heavy = key === "A3" || key === "A4" || key === "A6"
      const speed = heavy ? 0.8 : 0.99 + random() * 0.16
      const up = key === "A3" || key === "E4" || (key === "A1" && shot.p.age < 18)
      hit(0, noise(0.36, 169, 1613, 0.072, 16), swing ? 0.193 : 0.146, speed)
      hit(0.031, noise(0.24, 1423, 5524, 0.04, 23), swing ? 0.115 : 0.084, speed, 0.16 * from.flip)
      if (swing) hit(0, steel(up), heavy ? 0.37 : 0.296, speed, 0.15 * from.flip)
      if (type === "dodge") hit(0.01, bell(880), 0.069, 1.33)
    }
    if (type === "cut") {
      const heavy = cue.amount >= 25
      const pitch = (0.935 + random() * 0.138) * (cue.index === 1 ? 0.84 : 1.04)
      hit(0, noise(0.24, 445, 7877, 0.002, 26), heavy ? 0.33 : 0.237, pitch)
      hit(0.012, noise(0.34, 37, 1332, 0.006, 23), heavy ? 0.41 : 0.198, pitch)
      hit(0.01, drum(heavy ? 48 : 85), heavy ? 0.45 : 0.199, pitch)
      hit(0.008, chime(heavy ? 66 : cue.index ? 74 : 78), heavy ? 0.195 : 0.169, pitch)
      if (cue.partDamage > 0) hit(0.026, bell(heavy ? 482 : 687), heavy ? 0.185 : 0.121, pitch)
      if (heavy) hit(0.054, noise(0.66, 37, 237, 0.018, 6), 0.14, pitch)
      if (key === "A4" || shot.b.hp === 0) hit(0.019, drum(38), 0.48, pitch)
      if (key === "A2") hit(0.02, steel(true), 0.106, 1.42)
    }
    if (type === "break" || type === "fizzle") {
      hit(0.018, bell(1178), 0.19)
      for (let n = 0; n < 7; n++) hit(0.046 * n, noise(0.29, 567, 6477, 0.005, 25), 0.19, random() + 0.52)
      if (type === "break") {
        hit(0.021, drum(61), 0.34)
        hit(0.46, bell(729), 0.28, 0.93)
        hit(0.635, bell(734), 0.165)
        hit(0.72, bell(742), 0.08)
      }
    }
    if (type === "proc") hit(0.02, string(86), 0.084)
    if (type === "phase") {
      hit(-0.14, noise(2.3, 18, 376, 0.163, 2.4), 0.49)
      hit(-0.01, noise(1.12, 397, 7191, 0.008, 6), 0.34)
      hit(0, drum(41), 0.56)
      hit(0.1, bell(291, 2), 0.41)
      hit(0.14, bell(579, 2), 0.216)
      hit(0.42, growl(), 0.24, 0.85)
    }
    if (type === "victory" || type === "defeat" || type === "timeout") {
      const notes = type === "victory" ? [50, 57, 62, 69, 74] : [62, 60, 57, 53, 50]
      notes.forEach((m, i) => hit(0.44 + i * 0.186, string(m), 0.31, 1, -0.37 + 0.17 * i))
      hit(0.39, bell(type === "victory" ? 294 : 147, 2), 0.26)
      hit(0.4, drone(notes[0]), 0.17)
    }
  }
}

export function synthesize(run, session) {
  const total = Math.ceil((run.shots.length * hz) / 60)
  const left = new Float32Array(total)
  const right = new Float32Array(total)
  const wet = new Float32Array(total)
  function mix(time, data, volume, position = 0, rate = 1, max = Infinity) {
    const pan = clamp(position, -1, 1)
    const l = volume * Math.sqrt(0.5 - pan * 0.5)
    const r = volume * Math.sqrt(0.5 + pan * 0.5)
    const offset = Math.round(time * hz)
    const limit = Math.min(total - offset, Math.floor(data.length / rate), Math.floor(max * hz))
    for (let i = Math.max(0, -offset); i < limit; i++) {
      const v = data[Math.floor(i * rate)] * Math.min(1, (limit - i) / 2300)
      left[offset + i] += v * l
      right[offset + i] += v * r
    }
  }
  const end = session.end / 60
  const storm = (run.cues.find((e) => e.type === "phase")?.at ?? session.end) / 60
  score(mix, 0, storm, false)
  if (storm < end) score(mix, storm + 0.29, end, true)
  foley(mix, run.cues, run.shots, session.seed)
  const random = rng(176 + session.seed)
  let fogL = 0,
    fogR = 0,
    bass = 0
  // Low night breeze, cross-channel early reflections and soft limiting.
  for (let i = 0; i < total; i++) {
    const vol = Math.min(1, i / (hz * 0.03), (total - i) / (hz * 0.43))
    const level = i < storm * hz ? 0.012 : 0.019
    const dryL = random() - 0.5
    const dryR = random() - 0.5
    fogL += 0.21 * (dryL - fogL)
    fogR += 0.21 * (dryR - fogR)
    bass += 0.009 * (dryR - bass)
    const l = left[i] + (fogL + 0.26 * dryL + 2.1 * bass) * level
    const r = right[i] + (fogR + 0.27 * dryR + 1.88 * bass) * level
    wet[i] = 0.5 * (l + r) + 0.32 * (wet[i - 4837] || 0) - 0.29 * (wet[i - 7667] || 0) + 0.19 * (wet[i - 2941] || 0)
    const a = l + 0.13 * (wet[i - 1487] || 0) + 0.09 * (wet[i - 6343] || 0) + 0.105 * (wet[i - 12347] || 0)
    const b = r + 0.12 * (wet[i - 1973] || 0) + 0.109 * (wet[i - 5471] || 0) + 0.094 * (wet[i - 15053] || 0)
    left[i] = vol * 0.938 * Math.tanh(a * 1.54)
    right[i] = vol * 0.938 * Math.tanh(b * 1.54)
  }
  return [left, right]
}

export function music() {
  let context, tracks, buffer, source
  function stop() {
    if (!source) return
    source.stop()
    source.disconnect()
    source = undefined
  }
  return {
    prepare(run, session) {
      stop()
      if (!window.AudioContext) return
      tracks = synthesize(run, session)
      buffer = undefined
    },
    play(at, rate) {
      stop()
      if (!tracks) return
      context ??= new AudioContext({ latencyHint: "interactive" })
      if (!buffer) {
        buffer = context.createBuffer(2, tracks[0].length, hz)
        tracks.forEach((track, i) => buffer.copyToChannel(track, i))
      }
      if (context.state === "suspended") void context.resume()
      source = context.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      source.connect(context.destination)
      source.start(0, at)
    },
    stop,
    close() {
      stop()
      void context?.close()
    },
  }
}

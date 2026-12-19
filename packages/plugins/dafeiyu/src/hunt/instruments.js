import { rng } from "./hunt.js"

export const hz = 44100
const tau = Math.PI * 2
const note = (midi) => 440 * 2 ** ((midi - 69) / 12)
const cache = new Map()

// Synthesize a small reusable instrument library, then place individual notes
// and Foley in the same 60 Hz timeline as the renderer.
function sample(key, duration, wave) {
  if (cache.has(key)) return cache.get(key)
  const data = new Float32Array(Math.ceil(hz * duration))
  for (let i = 0; i < data.length; i++) {
    const t = i / hz
    data[i] = wave(t, i) * Math.min(1, t * 2300, (duration - t) * 40)
  }
  cache.set(key, data)
  return data
}

export function string(midi, muted = false) {
  const key = "koto" + midi + muted
  if (cache.has(key)) return cache.get(key)
  const random = rng(5382 + midi)
  const f = note(midi)
  const delay = hz / f
  const size = Math.round(delay)
  const length = muted ? 0.62 : 2.46
  const ring = Float32Array.from({ length: size }, () => random() * 2 - 1)
  const touch = Math.floor(size * 0.19)
  const tension = delay - size
  let previous = 0
  // Offset pick and damp the highest modes, with a short downward pitch bend.
  return sample(key, length, (t, i) => {
    const index = i % size
    const v = ring[index] - 0.52 * ring[(index + touch) % size]
    const next = ring[(index + 1) % size]
    const k = ring[index] * 0.7 + previous * 0.15 + next * 0.15
    previous = ring[index]
    ring[index] =
      (k * (1 - Math.abs(tension)) + (tension < 0 ? next : ring[(index + size - 1) % size]) * Math.abs(tension)) * 0.996
    const phase = tau * f * t + 0.85 * (1 - Math.exp(-48 * t)) + 0.08 * Math.sin(32 * t)
    return (
      (0.57 * v +
        0.38 * Math.sin(phase) +
        0.19 * Math.sin(phase * 2.003) * Math.exp(-4 * t) +
        0.14 * Math.sin(phase * 3.009) * Math.exp(-5 * t)) *
      Math.exp(-(muted ? 9 : 2.49) * t)
    )
  })
}

export function bell(f, metal = 1) {
  const key = "bell" + f + "-" + metal
  const partials = [1, 1.006, 2.512, 3.163, 4.205, 5.41]
  const weights = [0.5, 0.18, 0.32, 0.19, 0.14, 0.09]
  return sample(key, metal === 2 ? 3.7 : 1.52, (t) => {
    let sum = 0
    for (let j = 0; j < partials.length; j++) {
      sum += weights[j] * Math.sin(tau * f * t * partials[j]) * Math.exp(-t * (j + 1.9) * (metal === 2 ? 0.65 : 1.68))
    }
    return sum
  })
}

export function wind(midi) {
  const f = note(midi)
  const random = rng(midi + 234)
  let hiss = 0,
    last = 0
  return sample("flute" + midi, 2, (t, i) => {
    hiss = hiss * 0.74 + 0.26 * (random() - 0.5)
    const breath = hiss - last
    last = last * 0.93 + hiss * 0.07
    const vibrato = 0.19 * Math.sin(t * 30.3) * Math.min(1, t * 2.5)
    const phase = t * tau * f + 1.35 * Math.exp(-t * 30) + vibrato + hiss * 0.12
    const reed = Math.sin(phase) + 0.26 * Math.sin(phase * 2) + 0.08 * Math.sin(phase * 3)
    return (
      (0.47 * reed + 0.37 * breath) *
      Math.min(1, t * 6) *
      Math.min(1, (2 - t) * 1.24) *
      (0.85 + 0.15 * Math.sin(i * 0.00059))
    )
  })
}

export function drone(midi) {
  const f = note(midi)
  return sample("bow" + midi, 3.6, (t) => {
    const phase = t * tau * f + 0.061 * Math.sin(t * 24)
    const overtone =
      Math.sin(phase * 0.997) +
      0.56 * Math.sin(phase * 2.004) +
      0.28 * Math.sin(phase * 3.01) +
      0.14 * Math.sin(phase * 4.009)
    return (0.3 * overtone + 0.28 * Math.sin(phase * 1.004)) * Math.min(1, t * 2.4, (3.6 - t) * 1.24)
  })
}

export function drum(f) {
  const random = rng(634 + f)
  let noise = 0
  return sample("taiko" + f, 1.21, (t) => {
    const phase = tau * f * t + 10.4 * (1 - Math.exp(-t * 55))
    noise = noise * 0.73 + (random() - 0.5) * 0.49
    const body =
      0.69 * Math.sin(phase) +
      0.32 * Math.sin(phase * 1.58) * Math.exp(-t * 8) +
      0.24 * Math.sin(phase * 2.11) * Math.exp(-t * 11)
    return body * Math.exp(-t * 6.2) + noise * (1.34 * Math.exp(-54 * t) + 0.29 * Math.exp(-t * 20))
  })
}

// Two one-pole filters give each transient its own range of frequencies.
export function noise(seconds, low, high, peak, decay) {
  const random = rng(2278 + high)
  const a = 1 - Math.exp((-tau * low) / hz),
    b = 1 - Math.exp((-tau * high) / hz)
  let bottom = 0,
    top = 0
  return sample("air" + [seconds, low, high, peak, decay], seconds, (t) => {
    const white = random() * 2 - 1
    bottom += a * (white - bottom)
    top += b * (white - top)
    const rise = Math.min(1, t / peak)
    return ((top - bottom) * rise * rise * Math.exp(-Math.max(0, t - peak) * decay)) / Math.sqrt(b - a)
  })
}

export function growl() {
  const random = rng(638)
  let chest = 0
  return sample("growl", 1.62, (t) => {
    chest = chest * 0.94 + (random() - 0.5) * 0.06
    const phase = tau * (64 * t - 9 * t * t - 1.27 * Math.sin(t * 4.9)) + 0.32 * Math.sin(83 * t) + chest * 1.4
    const rasp =
      0.53 * Math.sin(phase + 0.51 * Math.sin(phase * 0.47)) +
      0.31 * Math.sin(phase * 2) +
      0.25 * Math.sin(phase * 3.014) +
      0.14 * Math.sin(phase * 5.06)
    return (rasp + chest * 1.47) * Math.min(1, t * 6.4) * Math.exp(-Math.max(0, t - 0.29) * 2.4)
  })
}

// The brightest resonance moves with the blade. Different directions of a
// two-hit cut use opposite sweeps rather than two identical noise bursts.
export function steel(rising) {
  const random = rng(rising ? 1823 : 9412)
  let mid = 0,
    low = 0,
    phase = 0
  return sample("steel" + rising, 0.43, (t) => {
    const p = Math.min(1, t / 0.21)
    const u = rising ? p : 1 - p
    const f = 490 + 2020 * (u * u)
    const q = 2 * Math.sin((Math.PI * f) / hz)
    low += q * mid
    const high = random() - 0.5 - low - 0.44 * mid
    mid += q * high
    phase += (tau * (f * 0.71 + 476)) / hz
    const a = Math.min(1, t / 0.077) * Math.exp(-Math.max(0, t - 0.077) * 14.6)
    return a * (mid + 0.24 * high + 0.064 * Math.sin(phase) + 0.04 * Math.sin(phase * 1.72))
  })
}

export function chime(midi) {
  const f = note(midi)
  return sample("iron" + midi, 0.86, (t) => {
    const w = f * tau
    const p = w * t + 0.59 * Math.sin(t * 166)
    const scrape = Math.sin(p * 2.704) + 0.62 * Math.sin(p * 4.253) + 0.48 * Math.sin(p * 6.411)
    return scrape * 0.34 * Math.exp(-t * 14) + 0.38 * Math.sin(p) * Math.exp(-t * 5.7)
  })
}

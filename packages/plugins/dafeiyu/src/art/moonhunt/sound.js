const rate = 44100

function soundtrack({ hits, hunt, duration, ending, cueTime }) {
  const data = new Float32Array(Math.ceil(duration * rate))
  let seed = 711
  // Swept oscillators, filtered rain and short resonant metal tails.
  function note(at, length, frequency, bend, gain, noise = 0, attack = 0.008) {
    let phase = 0,
      low = 0
    const offset = Math.round(at * rate)
    for (let i = 0; i < length * rate && offset + i < data.length; i++) {
      const t = i / rate,
        u = t / length
      const env = Math.min(1, t / attack) * Math.exp(-u * 4) * (1 - u * u)
      const random = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
      const pitch = frequency + bend * Math.exp(-8 * u)
      low += (random - low) * Math.min(0.96, (pitch * 6) / rate)
      phase += (Math.PI * 2 * pitch) / rate
      data[offset + i] += env * gain * ((1 - noise) * Math.sin(phase) + low * noise * 2)
    }
  }
  for (let t = 0; t < duration; t += 0.45) note(t, 2, 5600, 1000, 0.014, 1, 0.21)
  const scale = [146.83, 220, 293.66, 329.63, 440, 523.25, 587.33]
  for (let i = 0; i * 1.4 < ending; i++) {
    const t = i * 1.4
    const key = scale[[0, 1, 3, 2, 4, 3, 2, 1, 0, 2, 4, 5, 4, 3, 2, 1][i % 16]]
    note(t, 3, key / 2, 0, 0.054, 0, 0.29)
    note(t, 2, key, 1, 0.056, 0, 0.06)
    if (i % 2 === 0) note(t, 2.8, 48, 41, 0.085, 0.12)
  }
  for (const e of hunt.events) {
    const t = cueTime(e.time)
    if (e.action === "slip") note(t - 0.16, 0.56, 570, 4200, 0.11, 1, 0.17)
    if (e.action === "counter" || e.action === "thrust") note(t, 0.38, 1280, 5100, 0.085, 1, 0.09)
    if (e.phase === "wall") note(t, 1.4, 49, 220, 0.29, 0.36)
  }
  for (const [i, frame] of hunt.frames.entries()) {
    if (frame.boss.stage === hunt.frames[i - 1]?.boss.stage) continue
    const t = cueTime(frame.time)
    if (frame.boss.stage === "active") {
      note(t - 0.09, 0.53, 240, 1790, 0.21, 0.87, 0.1)
      note(t, 0.58, 45, 88, 0.13, 0.25)
    }
    if (frame.boss.stage === "roar") {
      note(t, 1.7, 73, 60, 0.21, 0.52, 0.15)
      note(t + 0.07, 1.4, 146, 117, 0.13, 0.59, 0.22)
      note(t + 0.26, 1.7, 39, 58, 0.22, 0.34)
    }
  }
  for (const h of hits) {
    const t = h.start,
      heavy = h.kind !== "strike",
      hurt = h.kind === "hurt"
    note(t - 0.22, 0.39, 1100, 7600, 0.2, 1, 0.17)
    note(t, heavy ? 1.35 : 0.62, heavy ? 49 : 79, 190, 0.38, 0.13, 0.002)
    note(t, 0.27, 420, 7400, 0.25, 1, 0.001)
    note(t, 0.46, hurt ? 93 : 247, 480, 0.16, 0.4)
    if (!hurt) for (const freq of [1175, 1760, 2703]) note(t, heavy ? 1.8 : 0.63, freq, 23, 0.058, 0, 0.002)
    if (h.broken) for (let i = 0; i < 11; i++) note(t + 0.035 * i, 0.36, 2200 + 173 * (i % 5), 300, 0.04, 0.34)
  }
  const chord = hunt.result === "won" ? [293.66, 440, 587.33, 880] : [293.66, 220, 174.61, 146.83]
  for (const [i, f] of chord.entries()) note(ending + i * 0.16, 2.15, f, 0, 0.12)
  return data.map((x, i) => Math.tanh(x * 1.35) * 0.92 * Math.min(1, (data.length - i) / (rate * 0.3)))
}

export function createSound(score) {
  let audio, buffer, source
  function stop() {
    source?.stop()
    source = undefined
  }
  function play(position, speed = 1) {
    stop()
    if (!audio) {
      audio = new AudioContext()
      const samples = soundtrack(score)
      buffer = audio.createBuffer(1, samples.length, rate)
      buffer.copyToChannel(samples, 0)
    }
    audio.resume()
    source = audio.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = speed
    source.connect(audio.destination)
    source.start(0, position)
  }
  return { play, stop, close: () => audio?.close() }
}

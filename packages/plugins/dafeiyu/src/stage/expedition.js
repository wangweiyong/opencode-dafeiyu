// Indices run across four columns. Holds are repeated cels, independent of the replay clock.
export const desktopClips = {
  run: { duration: 0.64, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  goof: { duration: 1.9, frames: [8, 9, 9, 10, 10, 11, 11, 11, 10, 8] },
  airborne: { duration: 1.15, frames: [12, 13, 13, 14, 14, 14, 15, 15, 15, 15, 17] },
  ready: { duration: 1.6, frames: [16, 19] },
  dodge: { duration: 0.52, frames: [16, 17, 18, 18, 19] },
  guard: { duration: 0.8, frames: [16, 17, 17, 17, 19] },
  slash: { duration: 0.62, frames: [20, 21, 21, 22, 23, 23, 20] },
  leap: { duration: 1.05, frames: [17, 20, 21, 21, 21, 22, 23, 23, 20] },
  charge: { duration: 1.35, frames: [20, 20, 21, 21, 21, 21, 22, 23, 23, 20] },
  bubble: { duration: 0.95, frames: [24, 24, 25, 25, 26, 26, 27] },
  plush: { duration: 1.3, frames: [28, 29, 29, 29, 30, 30, 31, 31, 31] },
  cling: { duration: 2.25, frames: [32, 33, 34, 35, 36, 37, 38, 39, 34, 35, 36, 37, 38, 39, 33, 32] },
  "home-win": { duration: 1.7, home: true, frames: [28, 29, 30, 30, 31] },
  "home-dust": { duration: 1.7, home: true, frames: [24, 25, 26, 26, 27] },
}

export function expeditionPlayer(surface, signal, reduced, notify) {
  let state = { trip: "", phase: "home" }
  let since = 0
  let cue
  let paused = false
  let timer

  function render() {
    clearTimeout(timer)
    const now = performance.now()
    if (cue && now >= cue.end) {
      cue = undefined
      notify()
    }
    if (paused || document.hidden || signal.aborted || (!state.trip && !cue)) {
      surface.hunt(undefined)
      return
    }
    const still = reduced?.matches
    const elapsed = (now - since) / 1000
    const road = state.phase === "outbound" || state.phase === "returning"
    const detour = (elapsed % 21) - 3.5
    const silly = !still && road && detour >= 0 && detour < desktopClips.goof.duration
    const name = cue?.form ?? (silly ? "goof" : state.walking ? "run" : "ready")
    const clip = desktopClips[name]
    const t = still
      ? 0.5
      : cue
        ? Math.max(0, 1 - (cue.end - now) / (clip.duration * 1000))
        : silly
          ? detour / clip.duration
          : (elapsed / clip.duration) % 1
    const left = name !== "goof" && (cue?.left ?? state.left)
    const frame = clip.frames[Math.min(clip.frames.length - 1, Math.floor(t * clip.frames.length))]
    surface.hunt({
      name,
      sheet: clip.home ? "dafeiyu" : "desktop-motion",
      frame,
      left,
      move: still ? undefined : (c) => move(c, name, t, elapsed),
    })
    if (!still) timer = setTimeout(render, name === "ready" ? 80 : 1000 / 30)
    else if (cue) timer = setTimeout(render, Math.ceil(cue.end - now))
  }

  signal.addEventListener("abort", () => clearTimeout(timer), { once: true })
  document.addEventListener("visibilitychange", render, { signal })
  reduced?.addEventListener("change", render, { signal })

  return {
    get active() {
      return Boolean(state.trip || cue)
    },
    pause(value) {
      if (paused === value) return
      paused = value
      if (paused) cue = undefined
      render()
    },
    sync(next) {
      if (next.trip !== state.trip || next.phase !== state.phase) {
        since = performance.now()
        cue = undefined
      }
      state = next
      render()
    },
    play(event) {
      if (paused || event.trip !== state.trip || (state.trip && state.phase !== "battle")) return
      if (cue?.form === "cling" || (cue?.form === "airborne" && event.form !== "cling")) return
      cue = { ...event, end: performance.now() + desktopClips[event.form].duration * 1000 }
      render()
    },
  }
}

function move(c, name, t, elapsed) {
  const arc = 4 * t * (1 - t)
  if (name === "run") return c.translate(17 * Math.sin(elapsed * 1.35), -5 * Math.cos(t * 4 * Math.PI))
  if (name === "ready") return c.translate(0, -3 * Math.sin(2 * Math.PI * t))
  if (name === "dodge") return c.translate(14 * Math.sin(2 * Math.PI * t), -4 * arc)
  if (name === "cling") return c.translate(26 * t - 12, -8 * arc + 4 * Math.sin(t * 8 * Math.PI))
  if (name === "leap") return c.translate(9 * arc, -12 * arc)
  if (name !== "airborne") return
  // Launch, touch down in the seated cel, then bounce once before getting up.
  const flight = Math.min(1, t / 0.56)
  const lift = 4 * flight * (1 - flight)
  const bounce = Math.max(0, Math.min(1, (t - 0.56) / 0.22))
  c.translate(160 - 14 * lift, 160 - 30 * lift - 9 * Math.sin(bounce * Math.PI))
  c.rotate(-0.48 * lift)
  c.scale(1 - 0.2 * lift, 1 - 0.2 * lift)
  c.translate(-160, -160)
}

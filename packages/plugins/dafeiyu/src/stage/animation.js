export function napClock(now) {
  const delay = 45_000
  let deadline = now + delay
  return {
    reset(time) {
      if (deadline !== undefined) deadline = time + delay
    },
    expedition(active, time) {
      if (active === (deadline === undefined)) return false
      deadline = active ? undefined : time + delay
      return true
    },
    remaining(time) {
      if (deadline !== undefined) return Math.max(0, deadline - time)
    },
  }
}

// Each pair is a column in the atlas and the time that drawing stays on screen.
const clips = {
  idle: {
    row: 0,
    still: 0,
    frames: [
      [0, 2700],
      [1, 90],
      [2, 115],
      [1, 85],
      [3, 1510],
    ],
  },
  nap: {
    row: 1,
    still: 2,
    frames: [
      [0, 450],
      [1, 500],
      [2, 2500],
      [3, 2300],
      [2, 1800],
      [1, 380],
    ],
  },
  greet: {
    row: 2,
    still: 0,
    frames: [
      [0, 100],
      [1, 140],
      [2, 420],
      [3, 220],
    ],
    repeats: 1,
  },
  working: {
    row: 3,
    still: 0,
    frames: [
      [0, 920],
      [1, 440],
      [2, 820],
      [3, 640],
      [2, 270],
    ],
  },
  tool: {
    row: 4,
    still: 1,
    frames: [
      [0, 270],
      [1, 160],
      [2, 170],
      [1, 160],
      [2, 180],
      [3, 390],
    ],
  },
  approval: {
    row: 5,
    still: 1,
    frames: [
      [0, 790],
      [1, 380],
      [2, 900],
      [3, 730],
    ],
  },
  error: {
    row: 6,
    still: 2,
    frames: [
      [0, 140],
      [1, 270],
      [2, 1050],
      [3, 650],
      [2, 400],
    ],
    repeats: 1,
  },
  done: {
    row: 7,
    still: 2,
    frames: [
      [0, 150],
      [1, 145],
      [2, 480],
      [3, 320],
    ],
    repeats: 1,
  },
}

export function transitionPet(state, event) {
  if (event.type === "swap") {
    return state.type === "turning" ? { type: "playing", pose: state.pose, clip: state.next } : state
  }
  if (event.type === "status" && event.pose === state.pose) return state
  if (["greet", "sleep", "wake"].includes(event.type) && state.pose !== "idle") return state
  const destination = state.type === "turning" ? state.next : state.clip
  if (event.type === "wake" && destination !== "nap") return state
  if (event.type === "end" && (state.type !== "playing" || event.clip !== state.clip)) return state

  const pose = event.type === "status" ? event.pose : state.pose
  const clip =
    event.type === "greet"
      ? "greet"
      : event.type === "sleep"
        ? "nap"
        : event.type === "wake"
          ? "idle"
          : event.type === "end"
            ? state.clip === "greet"
              ? "idle"
              : undefined
            : pose
  if (!clip || destination === clip) return state
  if (event.still || clip === state.clip || pose === "approval" || pose === "error") {
    return { type: "playing", pose, clip }
  }
  return { type: "turning", pose, clip: state.clip, next: clip }
}

const outfits = { horn: 1, moss: 2, plume: 3 }
const blink = [
  [0, 2680],
  [1, 200],
  [2, 560],
  [3, 560],
]

export function animatePet(sprite, surface, signal, reduced) {
  let state = { type: "playing", pose: "idle", clip: "idle" }
  let frameTimer
  let outfit
  let movement
  let tapAnimation
  let peeking = false
  let napTimer
  const nap = napClock(performance.now())

  function scheduleNap() {
    clearTimeout(napTimer)
    if (peeking || document.hidden || state.pose !== "idle") return
    const remaining = nap.remaining(performance.now())
    if (remaining === undefined) return
    if (remaining <= 0) dispatch({ type: "sleep" })
    else napTimer = setTimeout(scheduleNap, Math.ceil(remaining))
  }

  function interact() {
    nap.reset(performance.now())
    dispatch({ type: "wake" })
    scheduleNap()
  }

  function play(index = 0) {
    clearTimeout(frameTimer)
    const name = state.clip
    const clip = clips[name]
    const dressed = name === "idle" && outfits[outfit]
    const frames = dressed ? blink : clip.frames
    const still = document.hidden || reduced?.matches
    surface.home({
      name,
      sheet: dressed ? "desktop-clothes" : "dafeiyu",
      frame: (dressed || clip.row) * 4 + (still ? clip.still : frames[index][0]),
    })
    if (document.hidden) return
    if (still) {
      if (name !== "greet") return
      const duration = frames.reduce((sum, frame) => sum + frame[1], 0)
      frameTimer = setTimeout(() => dispatch({ type: "end", clip: name }), duration)
      return
    }
    frameTimer = setTimeout(() => {
      if (index + 1 === frames.length && clip.repeats === 1) return dispatch({ type: "end", clip: name })
      play((index + 1) % frames.length)
    }, frames[index][1])
  }

  function dispatch(event) {
    const still = reduced?.matches || document.hidden
    const previous = state
    state = transitionPet(previous, { ...event, still })
    if (state === previous) return
    // A second status during anticipation replaces its destination without extending the wait.
    if (state.type === "turning" && previous.type === "turning") return
    movement?.cancel()
    if (state.type === "turning") {
      const dip = sprite.animate([{ transform: "none" }, { transform: "translateY(1px) scale(1.018, .976)" }], {
        duration: 85,
        easing: "ease-in",
        fill: "forwards",
      })
      movement = dip
      dip.onfinish = () => {
        if (movement === dip) dispatch({ type: "swap" })
      }
      return
    }
    if (state.clip !== previous.clip) play()
    if (!still) {
      movement = sprite.animate([{ transform: "translateY(1px) scale(1.018, .976)" }, { transform: "none" }], {
        duration: 155,
        easing: "ease-out",
      })
    }
  }

  function synchronize() {
    tapAnimation?.cancel()
    movement?.cancel()
    movement = undefined
    state = { type: "playing", pose: state.pose, clip: state.type === "turning" ? state.next : state.clip }
    play()
    scheduleNap()
  }
  reduced?.addEventListener("change", synchronize, { signal })
  document.addEventListener("visibilitychange", synchronize, { signal })
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(napTimer)
      clearTimeout(frameTimer)
      movement?.cancel()
      tapAnimation?.cancel()
      movement = tapAnimation = undefined
    },
    { once: true },
  )
  play()
  scheduleNap()
  return {
    interact,
    expedition(active, clothing) {
      if (outfit !== clothing) {
        outfit = clothing
        if (state.clip === "idle") play()
      }
      if (!nap.expedition(active, performance.now())) return
      dispatch({ type: "wake" })
      scheduleNap()
    },
    canReact(duration) {
      if (state.pose !== "idle" || state.clip === "nap" || state.next === "nap") return false
      return peeking || nap.remaining(performance.now()) > duration * 1000
    },
    perch(edge, tucked) {
      peeking = Boolean(edge) && !tucked
      interact()
    },
    show(pose) {
      if (pose === state.pose) return
      dispatch({ type: "status", pose })
      nap.reset(performance.now())
      scheduleNap()
    },
    tap() {
      if (document.hidden) return
      tapAnimation?.cancel()
      interact()
      dispatch({ type: "greet" })
      if (reduced?.matches) return
      // Compress around the feet at takeoff and in the air so the head stays inside the compact window.
      tapAnimation = sprite.animate(
        [
          { translate: "0 0", scale: "1", rotate: "0deg" },
          { translate: "0 1%", scale: "1.07 .90", rotate: "0deg", offset: 0.13, easing: "ease-out" },
          { translate: "0 -18%", scale: ".96 .89", rotate: "-4deg", offset: 0.41 },
          { translate: "0 -17.5%", scale: ".96 .89", rotate: "-3deg", offset: 0.52, easing: "ease-in" },
          { translate: "0 0", scale: "1.07 .90", rotate: "1deg", offset: 0.77, easing: "ease-out" },
          { translate: "0 -1%", scale: ".99 1.01", rotate: "0deg", offset: 0.91 },
          { translate: "0 0", scale: "1", rotate: "0deg" },
        ],
        { duration: 680 },
      )
    },
  }
}

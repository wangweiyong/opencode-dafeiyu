// Keep one backing surface alive across every pose. A decoded cel replaces the
// previous bitmap in one draw, including its transparent pixels.
export function createSprite(canvas, signal, reduced) {
  const c = canvas.getContext("2d")
  const sheets = new Map()
  let home = { sheet: "dafeiyu", frame: 0, name: "idle" }
  let hunt
  let edge
  let progress = 0
  let slide
  let wakeTimer
  const hour = new Date().getHours()
  let waking = hour >= 5 && hour < 12

  for (const name of ["dafeiyu", "dafeiyu-perch", "desktop-clothes", "desktop-motion"]) {
    const image = new Image()
    image.src = "./pet-sprites/" + name + ".webp"
    image.decode().then(
      () => {
        if (signal.aborted) return
        sheets.set(name, image)
        if (name === "dafeiyu-perch" && edge?.tucked) return glide()
        if (name === "desktop-clothes" && waking) return wake()
        draw()
      },
      () => console.warn("Could not load pet sprites", name),
    )
  }

  function wake(step = 0) {
    if (!waking) return
    if (step >= (reduced?.matches ? 1 : 5)) {
      waking = false
      draw()
      return
    }
    paint({ name: "wake", sheet: "desktop-clothes", frame: reduced?.matches ? 2 : [0, 1, 2, 2, 3][step] })
    wakeTimer = setTimeout(() => wake(step + 1), reduced?.matches ? 700 : 450)
  }

  function draw() {
    if (waking && sheets.has("desktop-clothes")) return
    if (progress >= 0.38) {
      const nap = home.name === "nap" && edge.tucked
      const frame = nap ? 3 : progress < 0.61 ? 0 : progress < 0.86 ? 1 : 2
      paint({ name: nap ? "perch-nap" : "perch", sheet: "dafeiyu-perch", frame, left: edge.side === "left" })
      return
    }
    if (hunt && sheets.has(hunt.sheet)) return paint(hunt)
    if (sheets.has(home.sheet)) return paint(home)
    paint({ name: "idle", sheet: "dafeiyu", frame: 0 })
  }

  function paint(pose) {
    const image = sheets.get(pose.sheet)
    if (!image) return
    const atEdge = pose.sheet === "dafeiyu-perch"
    // Align the standing face with the first edge pose before changing sheets.
    const offset = atEdge ? 0 : ((edge?.side === "left" ? -1 : 1) * 106 * progress) / 0.38
    c.setTransform(pose.left ? -1 : 1, 0, 0, 1, offset + (pose.left ? 320 : 0), 0)
    c.globalCompositeOperation = "copy"
    pose.move?.(c)
    const pad = atEdge ? 0 : 8
    c.drawImage(
      image,
      (pose.frame % 4) * 320,
      Math.floor(pose.frame / 4) * 320,
      320,
      320,
      pad,
      pad,
      320 - pad * 2,
      320 - pad * 2,
    )
    canvas.dataset.clip = pose.name
  }

  function glide() {
    cancelAnimationFrame(slide)
    const from = progress
    const to = edge?.tucked ? 1 : 0
    if (to && !sheets.has("dafeiyu-perch")) return
    const duration = !edge?.side || reduced?.matches ? 0 : Math.abs(to - from) * 590
    const start = performance.now()
    function tick() {
      const t = duration ? Math.min(1, (performance.now() - start) / duration) : 1
      progress = from + (to - from) * t * t * (3 - 2 * t)
      draw()
      if (t < 1) {
        slide = requestAnimationFrame(tick)
        return
      }
      slide = undefined
      if (to) edge.settled()
    }
    tick()
  }

  reduced?.addEventListener(
    "change",
    () => {
      if (slide !== undefined) glide()
    },
    { signal },
  )
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(wakeTimer)
      cancelAnimationFrame(slide)
    },
    { once: true },
  )

  return {
    home(pose) {
      home = pose
      if (pose.name !== "idle") waking = false
      draw()
    },
    hunt(pose) {
      hunt = pose
      if (pose) waking = false
      draw()
    },
    perch(side, tucked, settled) {
      waking = false
      edge = { side, tucked, settled }
      glide()
    },
  }
}

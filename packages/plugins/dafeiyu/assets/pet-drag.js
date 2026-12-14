const idle = { type: "idle" }

export function transition(state, event) {
  if (event.type === "press") {
    return { ...event, type: "pressed" }
  }
  if (event.pointerId !== state.pointerId) return state
  if (event.type === "cancel") return idle
  if (event.type === "release") {
    return state.type === "dragging" ? { type: "dragged", pointerId: event.pointerId } : idle
  }
  if (event.type === "move" && state.type === "pressed" && Math.hypot(event.x - state.x, event.y - state.y) >= 5) {
    return { ...state, type: "dragging" }
  }
  return state
}

export function enablePetDrag(handle, companion, move) {
  let state = idle

  handle.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return
    const rect = companion.getBoundingClientRect()
    state = transition(state, {
      type: "press",
      pointerId: event.pointerId,
      x: event.screenX,
      y: event.screenY,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
    })
    handle.setPointerCapture(event.pointerId)
  })
  handle.addEventListener("pointermove", (event) => {
    if (state.pointerId !== event.pointerId) return
    state = transition(state, { type: "move", pointerId: event.pointerId, x: event.screenX, y: event.screenY })
    if (state.type !== "dragging") return
    handle.toggleAttribute("data-dragging", true)
    // The chat can flip sides mid-drag. Keep the grip relative to the pet itself.
    move({ type: "drag", x: event.screenX, y: event.screenY, grabX: state.grabX, grabY: state.grabY })
  })
  handle.addEventListener("pointerup", (event) => {
    handle.removeAttribute("data-dragging")
    if (state.type === "dragging" && state.pointerId === event.pointerId) move({ type: "drop" })
    state = transition(state, { type: "release", pointerId: event.pointerId })
  })
  handle.addEventListener("pointercancel", (event) => {
    state = transition(state, { type: "cancel", pointerId: event.pointerId })
  })
  handle.addEventListener("lostpointercapture", (event) => {
    handle.removeAttribute("data-dragging")
    // The automatic capture release precedes click. Preserve a finished drag until that click.
    if (state.type !== "dragged") state = transition(state, { type: "cancel", pointerId: event.pointerId })
  })
  handle.addEventListener(
    "click",
    (event) => {
      if (state.type !== "dragged" || event.detail === 0) return
      state = idle
      event.stopImmediatePropagation()
    },
    true,
  )
}

import { battleTime } from "../game/expedition/stage.js"
import { recordedFrame } from "../game/replay/frames.js"
import { deskLight } from "./desk-light.js"
import { byId } from "./dom.js"
import { word } from "./words.js"

export function createCottage(state) {
  const clock = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
  const room = byId("cottage")
  const pet = byId("room-pet")
  let activity
  let timer
  document.querySelector(".portrait").title = word("notebook")
  for (const button of document.querySelectorAll(".room-object")) button.title = word(button.dataset.label)

  function open() {
    room.hidden = false
    const choices = ["resting", "scrolling", "computer"].filter((name) => name !== activity)
    activity = state.active ? "resting" : choices[Math.floor(Math.random() * choices.length)]
    if (activity === "computer" && !byId("desk-light")) pet.append(deskLight())
    render()
    timer ??= setInterval(() => {
      if (!document.hidden && state.page === "home") refresh()
    }, 1000)
  }

  function close() {
    room.hidden = true
    clearInterval(timer)
    timer = undefined
  }

  function refresh() {
    const now = new Date()
    const [time, period] = clock.format(now).split(/\s+/)
    if (byId("room-time").textContent !== time) byId("room-time").textContent = time
    if (byId("period").textContent !== period) byId("period").textContent = period
    const hunt = state.active
    const endurance = hunt?.frames[0].p.stamina ?? 85
    const energy = hunt ? recordedFrame(hunt, battleTime(hunt, now.getTime())).p.stamina : endurance
    const current = Math.max(0, Math.min(endurance, Math.round(energy ?? endurance)))
    const meter = byId("room-energy")
    const text = current + "/" + endurance
    if (meter.max !== endurance) meter.max = endurance
    if (meter.value !== current) meter.value = current
    if (byId("energy-text").textContent !== text) byId("energy-text").textContent = text
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !room.hidden) refresh()
  })

  function render() {
    const active = state.active
    pet.hidden = !!active
    if (active && room.dataset.activity) delete room.dataset.activity
    if (!active && room.dataset.activity !== activity) {
      room.dataset.activity = activity
      pet.setAttribute("aria-label", word(activity))
    }
    refresh()
  }
  return { open, close, render }
}

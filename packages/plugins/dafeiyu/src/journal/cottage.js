import { TidalHunt } from "../game/battle/duel.js"
import { battleTime } from "../game/expedition/stage.js"
import { recordedFrame } from "../game/replay/frames.js"
import { byId } from "./dom.js"
import { word } from "./words.js"

export function createCottage(state) {
  const clock = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
  let endurance
  document.querySelector(".portrait").title = word("notebook")
  for (const button of document.querySelectorAll(".room-object")) button.title = word(button.dataset.label)

  function refresh() {
    const now = new Date()
    const [time, period] = clock.format(now).split(/\s+/)
    if (byId("room-time").textContent !== time) byId("room-time").textContent = time
    if (byId("period").textContent !== period) byId("period").textContent = period
    if (!endurance) return
    const hunt = state.active
    const energy = hunt ? recordedFrame(hunt, battleTime(hunt, now.getTime())).fish.energy : endurance
    const current = Math.max(0, Math.min(endurance, Math.round(energy ?? endurance)))
    const meter = byId("room-energy")
    const text = current + "/" + endurance
    if (meter.value !== current) meter.value = current
    if (byId("energy-text").textContent !== text) byId("energy-text").textContent = text
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh()
  })
  setInterval(() => {
    if (!document.hidden && state.page === "home") refresh()
  }, 1000)
  return () => {
    const { camp, active } = state
    byId("room-pet").hidden = !!active
    byId("room-pet").dataset.outfit = camp.outfit
    byId("room-level").textContent = "Lv." + (1 + Math.floor(camp.xp / 120))
    byId("room-xp").value = camp.xp % 120
    byId("xp-text").textContent = (camp.xp % 120) + "/120"
    endurance = active?.frames[0].fish.energy ?? new TidalHunt(camp).endurance
    byId("room-energy").max = endurance
    refresh()
  }
}

import { recordedSpecies } from "../game/battle/catalog.js"
import { battleCue, battleTime, expeditionState } from "../game/expedition/stage.js"
import { byId, task } from "./dom.js"
import { word, tr, language } from "./words.js"

export function watchExpedition(state, update, playTape) {
  let cursor = 0,
    retryArrival = 0,
    expeditionTimer,
    settling = false,
    sent
  const watch = byId("watch")
  watch.onclick = () => {
    const trip = state.active
    if (trip) task(() => playTape(trip, Math.max(0, battleTime(trip, Date.now())), true))
  }
  function status(now) {
    const trip = state.active
    byId("room-trip").hidden = !trip
    if (!trip) return
    const time = battleTime(trip, now)
    watch.hidden = recordedSpecies(trip).archived || time < 0 || time >= trip.duration
    const phase =
      time < 0 ? tr("寻路", "Tracking") : time < trip.duration ? tr("交战", "In battle") : tr("返程", "Returning")
    const home = new Date(trip.returns)
    const clock = String(home.getHours()).padStart(2, "0") + ":" + String(home.getMinutes()).padStart(2, "0")
    const text =
      recordedSpecies(trip).name[language] + " · " + phase + tr(" · " + clock + " 回家", " · Home at " + clock)
    const trail = byId("trail-status")
    if (trail.textContent !== text) trail.textContent = text
  }
  function sync(now) {
    if (!state.port || !state.camp) return
    const next = expeditionState(state.active, state.camp.outfit, now)
    if (sent && Object.keys(next).every((key) => sent[key] === next[key])) return
    state.port.postMessage(next)
    sent = next
  }
  async function follow(updated) {
    const previous = state.active
    if (state.camp.active && state.active?.id !== state.camp.active.id) {
      state.active = updated.result?.frames ? updated.result : await state.ledger.read("replays", state.camp.active.id)
      const elapsed = battleTime(state.active, Date.now())
      const next = state.active.events.findIndex((e) => e.time >= elapsed)
      cursor = next < 0 ? state.active.events.length : next
    }
    if (state.active && !expeditionTimer) expeditionTimer = setInterval(pulse, 160)
    if (!state.camp.active) {
      state.active = undefined
      clearInterval(expeditionTimer)
      expeditionTimer = undefined
    }
    status(Date.now())
    sync(Date.now())
    if (previous && !state.active) {
      state.port?.postMessage({
        type: "hunt-cue",
        trip: "",
        left: false,
        form: previous.result === "won" ? "home-win" : "home-dust",
      })
    }
    if (updated.result?.mood) {
      const mood = updated.result.mood
      const form = {
        practice: "dodge",
        exhausted: "home-dust",
        proud: "home-win",
        imitate: "plush",
        dizzy: "goof",
        dream: "home-dust",
        brave: "home-win",
        sleepy: "home-dust",
        curious: "goof",
      }[mood]
      state.port?.postMessage({ type: "hunt-cue", form, trip: "", left: false, thought: word(mood) })
    }
  }
  async function pulse() {
    if (!state.active) return
    const now = Date.now()
    const t = battleTime(state.active, now)
    sync(now)
    while (cursor < state.active.events.length && state.active.events[cursor].time <= t) {
      const index = cursor++
      if (!state.port || t - state.active.events[index].time >= 0.3) continue
      const cue = battleCue(state.active, index)
      if (cue) state.port.postMessage({ type: "hunt-cue", trip: state.active.id, ...cue })
    }
    status(now)
    if (now < state.active.returns || now < retryArrival || settling) return
    settling = true
    retryArrival = now + 15000
    task(async () => {
      try {
        await update(state.ledger.tick())
        retryArrival = 0
      } finally {
        settling = false
      }
    })
  }
  return {
    pulse,
    follow,
    connected() {
      sent = undefined
      sync(Date.now())
    },
  }
}

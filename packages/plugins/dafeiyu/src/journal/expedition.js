import { battleCue, battleTime, expeditionState } from "../game/expedition/stage.js"
import { task } from "./dom.js"
import { word } from "./words.js"

export function watchExpedition(state, update, status) {
  let cursor = 0,
    retryArrival = 0,
    expeditionTimer,
    settling = false,
    sent
  function sync(now) {
    if (!state.port || !state.camp) return
    const next = expeditionState(state.active, state.camp.outfit, now)
    if (sent && Object.keys(next).every((key) => sent[key] === next[key])) return
    state.port.postMessage(next)
    sent = next
  }
  async function follow(updated) {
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
    sync(Date.now())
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
    status()
    if (now < state.active.returns || now < retryArrival || settling) return
    settling = true
    retryArrival = now + 15000
    const trip = state.active
    task(async () => {
      try {
        await update(state.ledger.arrive(trip))
        retryArrival = 0
        if (!state.active)
          state.port?.postMessage({
            type: "hunt-cue",
            trip: "",
            left: false,
            form: trip.result === "won" ? "home-win" : "home-dust",
          })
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

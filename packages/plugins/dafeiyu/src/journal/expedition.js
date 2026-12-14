import { huntSkills } from "../game/battle/catalog.js"
import { recordedFrame } from "../game/replay/frames.js"
import { task } from "./dom.js"
import { word } from "./words.js"

export function battleTime(hunt, now) {
  return (((now - hunt.battleAt) / 1000) * hunt.duration) / (hunt.battleSpan ?? hunt.duration)
}

export function watchExpedition(state, update, status) {
  let cursor = 0,
    retryArrival = 0,
    expeditionTimer,
    settling = false,
    wasWalking = false,
    sentOutfit
  function syncOutfit() {
    if (state.port && state.camp && sentOutfit !== state.camp.outfit) {
      state.port.postMessage({ type: "hunt-outfit", outfit: state.camp.outfit })
      sentOutfit = state.camp.outfit
    }
  }
  async function follow(updated) {
    if (updated.result?.mood) {
      const mood = updated.result.mood
      const form = {
        practice: "slip",
        exhausted: "home-dust",
        proud: "cheer",
        imitate: "vault",
        dizzy: "stagger",
        dream: "retreat",
        brave: "quick",
        sleepy: "home-dust",
        curious: "run",
      }[mood]
      state.port?.postMessage({ type: "hunt-cue", form, row: 0, duration: 1.65, left: false, thought: word(mood) })
    }
    syncOutfit()
    if (state.camp.active && state.active?.id !== state.camp.active.id) {
      wasWalking = false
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
  }
  async function pulse() {
    if (!state.active) return
    const now = Date.now(),
      t = battleTime(state.active, now)
    let usedSkill = false
    while (cursor < state.active.events.length && state.active.events[cursor].time <= t) {
      const e = state.active.events[cursor++],
        skill = huntSkills[e.hit === "hurt" && e.stagger !== false ? "stagger" : e.action]
      if (skill && t - e.time < 0.3) {
        usedSkill = true
        state.port?.postMessage({
          type: "hunt-cue",
          row: skill.row ?? 0,
          form: e.hit === "hurt" ? "stagger" : e.action,
          duration: skill.duration,
          left: e.action === "retreat" ? !e.left : !!e.left,
        })
      }
    }
    if (state.port && t >= 0 && t < state.active.duration) {
      const fish = recordedFrame(state.active, t).fish
      if (!usedSkill && fish.walking && !wasWalking && !fish.action)
        state.port.postMessage({
          type: "hunt-cue",
          row: 0,
          form: "run",
          duration: 0.72,
          left: Math.cos(fish.angle) < 0,
        })
      wasWalking = fish.walking && !fish.action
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
            row: 0,
            duration: 1.7,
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
      sentOutfit = undefined
      syncOutfit()
    },
  }
}

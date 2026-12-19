import { recordedFrame } from "../replay/frames.js"

export function battleTime(hunt, now) {
  return (now - hunt.battleAt) / 1000
}

export function expeditionState(hunt, outfit, now) {
  const t = hunt && battleTime(hunt, now)
  const phase = !hunt ? "home" : t < 0 ? "outbound" : t < hunt.duration ? "battle" : "returning"
  const fish = phase === "battle" ? recordedFrame(hunt, t).p : undefined
  return {
    type: "hunt-state",
    trip: hunt?.id ?? "",
    outfit: hunt?.outfit ?? outfit,
    phase,
    walking: fish ? fish.clip === "run" : phase !== "home",
    left: fish ? fish.dir < 0 : phase === "returning",
  }
}

const reactions = {
  A1: "slash",
  A2: "slash",
  A3: "slash",
  A4: "charge",
  A5: "slash",
  A6: "leap",
  D1: "dodge",
  D2: "dodge",
  D3: "guard",
  D4: "guard",
  E4: "slash",
}

export function battleCue(hunt, index) {
  const event = hunt.events[index]
  if (event.type === "wound" && !event.poise) return { form: "airborne", left: event.x > event.bx }
  if (event.type !== "action" && event.type !== "brace") return
  const form = reactions[event.key]
  if (form) return { form, left: event.dir < 0 }
}

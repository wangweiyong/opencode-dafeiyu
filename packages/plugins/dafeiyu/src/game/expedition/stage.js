import { recordedSpecies } from "../battle/catalog.js"
import { recordedFrame } from "../replay/frames.js"

export function battleTime(hunt, now) {
  return (((now - hunt.battleAt) / 1000) * hunt.duration) / (hunt.battleSpan ?? hunt.duration)
}

export function expeditionState(hunt, outfit, now) {
  const t = hunt && battleTime(hunt, now)
  const phase = !hunt ? "home" : t < 0 ? "outbound" : t < hunt.duration ? "battle" : "returning"
  const fish = phase === "battle" ? recordedFrame(hunt, t).fish : undefined
  return {
    type: "hunt-state",
    trip: hunt?.id ?? "",
    outfit: hunt?.outfit ?? outfit,
    phase,
    walking: fish ? fish.walking && !fish.action : phase !== "home",
    left: fish ? Math.cos(fish.angle) < 0 : phase === "returning",
  }
}

const reactions = {
  slip: "dodge",
  retreat: "dodge",
  hide: "dodge",
  parry: "guard",
  shield: "guard",
  armor: "guard",
  rest: "guard",
  charge: "charge",
  thrust: "slash",
  blade: "slash",
  quick: "slash",
  counter: "slash",
  vault: "leap",
  spray: "bubble",
  cannon: "bubble",
  hammer: "plush",
}

export function battleCue(hunt, index) {
  const event = hunt.events[index]
  if (event.hit === "hurt" && event.stagger !== false) {
    const frame = recordedFrame(hunt, event.time)
    const left = frame.fish.x > frame.boss.x
    if (event.move === "ram" && recordedSpecies(hunt).id === "thunderhorn" && !frame.boss.broken) {
      const previous = hunt.events
        .slice(0, index)
        .filter((e) => e.hit === "hurt" && e.move === "ram" && e.stagger !== false)
      if (previous.length % 2) return { form: "cling", left: Math.cos(frame.boss.angle) < 0 }
    }
    return { form: "airborne", left }
  }
  const form = reactions[event.action]
  if (form) return { form, left: !!event.left }
}

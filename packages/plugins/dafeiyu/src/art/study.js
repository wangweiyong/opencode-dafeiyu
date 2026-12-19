import { huntMoves } from "../game/battle/catalog.js"
import { drawBackdrop } from "./scenery.js"
import { lighting } from "./lighting.js"

export function beastSequence(index, move) {
  if (move === "idle") return [["idle", 1.7]]
  if (move === "walk") return [["walk", 1]]
  if (move === "hit")
    return [
      ["hit", 0.18],
      ["idle", 0.7],
    ]
  if (move === "down") return [["down", 2.5]]
  if (move === "defeat")
    return [
      ["defeat", 0.72],
      ["fallen", 0.85],
    ]
  if (move === "roar") return [["roar", 1.05]]
  const timing = huntMoves[move]
  const parts = []
  if (move === "surge") parts.push(["fatigue", 2], ["recharge", 2.4])
  parts.push(["windup-" + move, timing.windup], [move, timing.active])
  if (move === "ram") parts.push(["windup-ram", 0.55], ["ram", timing.active])
  if (move === "sweep" && index === 1) parts.push(["backswing", 0.58])
  if (move === "dive") parts.push(["echo", 0.86])
  parts.push(["recover-" + move, timing.recovery])
  return parts
}

export const beastSignatures = ["ram", "sweep", "dive"]

export function drawBeastStudy(canvas, beast, field, index, sequence, seconds, broken = false) {
  const light = index === 0 && !field.src.startsWith("file:") && lighting(canvas)
  const c = light ? light.actors : canvas.getContext("2d")
  const w = canvas.width,
    h = canvas.height
  if (light) light.begin(field)
  else drawBackdrop(c, field)
  let age = seconds
  let [stage, duration] = sequence[0]
  for (const part of sequence) {
    stage = part[0]
    duration = part[1]
    if (age < duration || part === sequence.at(-1)) break
    age -= duration
  }
  // Include the raised tail and the wings at the apex of the dive.
  const height = [180, 236, 358][index]
  const zoom = Math.min(w / 320, h / height)
  const floor = h * (index === 1 ? 0.83 : 0.89)
  c.save()
  c.translate(w * 0.47, floor)
  c.scale(zoom, zoom)
  const boss = { angle: Math.PI, duration, age, stage, broken, hp: 1, move: "" }
  if (stage === "walk" || stage === "idle" || stage === "hit") {
    boss.stage = "stalk"
    boss.stride = age * [77, 62, 70][index]
    boss.walking = stage === "walk"
    if (stage === "hit") boss.flash = 0.18 - age
  }
  if (stage === "fallen") {
    boss.stage = "defeat"
    boss.age = duration
  }
  beast.draw(c, boss, index, seconds, { ground: light ? light.ground : c })
  c.restore()
  if (light) {
    light.ground.setTransform(zoom, 0, 0, zoom, w * 0.47, floor)
    light.render("thunderhorn", { x: -1000, y: 0 }, { ...boss, x: 0, y: 0 }, 0.5, beast.light)
  }
  return stage
}

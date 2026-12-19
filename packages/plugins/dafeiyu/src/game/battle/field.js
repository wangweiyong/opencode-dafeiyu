import { huntSpecies, huntMoves } from "./catalog.js"

// Positions and attack footprints are shared with the canvas. All times are simulation seconds.
export const huntField = { width: 900, height: 460 }
export const huntView = { width: 710, height: 385 }
// Ground-plane ellipses share a perspective ratio, so their contact radii add exactly.
export const huntDepth = 0.55
export const huntFishRadius = 16
export function huntDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
export function huntAngle(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x)
}
export function huntLimit(n, min, max) {
  return Math.max(min, Math.min(max, n))
}
export function huntBoundX(x, radius) {
  return huntLimit(x, Math.max(32, radius), huntField.width - Math.max(32, radius))
}
export function huntTravel(actor, angle, distance, radius = 32) {
  actor.x = huntBoundX(actor.x + Math.cos(angle) * distance, radius)
  actor.y = huntLimit(actor.y + Math.sin(angle) * distance, 32, huntField.height - 32)
}

export function huntMoveBody(fish, boss, species, dx, dy, bossMoves, flank = 0) {
  const radius = huntSpecies[species].radius
  const actor = bossMoves ? boss : fish
  const other = bossMoves ? fish : boss
  const margin = bossMoves ? radius : huntFishRadius
  const x = huntBoundX(actor.x + dx, margin)
  const y = huntLimit(actor.y + dy, 32, huntField.height - 32)
  // Sweep in circular coordinates to find the first point of contact along the whole step.
  const vx = x - actor.x,
    vy = (y - actor.y) / huntDepth
  const rx = actor.x - other.x,
    ry = (actor.y - other.y) / huntDepth
  const speed2 = vx * vx + vy * vy,
    approach = -(rx * vx + ry * vy)
  const reach = radius + huntFishRadius
  const gap = Math.max(0, rx * rx + ry * ry - reach * reach)
  const discriminant = approach * approach - speed2 * gap
  const contact = approach > 0 && discriminant > 0 ? gap / (approach + Math.sqrt(discriminant)) : Infinity
  if (contact >= 1) {
    actor.x = x
    actor.y = y
    return
  }
  actor.x += vx * contact
  actor.y += vy * contact * huntDepth
  if (bossMoves) {
    // The heavier monster carries the hunter with it until the hunter reaches a wall.
    const pushX = huntBoundX(fish.x + x - actor.x, huntFishRadius) - fish.x
    const pushY = huntLimit(fish.y + y - actor.y, 32, huntField.height - 32) - fish.y
    fish.x += pushX
    fish.y += pushY
    actor.x += pushX
    actor.y += pushY
    return
  }
  const tx = -(actor.y - boss.y) / (huntDepth * reach),
    ty = (actor.x - boss.x) / reach
  const slide = flank ? flank * Math.sqrt(speed2) : vx * tx + vy * ty
  const sx = tx * slide * (1 - contact),
    sy = ty * huntDepth * slide * (1 - contact)
  // Clip the tangent as a segment. Clamping each axis separately could fold it back inside the body.
  const fraction = Math.min(
    1,
    sx ? (huntBoundX(actor.x + sx, margin) - actor.x) / sx : 1,
    sy ? (huntLimit(actor.y + sy, 32, huntField.height - 32) - actor.y) / sy : 1,
  )
  actor.x += sx * fraction
  actor.y += sy * fraction
}

export function huntDanger(boss, point) {
  if (boss.attack) return boss.attack.contains(boss, point)
  if (boss.move === "surge") return huntDistance(boss, point) <= huntMoves.surge.reach
  if (boss.stage === "backswing") return huntDistance(boss, point) <= 168
  if (boss.move === "dive") {
    const distance = huntDistance(boss.target, point)
    if (boss.stage === "echo") return Math.abs(distance - 145) <= 26
    return distance <= huntMoves.dive.reach
  }
  const distance = huntDistance(boss, point)
  const angle = huntAngle(boss, point) - boss.angle
  if (boss.move === "sweep") return distance <= huntMoves.sweep.reach && Math.cos(angle) >= Math.cos(Math.PI * 0.8)
  const forward = Math.cos(angle) * distance
  const move = huntMoves[boss.move] ?? huntMoves.breath
  return forward >= 0 && forward <= move.reach && Math.abs(Math.sin(angle) * distance) <= move.width
}

export function huntOpening(boss) {
  return ["recover", "down", "fatigue", "recharge"].includes(boss.stage)
}

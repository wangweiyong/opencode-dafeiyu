import { recordedSpecies } from "../battle/catalog.js"
import { huntView, huntDistance, huntLimit, huntDepth, huntFishRadius, huntBoundX, huntField } from "../battle/field.js"

// Derive the gait from archived positions. Arbitrary seeks and older recordings use the same foot phase.
const huntStrides = new WeakMap()
function strideTracks(hunt) {
  if (huntStrides.has(hunt)) return huntStrides.get(hunt)
  const tracks = { view: { ...huntView } }
  // Size the lens once for the entire tape. Very wide archived encounters still fit both silhouettes.
  for (const { fish, boss } of hunt.frames) {
    tracks.view.width = Math.max(tracks.view.width, Math.abs(fish.x - boss.x) + 240)
    tracks.view.height = Math.max(tracks.view.height, Math.abs(fish.y - boss.y) + 215)
  }
  for (const who of ["fish", "boss"]) {
    const path = new Float64Array(hunt.frames.length)
    for (let i = 1; i < path.length; i++) {
      const a = hunt.frames[i - 1][who],
        b = hunt.frames[i][who]
      const walking = who === "fish" ? !a.action : a.stage === "stalk"
      path[i] = path[i - 1] + (walking ? huntDistance(a, b) : 0)
    }
    tracks[who] = path
  }
  huntStrides.set(hunt, tracks)
  return tracks
}

export function recordedFrame(hunt, seconds) {
  const t = huntLimit(seconds, 0, hunt.duration)
  const swordStance = hunt.gear?.finish === "sword"
  const tracks = strideTracks(hunt)
  const cast = { species: hunt.target, version: hunt.version, swordStance, view: tracks.view }
  if (t === hunt.duration) return { ...hunt.frames.at(-1), ...cast }
  const i = Math.min(Math.floor(t * (hunt.frameRate ?? 12) + 0.00001), hunt.frames.length - 1)
  const a = hunt.frames[i],
    b = hunt.frames[Math.min(i + 1, hunt.frames.length - 1)]
  const mix = a === b ? 0 : huntLimit((t - a.time) / (b.time - a.time), 0, 1)
  const actor = (who) => {
    const first = a[who],
      next = b[who],
      path = tracks[who]
    const step = (path[i + 1] ?? path[i]) - path[i]
    const same = first.action === next.action && first.stage === next.stage && first.move === next.move
    const age = same && next.age >= first.age ? first.age + (next.age - first.age) * mix : first.age
    return {
      ...first,
      age,
      x: first.x + (next.x - first.x) * mix,
      y: first.y + (next.y - first.y) * mix,
      walking: step > 0.005,
      stride: path[i] + step * mix,
    }
  }
  const fish = actor("fish"),
    boss = actor("boss")
  if (hunt.version >= 2) {
    // A straight chord between two snapshots of a sidestep cuts inside the monster.
    const dx = fish.x - boss.x,
      dy = fish.y - boss.y
    const distance = Math.hypot(dx, dy / huntDepth)
    const reach = huntFishRadius + recordedSpecies(hunt).radius
    if (distance > 0 && distance < reach) {
      const x = boss.x + (dx * reach) / distance,
        y = boss.y + (dy * reach) / distance
      fish.x = huntBoundX(x, huntFishRadius)
      fish.y = huntLimit(y, 32, huntField.height - 32)
      boss.x += fish.x - x
      boss.y += fish.y - y
    }
  }
  return { ...a, time: t, ...cast, fish, boss }
}

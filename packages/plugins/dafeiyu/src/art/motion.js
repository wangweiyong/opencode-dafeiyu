// Sprite sheet coordinates and playback timing for previews and archived recordings.
export const swordClips = {
  charge: { frames: 91, impact: 56 },
  parry: { frames: 61, impact: 35 },
  thrust: { frames: 61, impact: 31 },
  vault: { frames: 73, impact: 45 },
  quick: { frames: 17, impact: 7 },
}
export const playbackSeconds = {
  ready: 1.5,
  run: 0.65,
  slip: 0.49,
  retreat: 0.56,
  blade: 0.52,
  counter: 1.02,
  cannon: 1.12,
  hammer: 1.32,
  stagger: 0.58,
  cheer: 0.72,
}
export const huntTravelClips = [
  "ready",
  "run",
  "slip",
  "retreat",
  "counter",
  "blade",
  "stagger",
  "cheer",
  "cannon",
  "hammer",
]

export const huntPose = { shield: "ready", hide: "slip", armor: "cheer", rest: "ready", spray: "cannon" }

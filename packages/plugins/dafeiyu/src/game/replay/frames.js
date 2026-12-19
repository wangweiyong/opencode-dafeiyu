export function recordedFrame(hunt, seconds) {
  return hunt.frames[Math.min(hunt.frames.length - 1, Math.max(0, Math.floor(seconds * 60)))]
}

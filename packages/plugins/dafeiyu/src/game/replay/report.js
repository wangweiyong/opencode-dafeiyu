export function report(tape) {
  const hits = tape.events.filter((e) => e.hit === "hurt")
  const attacks = tape.events.filter((e) => e.action)
  const interruption = hits.find((e) => e.interrupted)
  const attempt =
    interruption && attacks.findLast((e) => e.time <= interruption.time && e.action === interruption.interrupted)
  return {
    victories: Number(tape.result === "won"),
    breaks: Number(tape.part),
    interrupts: hits.filter((e) => e.interrupted).length,
    counters: tape.events.filter((e) => e.hit === "counter").length,
    damage: tape.hp - tape.frames.at(-1).fish.hp,
    actions: attacks.length,
    mistake: attempt
      ? { start: attempt.time, end: interruption.time, move: interruption.move, action: attempt.action }
      : undefined,
    lastHit: hits.at(-1),
  }
}

export function report(tape) {
  const hits = tape.events.filter((e) => e.type === "wound")
  const attacks = tape.events.filter((e) => e.type === "action")
  const interruption = hits.find((e) => e.interrupted)
  const attempt =
    interruption && attacks.findLast((e) => e.time <= interruption.time && e.key === interruption.interrupted)
  return {
    victories: Number(tape.result === "won"),
    breaks: Number(tape.part),
    interrupts: hits.filter((e) => e.interrupted).length,
    counters: tape.events.filter((e) => e.type === "cut" && e.key === "E4").length,
    damage: hits.reduce((sum, event) => sum + event.amount, 0),
    actions: attacks.length,
    mistake: attempt
      ? { start: attempt.time, end: interruption.time, move: interruption.key, action: attempt.key }
      : undefined,
    lastHit: hits.at(-1),
  }
}

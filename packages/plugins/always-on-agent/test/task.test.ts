import { expect, test } from "bun:test"
import { applyReview, createTask, handoff, record } from "../task"

const seed = createTask("release", "session-A", "Release after review", ["Tests pass", "Deployment confirmed"])
const pass = { ref: "session-A/msg1/run", source: "bun test", output: "12 passed", ok: true }
const recorded = record(seed, pass)
const citation = { ref: pass.ref, quote: pass.output }
const verdict = (checks: unknown[]) =>
  JSON.stringify({
    checks,
    progress: "Implementation finished",
    decisions: "Keep the public API",
    constraints: "Review before deployment",
    blockers: "Await deployment",
    next: "Verify deployment",
    action: "ask",
  })

test("a success claim, missing observation, invented quote or failed run cannot close a task", () => {
  for (const evidence of [null, { ref: "invented", quote: "done" }, { ref: pass.ref, quote: "deployed" }]) {
    expect(applyReview(recorded, verdict([citation, evidence]), true).task.phase).toBe("unverified")
  }
  const failed = record(recorded, { ...pass, ref: "session-A/msg2/run", ok: false, output: "1 failed" })
  expect(applyReview(failed, verdict([citation, citation]), true).task.checks[0].proof).toBeNull()
  expect(() => applyReview(seed, verdict([]), true)).toThrow("Incomplete")
  expect(() => applyReview(seed, "done", true)).toThrow("Incomplete")
})

test("a second session can finish the open item and the summary retains sources from both sessions", () => {
  const first = applyReview(recorded, verdict([citation, null]), false).task
  const deploy = { ref: "session-C/msg3/deploy", source: "deployment status", output: "revision abc live", ok: true }
  const continued = record({ ...first, owner: "session-C" }, deploy)
  const response = verdict([citation, { ref: deploy.ref, quote: deploy.output }])
  expect(applyReview(continued, response, false).task.phase).toBe("working")
  const done = applyReview(continued, response, true).task
  expect(done.phase).toBe("complete")
  expect(handoff(done)).toContain(pass.ref)
  expect(handoff(done)).toContain(deploy.ref)
  expect(handoff(done)).toContain("Keep the public API")
})

test("retains cited output after the recent observation window rolls over", () => {
  const reviewed = applyReview(recorded, verdict([citation, null]), false).task
  const later = Array.from({ length: 30 }, (_, i) => i).reduce(
    (task, i) => record(task, { ...pass, ref: String(i), source: String(i) }),
    reviewed,
  )
  expect(later.evidence.some((item) => item.ref === pass.ref)).toBe(true)
  expect(record(later, pass)).toBe(later)
  expect(later.evidence.length).toBeLessThanOrEqual(25)
})

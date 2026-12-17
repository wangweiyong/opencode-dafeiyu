import { test, expect } from "bun:test"
import { newCamp } from "../../game/expedition/camp.js"
import { simulate } from "../../game/replay/recording.js"
import { recordedFrame } from "../../game/replay/frames.js"
import { scoreHunt } from "./score.js"

test("Thunderhorn replay stops on the recorded horn break and killing blow", () => {
  const camp = newCamp()
  Object.assign(camp.gear, { evade: "slip", style: "duelist", finish: "pierce", support: "quick", link: "reset" })
  const hunt = simulate({ ...camp, technique: 2, vitality: 2 }, 9901)
  const score = scoreHunt(hunt)
  const broken = score.hits.find((hit) => hit.broken)
  const stop = score.cueTime(broken.time)
  expect(recordedFrame(hunt, score.battleTime(stop - 0.01)).boss.broken).toBe(false)
  expect(recordedFrame(hunt, score.battleTime(stop)).boss.broken).toBe(true)
  const finish = score.hits.at(-1)
  expect(finish.kind).toBe("finish")
  expect(recordedFrame(hunt, score.battleTime(finish.start)).boss.hp).toBe(0)
  expect(score.battleTime(finish.start + finish.hold / 2)).toBe(finish.at)
})

test("Defeat and closely spaced hits preserve battle time when seeking", () => {
  const camp = newCamp()
  Object.assign(camp.gear, { finish: "cannon", support: "spray", style: "kite" })
  const hunt = simulate({ ...camp, technique: 2, vitality: 2 }, 9901)
  const score = scoreHunt(hunt)
  expect(hunt.result).toBe("lost")
  expect(score.hits.some((h) => h.ranged)).toBe(true)
  expect(score.hits.at(-1).kind).toBe("hurt")
  expect(score.battleTime(score.duration)).toBe(hunt.duration)
  for (const hit of score.hits) {
    expect(score.battleTime(hit.start)).toBeCloseTo(hit.at, 6)
    expect(score.battleTime(hit.start - 0.01)).toBeLessThanOrEqual(hit.at)
  }
  for (let i = 0; i < hunt.duration; i += 0.17) expect(score.battleTime(score.cueTime(i))).toBeCloseTo(i, 5)
})

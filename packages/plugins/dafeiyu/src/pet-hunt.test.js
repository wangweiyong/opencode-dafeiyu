import { fileURLToPath } from "node:url"
import { packRigs } from "../script/rigs.js"
import { attacks, defense, presets } from "./hunt/catalog.js"
import { direct } from "./hunt/director.js"
import { report } from "./game/replay/report.js"
import { desktopClips } from "./stage/expedition.js"
import { huntSpecies, recordedSpecies } from "./game/battle/catalog.js"
import { huntDepth, huntFishRadius, huntMoveBody } from "./game/battle/field.js"
import { phase } from "./game/battle/impact.js"
import { updateBoss } from "./game/battle/monster.js"
import { newCamp } from "./game/expedition/camp.js"
import { advance, depart } from "./game/expedition/journey.js"
import { battleCue, expeditionState } from "./game/expedition/stage.js"
import { settleHunt } from "./game/expedition/settlement.js"
import { huntMemories, dailyMemory, collectibleScenes } from "./game/memory/experience.js"
import { deliverLetter } from "./game/memory/mail.js"
import { packLetter, nextRoadsideScene } from "./game/memory/postcards.js"
import { recordedFrame } from "./game/replay/frames.js"

import { expect, test } from "bun:test"

const gap = (fish, boss, target) =>
  Math.hypot(fish.x - boss.x, (fish.y - boss.y) / huntDepth) - huntSpecies[target].radius - huntFishRadius

function journal() {
  const replays = new Map()
  const hunts = new Map()
  const postcards = new Map()
  const tables = { replays, hunts, postcards }
  return {
    replays,
    hunts,
    postcards,
    read: (store, id) => structuredClone(tables[store].get(id)),
    add(store, record) {
      expect(tables[store].has(record.id)).toBe(false)
      tables[store].set(record.id, structuredClone(record))
    },
  }
}

test("the desktop follows the recorded direction and uses the outfit packed at departure", () => {
  const trip = depart({ ...newCamp(), outfit: "horn" }, journal(), 1000)
  const state = (now) => expeditionState(trip, "moss", now)
  const running = trip.frames.findIndex((f) => f.p.clip === "run")
  expect(running).toBeGreaterThan(0)
  expect(state(trip.battleAt + Math.ceil((running * 1000) / 60))).toMatchObject({
    phase: "battle",
    walking: true,
    left: trip.frames[running].p.dir < 0,
    trip: trip.id,
    outfit: "horn",
  })
  expect(state(trip.returns)).toMatchObject({ phase: "returning", walking: true, left: true })
  expect(expeditionState(undefined, "moss", trip.returns)).toMatchObject({
    phase: "home",
    trip: "",
    walking: false,
    outfit: "moss",
  })
  const impact = trip.events.findIndex((e) => e.launch)
  expect(battleCue(trip, impact).form).toBe("airborne")
})

test("each equipped animation has a desktop cue including brace and riposte", () => {
  const events = [...Object.keys(attacks), ...Object.keys(defense), "E4"].map((key) =>
    key === "D4" ? { type: "brace", key, dir: -1 } : { type: "action", key, dir: -1 },
  )
  for (const index of events.keys()) {
    const cue = battleCue({ events }, index)
    expect(cue.left).toBe(true)
    expect(desktopClips[cue.form].frames.length).toBeGreaterThan(1)
  }
})

test("the three routes mail illustrated stories before returning, even on a lost hunt", async () => {
  for (const target of [0, 1, 2]) {
    const trip = { id: "outing", version: 5, target, started: 100, battleAt: 2100, returns: 10000, result: "lost" }
    const letter = packLetter(newCamp(), trip)
    expect(letter.date).toBeGreaterThan(trip.started)
    expect(letter.date).toBeLessThan(trip.battleAt)
    expect(letter.file).toBe(packLetter(newCamp(), { ...trip, result: "won" }).file)
    expect(await Bun.file(new URL("../assets/pet-postcards/" + letter.file + ".webp", import.meta.url)).exists()).toBe(
      true,
    )
  }
})

test("Thunder Valley rotates the bridge postcard with both original scenes", () => {
  expect(nextRoadsideScene("thunderhorn")).toBe("bridge")
  expect(nextRoadsideScene("thunderhorn", "bridge")).toBe("paperboat")
  expect(nextRoadsideScene("thunderhorn", "paperboat")).toBe("encounter")
  expect(nextRoadsideScene("thunderhorn", "encounter")).toBe("bridge")
})

test("the guide and packaged rigs share exactly three beasts, each with its own atlas and field", async () => {
  const folder = new URL("../assets/monster-rig/", import.meta.url)
  const roster = huntSpecies.map((s) => s.id)
  expect(roster).toEqual(["thunderhorn", "mossshell", "cloudwing"])
  expect(huntSpecies.flatMap(collectibleScenes)).toHaveLength(9)
  const rigs = await packRigs(fileURLToPath(folder))
  expect(Object.keys(rigs).sort()).toEqual([...roster].sort())
  for (const id of roster) {
    const atlas = await Bun.file(new URL(id + ".atlas", folder)).text()
    const texture = atlas.split(/\r?\n/)[0]
    expect(texture).toBe(id === "thunderhorn" ? "../pet-sprites/kirin.webp" : id + ".png")
    expect(await Bun.file(new URL(texture, folder)).exists()).toBe(true)
    expect(await Bun.file(new URL("../pet-sprites/field-" + id + ".webp", folder)).exists()).toBe(true)
  }
})

test("a hunter stops at the near face even when the requested step ends beyond the monster", () => {
  const fish = { x: 200, y: 160 },
    boss = { x: 300, y: 160 }
  huntMoveBody(fish, boss, 0, 220, 0, false)
  expect(gap(fish, boss, 0)).toBeCloseTo(0, 8)
  expect(fish.x).toBeLessThan(boss.x)
  expect(boss.x).toBe(300)
})

test("a dive pushes the hunter to the wall and stops there", () => {
  const fish = { x: 75, y: 32 },
    boss = { x: 210, y: 32 }
  huntMoveBody(fish, boss, 1, -160, 0, true)
  expect(fish.x).toBe(32)
  expect(gap(fish, boss, 1)).toBeCloseTo(0, 8)
  const stopped = { ...boss }
  huntMoveBody(fish, boss, 1, -20, -20, true)
  expect(boss).toEqual(stopped)
})

test("the saved timeline preserves both AI decisions, stop frames and phase changes after switching kits", () => {
  const archive = journal()
  const camp = newCamp()
  camp.loadout = [...presets[3].kit]
  const first = depart(camp, archive, 1000)
  camp.loadout = [...presets[1].kit]
  const tape = archive.read("replays", first.id)
  expect(tape.gear).toEqual(presets[3].kit)
  expect(tape.kit).toEqual([...presets[3].kit].sort())
  expect(tape.target).toBe(0)
  expect(tape.bossHp).toBe(huntSpecies[0].health)
  expect(tape.events.some((e) => e.type === "action" && e.key === "A6")).toBe(true)
  expect(tape.events.some((e) => e.type === "boss" && e.key === "drill")).toBe(true)
  expect(tape.events.some((e) => e.type === "phase")).toBe(true)
  expect(tape.events.filter((e) => e.type === "break")).toHaveLength(1)
  expect(report(tape).counters).toBeGreaterThan(0)
  const cut = tape.events.find((e) => e.type === "cut")
  expect(recordedFrame(tape, cut.time)).toBe(tape.frames[cut.at])
  expect(tape.frames[cut.at]).toBe(tape.frames[cut.at + 1])
  expect(recordedFrame(tape, tape.duration).p.move).toBe("win")
  expect(direct(tape).cues).toEqual(direct(first).cues)
})

function monster(target) {
  return {
    species: target,
    time: 0,
    events: [],
    fish: { x: 245, y: 230 },
    boss: {
      x: 627,
      y: 244,
      hp: huntSpecies[target].health,
      stage: "stalk",
      age: 0,
      duration: 1.2,
      angle: Math.PI,
      target: { x: 245, y: 230 },
      charge: 0,
      ready: {},
    },
  }
}

test("a failed hunt keeps the horn illustration and personality effects without replay snapshots", () => {
  const camp = newCamp()
  const hunt = {
    ...depart(camp, journal(), 1000),
    id: "horn",
    anecdote: "stone",
    result: "lost",
    battleAt: 1000,
    battleSpan: 90,
    events: [
      { type: "wound", key: "twin", launch: true, time: 1 },
      { type: "break", time: 2 },
    ],
    returns: new Date(2026, 11, 13, 19).getTime(),
  }
  const photos = huntMemories(camp, hunt, settleHunt(camp, hunt))
  const trophy = photos.find((p) => p.scene === "part")
  expect(trophy.file).toBe("thunderhorn-part")
  expect(trophy.taken).toBeGreaterThan(1000)
  expect(trophy.taken).toBeLessThan(91000)
  expect(trophy.at).toBe(hunt.events.find((e) => e.type === "break").time)
  expect(photos.map((p) => p.scene)).toEqual(["part"])
  expect(camp.collected).toEqual(["thunderhorn/part"])
  expect(huntMemories(camp, hunt, settleHunt(camp, hunt))).toEqual([])
  const receipt = settleHunt(camp, hunt)
  huntMemories(camp, hunt, receipt)
  expect(receipt.mood).toBe("practice")
  expect(dailyMemory(camp, hunt.returns + 60000)).toBe("practice")
  expect(dailyMemory(camp, hunt.returns + 86400000)).toBe("dream")
  expect(dailyMemory(camp, hunt.returns + 86400001)).toBeUndefined()
})

test("retired targets can return without unlocking a beast or requesting missing illustrations", () => {
  for (const target of [3, 4]) {
    const camp = newCamp()
    const trip = { version: 8, events: [], target, id: "old", result: "won", part: true, anecdote: "stars" }
    expect(recordedSpecies(trip).archived).toBe(true)
    expect(packLetter(camp, trip)).toBeUndefined()
    camp.active = { letter: { ...trip, date: 1500 } }
    deliverLetter(camp, {}, 1600)
    expect(camp.active.letter).toBeUndefined()
    expect(camp.unreadMail).toBeUndefined()
    const receipt = settleHunt(camp, trip)
    expect(huntMemories(camp, trip, receipt)).toEqual([])
    expect(camp.cleared).toEqual([])
    expect(camp.materials).toEqual({})
    expect(camp.active).toBeNull()
  }
})

test("only explicit departures start hunts and each arrival settles exactly once", async () => {
  const camp = newCamp()
  const archive = journal()
  await advance(camp, archive, 1000)
  expect(archive.replays.size).toBe(0)
  const first = depart(camp, archive, 1000)
  expect(depart(camp, archive, 2000)).toBeUndefined()
  await advance(camp, archive, first.returns - 1)
  expect(archive.hunts.size).toBe(0)
  await advance(camp, archive, first.returns)
  await advance(camp, archive, first.returns + 86400000)
  expect(archive.hunts.size).toBe(1)
  expect(archive.replays.size).toBe(1)
  expect(camp.active).toBeNull()
  expect(camp.latest).toBe(first.id)
  expect(camp.cleared).toEqual([0])
  expect(camp.shards).toBe(2)
  expect(camp.materials.thunderhorn).toBe(1)
  expect(camp.clothes).toContain("horn")
  expect(archive.postcards.get(first.id + "/part").at).toBe(first.events.find((e) => e.type === "break").time)
  expect(archive.hunts.get(first.id).moments.some((e) => e.type === "phase")).toBe(true)
  const next = depart(camp, archive, first.returns + 86400001)
  expect(next.seed).not.toBe(first.seed)
  expect(next.id).not.toBe(first.id)
})

test("the actual AI outcome determines whether the first field is cleared", async () => {
  const camp = newCamp()
  const archive = journal()
  camp.loadout = ["A2", "A5", "D2", "D4", "T4", "E3"]
  const tape = depart(camp, archive, 0)
  expect(tape.result).toBe("lost")
  await advance(camp, archive, tape.returns)
  expect(camp.cleared).toEqual([])
  expect(camp.shards).toBe(1)
  expect(archive.hunts.get(tape.id).result).toBe("lost")
  expect(archive.postcards.has(tape.id + "/summit")).toBe(false)
})

test("only the turtle follows its sweep with a backswing", () => {
  for (const target of huntSpecies.keys()) {
    const duel = monster(target)
    duel.boss.move = "sweep"
    phase(duel, "active", 0.1)
    updateBoss(duel, 0.11)
    expect(duel.boss.stage).toBe(target === 1 ? "backswing" : "recover")
  }
})

test("field encounters and combat prints keep separate timing and collection rules", () => {
  const camp = newCamp()
  const hunt = {
    ...depart(camp, journal(), 1000),
    id: "trip",
    returns: 12000,
    battleAt: 2000,
    battleSpan: 8,
    relic: "thunderhorn",
    rank: 3,
  }
  hunt.anecdote = "whale"
  const receipt = settleHunt(camp, hunt)
  const photos = huntMemories(camp, hunt, receipt)
  const night = photos.find((p) => p.scene === "whale")
  expect(night.rank).toBe("rare")
  expect(receipt).not.toHaveProperty("rank")
  expect(photos.every((photo) => !("level" in photo))).toBe(true)
  expect(night.at).toBeUndefined()
  expect(night.date).toBe(hunt.returns)
  expect(receipt.prints).toBe(photos.length)
  expect(photos.every((p) => p.hunt === hunt.id)).toBe(true)
})

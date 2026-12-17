import { desktopClips } from "./stage/expedition.js"
import { huntSkills, huntSpecies, huntSwordForms, recordedSpecies } from "./game/battle/catalog.js"
import { pilot } from "./game/battle/decisions.js"
import { TidalHunt } from "./game/battle/duel.js"
import { huntDepth, huntFishRadius, huntMoveBody } from "./game/battle/field.js"
import { updateFish } from "./game/battle/hunter.js"
import { phase, strike } from "./game/battle/impact.js"
import { updateBoss } from "./game/battle/monster.js"
import { canEquip, forgeRelic } from "./game/build/loadout.js"
import { accrue } from "./game/build/training.js"
import { newCamp, upgradeHuntCamp } from "./game/expedition/camp.js"
import { recordHunt } from "./game/expedition/departure.js"
import { advance } from "./game/expedition/journey.js"
import { battleCue, expeditionState } from "./game/expedition/stage.js"
import { settleHunt } from "./game/expedition/settlement.js"
import { huntMemories, dailyMemory, collectibleScenes } from "./game/memory/experience.js"
import { deliverLetter } from "./game/memory/mail.js"
import { packLetter, nextRoadsideScene, historicLetters } from "./game/memory/postcards.js"
import { recordedFrame } from "./game/replay/frames.js"
import { simulate } from "./game/replay/recording.js"
import { compareBuilds } from "./game/training/comparison.js"

import { report } from "./game/replay/report.js"
import { expect, test } from "bun:test"

const gap = (fish, boss, target) =>
  Math.hypot(fish.x - boss.x, (fish.y - boss.y) / huntDepth) - huntSpecies[target].radius - huntFishRadius

test("desktop phases follow the live recording and keep the outfit packed at departure", () => {
  const trip = recordHunt({ ...newCamp(), outfit: "horn" }, 1_000)
  const state = (now) => expeditionState(trip, "moss", now)
  expect(state(trip.started)).toMatchObject({
    phase: "outbound",
    walking: true,
    left: false,
    trip: trip.id,
    outfit: "horn",
  })
  expect(state(trip.battleAt).phase).toBe("battle")
  expect(state(trip.battleAt + 60_000).phase).toBe("battle")
  expect(state(trip.returns - 1)).toMatchObject({ phase: "returning", walking: true, left: true })
  expect(expeditionState(undefined, "moss", trip.returns)).toMatchObject({
    phase: "home",
    trip: "",
    walking: false,
    outfit: "moss",
  })
})

test("each battle action selects a complete desktop animation independent of replay frames", () => {
  const events = Object.keys(huntSkills)
    .filter((action) => action !== "stagger")
    .map((action) => ({ action, left: true }))
  const forms = events.map((_, index) => battleCue({ events }, index))
  for (const cue of forms) {
    expect(cue.left).toBe(true)
    expect(desktopClips[cue.form].frames.length).toBeGreaterThan(1)
  }
  expect(new Set(forms.map((cue) => cue.form))).toEqual(
    new Set(["slash", "charge", "dodge", "guard", "leap", "bubble", "plush"]),
  )
})

test("a second unblocked Thunderhorn ram carries the hunter only while the horn is intact", () => {
  const tape = simulate(newCamp(), 1)
  const hits = tape.events.flatMap((event, i) => (event.hit === "hurt" && event.move === "ram" ? [i] : []))
  expect(battleCue(tape, hits[0])?.form).toBe("airborne")
  expect(battleCue(tape, hits[1])?.form).toBe("cling")
  const broken = { ...tape, frames: tape.frames.map((frame) => ({ ...frame, boss: { ...frame.boss, broken: true } })) }
  expect(battleCue(broken, hits[1])?.form).toBe("airborne")
  tape.events[hits[1]].stagger = false
  expect(battleCue(tape, hits[1])).toBeUndefined()
})

test("the first three routes mail illustrated stories before returning, even on a lost hunt", async () => {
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

test("the last two routes keep night cards but skip new and pending illustrated letters", () => {
  for (const target of [3, 4]) {
    const camp = newCamp()
    const trip = { id: "outing", version: 7, target, started: 100, battleAt: 2100 }
    expect(packLetter(camp, trip)).toBeUndefined()
    expect(collectibleScenes(huntSpecies[target], target)).toEqual([target === 3 ? "stars" : "whale"])
    camp.active = { letter: { ...trip, date: 1500 } }
    deliverLetter(camp, {}, 1600)
    expect(camp.active.letter).toBeUndefined()
    expect(camp.unreadMail).toBeUndefined()
  }
})

test("historical prints skip retired illustrations and keep original dates and distinct identities", () => {
  const old = { id: "archive", version: 3, date: 1200, target: 1, photos: [{ at: 1 }, { at: 2 }] }
  expect(historicLetters(old)).toEqual([])
  const newer = { ...old, version: 4, photos: [{ scene: "part" }, { scene: "summit" }] }
  expect(historicLetters(newer).map((p) => [p.id, p.date, p.file])).toEqual([
    ["archive/0", 1200, "mossshell-part"],
    ["archive/1", 1200, "mossshell-summit"],
  ])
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

test("a head-on slip rounds the dragon's flank while keeping both bodies apart", () => {
  const hunt = new TidalHunt(newCamp())
  Object.assign(hunt.boss, { x: 400, y: 200 })
  Object.assign(hunt.fish, { x: 322, y: 200 })
  let nearest = Infinity,
    back = hunt.fish.y
  for (let tick = 0; tick < 26; tick++) {
    updateFish(hunt, 1 / 60, { x: 1, y: 0, action: "slip" })
    nearest = Math.min(nearest, gap(hunt.fish, hunt.boss, 0))
    back = Math.min(back, hunt.fish.y)
  }
  expect(nearest).toBeGreaterThan(-1e-7)
  expect(back).toBeLessThan(hunt.boss.y - 25)
  expect(hunt.fish.x).toBeGreaterThan(hunt.boss.x)
})

test("replay interpolation follows the outside of a body and preserves old recordings", () => {
  const reach = huntSpecies[0].radius + huntFishRadius
  const boss = { x: 400, y: 200 }
  const frames = [0, Math.PI / 3].map((angle, i) => ({
    time: i / 12,
    boss,
    fish: { x: boss.x + Math.cos(angle) * reach, y: boss.y + Math.sin(angle) * reach * huntDepth },
  }))
  const hunt = { version: 2, duration: 1 / 12, target: 0, frames }
  const frame = recordedFrame(hunt, 1 / 24)
  expect(gap(frame.fish, frame.boss, 0)).toBeCloseTo(0, 8)
  const legacy = recordedFrame({ ...hunt, version: 1 }, 1 / 24)
  expect(legacy.fish.x).toBe((frames[0].fish.x + frames[1].fish.x) / 2)
  expect(recordedFrame(hunt, hunt.duration).fish).toEqual(frames[1].fish)
})

test("each sword commits its damage once, on the authored contact frame", () => {
  for (const [name, form] of Object.entries(huntSwordForms)) {
    const hunt = new TidalHunt(newCamp())
    hunt.fish.x = hunt.boss.x - 80
    hunt.fish.y = hunt.boss.y
    for (let tick = 0; tick < form.frames * 2; tick++) {
      updateFish(hunt, 1 / 60, { x: 0, y: 0, action: tick === 0 ? name : "" })
      if (hunt.fish.age < form.impact / 30) expect(hunt.boss.hp).toBe(huntSpecies[0].health)
    }
    expect(hunt.events.filter((event) => event.hit === name)).toHaveLength(1)
    expect(hunt.boss.hp).toBe(huntSpecies[0].health - form.damage)
  }
})

test("a guarded tail sweep powers the riposte and an airborne dodge lets the dive finish on schedule", () => {
  const hunt = new TidalHunt(newCamp())
  Object.assign(hunt.fish, { x: hunt.boss.x - 82, y: hunt.boss.y })
  Object.assign(hunt.boss, { angle: Math.PI, move: "sweep" })
  phase(hunt, "windup", 0.5)
  const response = pilot(hunt)
  expect(response.action).toBe("parry")
  for (let i = 0; i < 76; i++) {
    updateFish(hunt, 1 / 60, i === 0 ? response : { x: 0, y: 0, action: "" })
    updateBoss(hunt, 1 / 60)
  }
  expect(hunt.events.filter((e) => e.guard === "parry")).toHaveLength(1)
  expect(hunt.fish.hp).toBe(hunt.health)
  expect(hunt.events.some((e) => e.hit === "parry")).toBe(true)
  Object.assign(hunt.fish, { action: "vault", age: 0.8 })
  Object.assign(hunt.boss, { move: "dive", target: { x: hunt.fish.x, y: hunt.fish.y } })
  phase(hunt, "active", 0.2)
  updateBoss(hunt, 0.21)
  expect(hunt.fish.hp).toBe(hunt.health)
  expect(hunt.boss.stage).toBe("recover")
})

test("new archives seek at the declared sample rate with the equipped sword stance", () => {
  const frames = Array.from({ length: 4 }, (_, i) => ({
    time: i / 30,
    fish: { x: 120 + i, y: 100, action: "quick", age: i / 30 },
    boss: { x: 300, y: 100 },
  }))
  const hunt = { version: 3, frameRate: 30, duration: 0.1, gear: { finish: "sword" }, target: 0, frames }
  const frame = recordedFrame(hunt, 2 / 30)
  expect(frame.swordStance).toBe(true)
  expect(frame.fish.age).toBe(frames[2].fish.age)
  expect(recordedFrame(hunt, 0).fish.x).toBe(120)
})

test("seeking a saved approach keeps the same stride and excludes skill displacement", () => {
  const frames = [0, 8, 12, 41, 41].map((x, i) => ({
    time: i / 30,
    fish: { x: 100 + x, y: 100, age: 0, action: i === 2 ? "thrust" : "" },
    boss: { x: 500 - i, y: 160, stage: "stalk", age: i / 30 },
  }))
  const hunt = { version: 3, target: 0, frameRate: 30, duration: 4 / 30, frames }
  const approach = recordedFrame(hunt, 1.5 / 30)
  expect(approach.fish.walking).toBe(true)
  expect(approach.fish.stride).toBeCloseTo(10)
  expect(approach.boss.stride).toBeCloseTo(1.5)
  expect(recordedFrame(hunt, 2.5 / 30).fish.walking).toBe(false)
  const stopped = recordedFrame(hunt, 3.5 / 30)
  expect(stopped.fish.walking).toBe(false)
  expect(stopped.fish.stride).toBe(12)
  expect(recordedFrame(hunt, 1.5 / 30)).toEqual(approach)
})

test("camera framing stays fixed through closing distance, knockback, seeking and the final still", () => {
  const frames = [120, 410, 835].map((x, i) => ({
    time: i / 12,
    fish: { x, y: 150 },
    boss: { x: 60, y: 160, stage: "active" },
  }))
  const hunt = { version: 4, target: 0, frameRate: 12, duration: 2 / 12, frames }
  const view = recordedFrame(hunt, 0).view
  expect(view.width).toBeGreaterThan(775)
  expect(recordedFrame(hunt, 0.04).view).toEqual(view)
  expect(recordedFrame(hunt, hunt.duration).view).toEqual(view)
})

test("a rush interrupts the charged blade, a dodge build brings back a horn and the learned riposte clears the valley", () => {
  const camp = newCamp()
  function hunt() {
    let seed = 9901
    const duel = new TidalHunt(camp, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
    while (!duel.result) duel.step(1 / 60)
    return duel
  }
  const first = hunt()
  expect(first.result).toBe("lost")
  expect(first.events.some((e) => e.move === "ram" && e.interrupted === "charge")).toBe(true)
  Object.assign(camp.gear, { evade: "slip", finish: "counter", style: "careful" })
  const second = hunt()
  expect(second.result).toBe("lost")
  expect(second.events.filter((e) => e.part)).toHaveLength(1)
  const receipt = settleHunt(camp, {
    version: 4,
    target: 0,
    gear: { ...camp.gear },
    result: second.result,
    part: second.boss.broken,
    events: second.events,
  })
  expect(receipt.unlocked).toEqual(["pierce"])
  expect(camp.materials.thunderhorn).toBe(1)
  expect(camp.cleared).toEqual([])
  camp.vitality = 2
  camp.gear.finish = "pierce"
  const third = hunt()
  expect(third.result).toBe("won")
  settleHunt(camp, {
    version: 4,
    target: 0,
    gear: camp.gear,
    result: third.result,
    part: third.boss.broken,
    events: third.events,
  })
  expect(camp.cleared).toEqual([0])
  expect(camp.clothes).toContain("horn")
  expect(camp.skills).toEqual(["pierce"])
})

test("an old expedition can return after upgrading without unlocking the replacement roster", () => {
  const camp = upgradeHuntCamp({
    cleared: [0],
    target: 1,
    active: { id: "archived" },
    gear: { evade: "slip", finish: "sword", charm: "gills" },
    dew: 31,
  })
  const archive = { version: 3, target: 1, result: "won", gear: camp.gear, events: [] }
  expect(recordedSpecies(archive).id).toBe("reef")
  expect(camp.active.id).toBe("archived")
  settleHunt(camp, archive)
  expect(camp.legacyCleared).toEqual([0, 1])
  expect(camp.cleared).toEqual([])
  expect(camp.target).toBe(0)
  expect(camp.dew).toBe(31)
})

test("training cannot outgrow a horn or make a bad matchup automatic", () => {
  const camp = newCamp()
  camp.vitality = 60
  camp.technique = 60
  Object.assign(camp.gear, { evade: "slip", finish: "counter", style: "careful" })
  const duel = new TidalHunt(camp, () => 0.5)
  while (!duel.result) duel.step(1 / 60)
  expect(duel.result).toBe("won")
  expect(duel.boss.part).toBe(0)
  const marsh = new TidalHunt({ ...camp, target: 1, gear: newCamp().gear }, () => 0.2)
  while (!marsh.result) marsh.step(1 / 60)
  expect(marsh.result).toBe("lost")
})

test("secondary actions respect unlocks, duplicates and passive combinations", () => {
  const camp = newCamp()
  expect(canEquip(camp, "support", "sword")).toBe(false)
  expect(canEquip(camp, "link", "feather")).toBe(false)
  expect(canEquip(camp, "reserve", "shield")).toBe(true)
  Object.assign(camp.gear, { reserve: "shield", link: "burst", synergy: "chill", support: "counter" })
  const duel = new TidalHunt(camp)
  Object.assign(duel.boss, { move: "ram", angle: Math.PI, x: 330, y: 230 })
  phase(duel, "active", 0.3)
  updateFish(duel, 1 / 60, { action: "shield", x: 0, y: 0 })
  updateBoss(duel, 1 / 60)
  expect(duel.fish.hp).toBe(duel.health)
  phase(duel, "active", 0.3)
  updateBoss(duel, 1 / 60)
  strike(duel, 10, "blade")
  expect(duel.boss.hp).toBe(huntSpecies[0].health - 16)
  strike(duel, 10, "blade")
  strike(duel, 10, "blade")
  expect(duel.boss.slowUntil).toBeGreaterThan(duel.time)
})

test("Thunderhorn rests, recharges, discharges, and can be stunned by a wall", () => {
  const duel = new TidalHunt(newCamp())
  duel.boss.charge = 0
  updateBoss(duel, 0.01)
  expect(duel.boss.stage).toBe("fatigue")
  updateBoss(duel, 2)
  expect(duel.boss.stage).toBe("recharge")
  updateBoss(duel, 2.4)
  updateBoss(duel, 0.4)
  expect(duel.boss.move).toBe("surge")
  expect(duel.boss.charge).toBeGreaterThan(0)
  strike(duel, 90, "counter")
  expect(duel.boss.broken).toBe(true)
  expect(duel.boss.stage).toBe("down")
  Object.assign(duel.boss, { move: "ram", x: 54, angle: Math.PI })
  phase(duel, "active", 0.3)
  updateBoss(duel, 0.02)
  expect(duel.boss.stage).toBe("down")
  expect(duel.events.at(-1).phase).toBe("wall")
})

test("a failed hunt keeps the horn illustration and personality effects without replay snapshots", () => {
  const camp = newCamp()
  Object.assign(camp.gear, { evade: "slip", finish: "counter", style: "careful" })
  let seed = 9901
  const duel = new TidalHunt(camp, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  while (!duel.result) duel.step(1 / 60)
  const hunt = {
    version: 6,
    id: "horn",
    target: 0,
    gear: camp.gear,
    events: duel.events,
    part: duel.boss.broken,
    result: duel.result,
    duration: duel.time,
    battleAt: 1000,
    battleSpan: 90,
    frames: [{ fish: duel.fish }],
    returns: new Date(2026, 11, 13, 19).getTime(),
  }
  const photos = huntMemories(camp, hunt, settleHunt(camp, hunt))
  const trophy = photos.find((p) => p.scene === "part")
  expect(trophy.file).toBe("thunderhorn-part")
  expect(trophy.taken).toBeGreaterThan(1000)
  expect(trophy.taken).toBeLessThan(91000)
  expect(trophy.at).toBe(duel.events.find((e) => e.part).time)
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

test("a hunt without milestone artwork only adds a night card, even on a close first win", () => {
  const camp = newCamp()
  const hunt = {
    id: "shoals",
    version: 6,
    target: 3,
    gear: camp.gear,
    result: "won",
    hp: 100,
    frames: [{ fish: { hp: 1 } }],
    events: [{ part: true, time: 2 }, { perfect: true, dodge: 5 }, { miss: "hammer" }, { miss: "charge" }],
    part: true,
    duration: 12,
    returns: 12000,
    anecdote: "stars",
  }
  const receipt = settleHunt(camp, hunt)
  const photos = huntMemories(camp, hunt, receipt)
  expect(photos.map((p) => p.scene)).toEqual(["stars"])
  expect(camp.collected).toEqual(["lantern/stars"])
  expect(receipt).toMatchObject({ prints: 1, mood: "exhausted", discovery: true })
  expect(receipt.moments).toHaveLength(4)
})

test("one autonomous eight-hour hunt per local day, including reloads and a late check-in", async () => {
  const at = (day, hour) => new Date(2026, 11, day, hour).getTime()
  const records = new Map()
  const archive = {
    add(store, record) {
      const key = store + "/" + record.id
      expect(records.has(key)).toBe(false)
      records.set(key, record)
    },
    read: (store, id) => records.get(store + "/" + id),
  }
  const camp = newCamp()
  camp.cleared = [0]
  await advance(camp, archive, at(17, 9) - 1)
  expect(camp.active).toBeNull()
  const first = await advance(camp, archive, at(17, 9))
  expect(first.target).toBe(1)
  expect(first.started).toBe(at(17, 9))
  expect(first.returns).toBe(at(17, 17))
  camp.gear.finish = "spray"
  expect(first.gear.finish).toBe("sword")
  const saved = upgradeHuntCamp(structuredClone(camp))
  await advance(saved, archive, at(17, 17) - 1)
  expect(saved.active.id).toBe(first.id)
  await advance(saved, archive, at(17, 17))
  expect(saved.active).toBeNull()
  expect(saved.latest).toBe(first.id)
  const balance = saved.shards
  await advance(saved, archive, at(17, 23))
  await advance(saved, archive, at(18, 8))
  expect(saved.shards).toBe(balance)
  await advance(saved, archive, at(18, 19))
  expect(saved.active).toBeNull()
  expect(saved.latest).not.toBe(first.id)
  expect(archive.read("hunts", saved.latest).date).toBe(at(18, 17))
  expect([...records.keys()].filter((k) => k.startsWith("replays/"))).toHaveLength(2)
})

test("legacy queues are retired without dispatching twice on the migration day", async () => {
  const now = new Date(2026, 11, 17, 14).getTime()
  const camp = upgradeHuntCamp({
    ...newCamp(),
    lastDeparture: undefined,
    latest: "old",
    plan: [{}],
    itinerary: "short",
    nextOutingAt: now - 1,
  })
  expect(camp).not.toHaveProperty("plan")
  expect(camp).not.toHaveProperty("itinerary")
  await advance(camp, { read: () => ({ date: now - 5000 }) }, now)
  expect(camp.active).toBeNull()
  expect(camp.latest).toBe("old")
})

test("forging consumes parts and scales only on success, and changes the equipped hunter", () => {
  const camp = newCamp()
  camp.materials.mossshell = 4
  camp.shards = 2
  forgeRelic(camp, "mossshell")
  expect(camp.materials.mossshell).toBe(4)
  expect(camp.relic).toBe("none")
  camp.shards = 11
  forgeRelic(camp, "mossshell")
  forgeRelic(camp, "mossshell")
  expect(camp.shards).toBe(0)
  expect(camp.materials.mossshell).toBe(0)
  expect(new TidalHunt(camp).health).toBe(101)
})

test("breaking the extra routes' parts stops the chained attack", () => {
  for (const target of [3, 4]) {
    for (const broken of [true, false]) {
      const duel = new TidalHunt({ ...newCamp(), target })
      Object.assign(duel.boss, { move: target === 3 ? "breath" : "dive", broken })
      phase(duel, "active", 0.1)
      updateBoss(duel, 0.11)
      expect(duel.boss.stage).toBe(broken ? "recover" : "windup")
      if (!broken) expect(duel.boss.move).toBe(target === 3 ? "sweep" : "dive")
    }
  }
})

test("field encounters and combat prints keep separate timing and collection rules", () => {
  const camp = newCamp()
  const hunt = recordHunt(camp, 2000)
  hunt.anecdote = "whale"
  const receipt = settleHunt(camp, hunt)
  const photos = huntMemories(camp, hunt, receipt)
  const night = photos.find((p) => p.scene === "whale")
  expect(night.rank).toBe("rare")
  expect(night.at).toBeUndefined()
  expect(night.date).toBe(hunt.returns)
  expect(receipt.prints).toBe(photos.length)
  expect(photos.every((p) => p.hunt === hunt.id)).toBe(true)
})

test("counter waits for a real evasion and perfect timing refunds stamina", () => {
  const camp = newCamp()
  Object.assign(camp.gear, { finish: "counter", evade: "slip", link: "refund", style: "duelist" })
  const duel = new TidalHunt(camp)
  Object.assign(duel.boss, { move: "ram", angle: Math.PI, x: 335, y: 230 })
  phase(duel, "active", 0.2)
  updateFish(duel, 1 / 60, { action: "slip", x: 0, y: 1 })
  expect(pilot(duel).action).not.toBe("counter")
  updateBoss(duel, 1 / 60)
  expect(duel.fish.energy).toBe(84)
  expect(duel.events.at(-1).perfect).toBe(true)
  expect(pilot(duel).action).toBe("counter")
})

test("paired trials reproduce the saved seed without issuing expedition rewards", () => {
  const camp = newCamp()
  const tape = simulate(camp, 9901)
  const before = structuredClone(camp)
  const gear = { ...tape.gear, evade: "slip", finish: "counter", style: "careful" }
  const [base, trial] = compareBuilds(tape, gear, 10)
  expect(base.fights[0]).toEqual(tape)
  expect(base.fights.map((t) => t.seed)).toEqual(trial.fights.map((t) => t.seed))
  expect(new Set(base.fights.map((t) => t.seed)).size).toBe(10)
  const stats = report(tape)
  expect(stats.mistake.action).toBe("charge")
  expect(stats.mistake.move).toBe("ram")
  expect(stats.mistake.start).toBeCloseTo(0.9)
  expect(stats.mistake.end - stats.mistake.start).toBeCloseTo(1.15)
  expect(stats.lastHit.fallen).toBe(true)
  expect(stats.lastHit.energy).toBeGreaterThanOrEqual(0)
  expect(tape.duration).toBe(6.867)
  expect(tape.events.find((e) => e.interrupted)?.time).toBeCloseTo(2.05)
  expect(trial.fights[0].frames.at(-1).boss.hp).toBe(20)
  expect(trial.fights[0].events.find((e) => e.part)?.time).toBeCloseTo(6.6)
  const win = simulate({ ...camp, vitality: 2, gear: { ...gear, finish: "pierce" } }, 9901)
  expect([win.duration, win.frames.at(-1).fish.hp, win.hp]).toEqual([17.05, 59, 109])
  expect(camp).toEqual(before)
})

test("training counts awake time and ignores offline gaps", () => {
  const camp = { ...newCamp(), lastTick: 0, xp: 119 }
  accrue(camp, 3600000, 3600000)
  expect(camp.xp).toBe(119)
  accrue(camp, 3600000, 3660000)
  expect([camp.xp, camp.dew, camp.coins]).toEqual([120, 9, 4])
  accrue(camp, 3600000, 4000000)
  expect(camp.xp).toBe(120)
})

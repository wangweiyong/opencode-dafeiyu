import { expect, test } from "bun:test"
import timing from "../../art/odachi/timing.cjs"
import { attacks, counter, defense, effects, firstHunt, presets, skills, synergy, triggers } from "./catalog.js"
import { atlases, bladeContact } from "./cels.js"
import { direct } from "./director.js"
import { hunt } from "./hunt.js"
import { contact, effect, hunter, hurt, immune } from "./hunter.js"
import { advance, begin, life, monster, pose } from "./monster.js"
import { repertoire, sample } from "./repertoire.js"
import { rushTrail } from "./storm.js"

const equipped = presets[0].kit
const attacksSeen = ["arc", "drill", "kick", "lift", "twin"]

test("only source drawings are packed and held poses keep their original sockets", () => {
  for (const [who, sheet] of Object.entries(atlases)) {
    const keys = new Set(Object.values(timing[who]).flatMap((sequence) => sequence.map(([, key]) => key)))
    expect(new Set(sheet.names)).toEqual(keys)
    expect(sheet.atlas.length).toBe(keys.size)
    const poses = new Map()
    for (const [clip, sequence] of Object.entries(timing[who])) {
      const frames = sheet.frames[clip]
      expect(frames.length).toBe(sequence.at(-1)[0])
      for (const [t, key] of sequence.slice(0, -1)) expect(sheet.names[frames[t][0]]).toBe(key)
      const allowed = new Set(sequence.map(([, key]) => key))
      for (const frame of frames) {
        const key = sheet.names[frame[0]]
        expect(allowed.has(key)).toBe(true)
        if (poses.has(key)) expect(frame).toEqual(poses.get(key))
        poses.set(key, frame)
      }
    }
    expect(poses.size).toBe(keys.size)
  }
})

test("the action viewer covers each real clip, distinguishes examples and can seek every attack onset", () => {
  for (const [who, atlas] of Object.entries(atlases)) {
    const items = repertoire(who)
    expect(items.filter((item) => !item.example).map((item) => item.id)).toEqual(
      expect.arrayContaining(Object.keys(atlas.frames)),
    )
    if (who === "hero") {
      expect(items.filter((item) => item.example)).toHaveLength(10)
      expect(items.map((item) => item.id)).toEqual(expect.arrayContaining(Object.keys(skills)))
    }
    for (const item of items) {
      expect(item.hits.every(([on]) => item.points.includes(on))).toBe(true)
      expect(item.points.every((t) => t >= 0 && t < item.duration)).toBe(true)
      for (let t = 0; t < item.duration; t++) {
        const view = sample(item, t)
        expect(view.age).toBeLessThan(atlases[view.model.name].frames[view.clip].length)
        expect(view.model.scale).toBe(sample(item, t, true).model.scale)
      }
    }
  }
  const change = repertoire("bull").find((item) => item.id === "roar")
  expect(sample(change, 27).model.name).toBe("bull")
  expect(sample(change, 28).model.name).toBe("storm")
})

test("an interrupted hunter recoils, touches down and rises on the original stagger drawings", () => {
  const run = direct(hunt(equipped))
  const first = run.shots.findIndex((s) => s.p.move === "hurt")
  expect(first).toBeGreaterThan(0)
  const hurt = run.shots.slice(first, first + atlases.hero.frames.hurt.length - 1)
  expect([...new Set(hurt.map((s) => atlases.hero.names[s.hunter.index]))]).toEqual([
    "hunter8",
    "hunter9",
    "hunter10",
    "hunter0",
    "stance0",
  ])
  expect(hurt[4].hunter.y).toBeLessThan(hurt[4].hunter.floor)
  expect(hurt.slice(9).every(({ hunter }) => hunter.y === hunter.floor)).toBe(true)
})

test("each winning preset raises the sword on the plugin's smile and holds it through settlement", () => {
  const win = repertoire("hero").find((item) => item.id === "win")
  const poses = Array.from({ length: win.duration }, (_, t) => sample(win, t).model.index)
  expect([...new Set(poses.map((index) => atlases.hero.names[index]))]).toEqual(["hunter7", "hunter0", "hunter11"])
  for (const preset of presets) {
    const run = direct(hunt(preset.kit))
    const cues = run.cues.filter((e) => e.type === "cheer")
    expect(cues).toHaveLength(1)
    const at = cues[0].at
    expect(run.shots[at - 1].hunter.index).not.toBe(poses.at(-1))
    expect(run.shots.slice(at).every((s) => s.hunter.index === poses.at(-1) && s.hunter.y === s.hunter.floor)).toBe(
      true,
    )
    expect(run.shots.at(-1).celebration).toBeGreaterThan(28)
  }
})

test("a charge keeps its scale through braking, reversal and the follow-up", () => {
  for (const who of ["bull", "storm"]) {
    const sheet = atlases[who]
    const center = sample(
      repertoire(who).find((item) => item.id === "twin"),
      78,
    ).model
    expect(Math.abs(center.dx + center.w / 2)).toBeLessThan(4)
    // Compare occupied area on side views. A rearing horn changes the
    // bounding box, and the front view foreshortens the entire body.
    const sizes = [
      ["idle", 0],
      ["paw", 51],
      ["gallop", 5],
      ["gallop", 10],
      ["turn", 6],
      ["lift", 54],
      ["kick", 30],
    ].map(([clip, t]) => {
      const [index] = sheet.frames[clip][t]
      return Math.sqrt(
        sheet.outline[index].reduce((area, row) => area + row.reduce((sum, x, i) => sum + (i % 2 ? x : -x), 0), 0),
      )
    })
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(1.06)
  }
  expect(atlases.storm.frames.arc[0][0]).toBe(atlases.storm.frames.land.at(-1)[0])
  const result = hunt(equipped)
  const fight = direct(result).shots.slice(60, result.end)
  const scale = fight.map((s) => s.beast.scale * s.zoom)
  expect(new Set(fight.map((s) => s.beast.scale)).size).toBe(1)
  expect(Math.max(...scale) / Math.min(...scale)).toBeLessThan(1.02)
})
const pairs = (group) =>
  Object.keys(group).flatMap((a, i) =>
    Object.keys(group)
      .slice(i + 1)
      .map((b) => [a, b]),
  )

test("the loadout has six distinct slots and no implicit move", () => {
  let count = 0
  for (const a of pairs(attacks))
    for (const d of pairs(defense))
      for (const t of Object.keys(triggers))
        for (const e of Object.keys(effects)) {
          const p = hunter([...d, e, ...a, t])
          expect(p.blades).toEqual(a)
          expect(p.trigger).toBe(t)
          expect(p.effect).toBe(e)
          count++
        }
  expect(count).toBe(2250)
  expect(() => hunter(["A1", "A1", "D1", "D2", "T4", "E1"])).toThrow()
  expect(() => hunter(["A1", "A2", "D2", "D3", "T1", "T2"])).toThrow()
  expect(() => hunter(["A1", "A2", "D2", "D3", "T1", "E9"])).toThrow()
  expect(synergy(["A1", "A2", "D1", "D2", "T4", "E5"])).toContain("无法触发")
})

test("slots can be reordered without altering attacks, rolls or settlement", () => {
  const a = hunt(equipped)
  const b = hunt(equipped.toReversed())
  expect(b.events).toEqual(a.events)
  expect(b.frames.at(-1)).toEqual(a.frames.at(-1))
  expect(hunt(equipped, firstHunt + 7919).events).not.toEqual(a.events)
})

test("a real encounter covers the two phases, five advertised moves and broken circuit", () => {
  const a = hunt(equipped)
  const moves = a.events.filter((e) => e.type === "slam")
  const phase = a.events.find((e) => e.type === "phase")
  expect([...new Set(moves.map((e) => e.key))].sort()).toEqual(attacksSeen)
  expect(moves.filter((e) => ["arc", "drill"].includes(e.key)).every((e) => e.at > phase.at)).toBe(true)
  expect(a.frames[phase.at].b.hp).toBeLessThanOrEqual(life / 2)
  expect(a.frames[phase.at].b.phase).toBe(2)
  expect(a.frames[phase.at - 1].b.phase).toBe(1)
  expect(a.events.some((e) => e.type === "fizzle")).toBe(true)
  expect(a.events.some((e) => e.type === "slam" && e.shape === "hip")).toBe(false)
  expect(a.result).toBe("victory")
  expect(a.damage).toBe(life)
  const intact = hunt(presets[1].kit)
  expect(intact.events.some((e) => e.type === "slam" && e.shape === "hip")).toBe(true)
  expect(intact.events.some((e) => e.type === "fizzle")).toBe(false)
})

test("each charge carries past its target, respecting the end of the street", () => {
  for (const [target, travel, wall] of [
    [530, 405, false],
    [460, 462, false],
    [300, 496, false],
    [245, 496, true],
  ]) {
    const b = monster()
    const p = hunter(equipped)
    p.x = target
    const events = []
    const emit = (type) => events.push(type)
    begin(b, p, "twin", emit)
    for (; b.age < 78; b.age++) advance(b, p, () => 0.5, emit)
    expect(b.from - b.x).toBe(travel)
    expect(b.wall).toBe(wall)
    if (wall) continue
    for (; b.age < 130; b.age++) advance(b, p, () => 0.5, emit)
    expect(b.x - b.from).toBeGreaterThanOrEqual(405)
    expect(events).toEqual(["boss", "slam", "turn", "slam"])
  }
})

test("phase two shortens recovery and idle while keeping the contact drawings and damage", () => {
  const p = hunter(equipped)
  const emit = () => {}
  for (const move of attacksSeen) {
    const normal = monster()
    const storm = monster()
    storm.phase = 2
    begin(normal, p, move, emit)
    begin(storm, p, move, emit)
    expect(storm.duration).toBeLessThan(normal.duration)
    expect(storm.threats).toEqual(normal.threats)
    for (const hit of normal.threats) {
      for (const age of [hit.on, hit.off - 1]) {
        expect(pose({ ...storm, age })).toEqual(pose({ ...normal, age }))
      }
    }
    expect(pose({ ...storm, age: storm.duration - 1 })).toEqual(pose({ ...normal, age: normal.duration - 1 }))
    storm.age = storm.duration
    advance(storm, p, () => 0.99, emit)
    if (move === "twin") expect(storm.move).toBe("arc")
    else {
      expect(storm.move).toBe("idle")
      expect(storm.duration).toBe(10)
    }
  }
})

test("the camera stays level and reserves close-ups for evasions and launches", () => {
  const { shots, cues } = direct(hunt(equipped))
  expect(new Set(shots.map((s) => s.cy)).size).toBe(1)
  expect(new Set(shots.map((s) => s.zoom)).size).toBe(1)
  expect(shots.every((s, i) => !i || Math.abs((s.focus?.scale ?? 1) - (shots[i - 1].focus?.scale ?? 1)) < 0.075)).toBe(
    true,
  )
  const launch = cues.find((c) => c.type === "wound" && c.shape === "rush")
  const peak = shots[launch.at + 10]
  expect(peak.focus.kind).toBe("launch")
  expect(peak.p.air).toBeGreaterThan(45)
  expect(shots[launch.at + 31].focus).toBeUndefined()
  for (const cue of cues) {
    if (cue.type === "dodge") expect(shots[cue.at].focus.kind).toBe("evade")
    if (cue.type === "block" || (cue.type === "wound" && cue.shape === "rear"))
      expect(shots[cue.at].focus).toBeUndefined()
    if (cue.type === "tell") expect(shots[cue.at].b.lead).toBe(18)
  }
  expect(cues.filter((c) => c.type === "tell").length).toBeGreaterThan(10)
})

test("each charged pass leaves its own trail at the recorded hoof positions", () => {
  const run = direct(hunt(equipped))
  const charges = run.cues.filter((e) => e.type === "slam" && e.shape === "rush")
  const cold = charges.find((e) => run.shots[e.at].b.phase === 1)
  expect(rushTrail(run.shots, cold.at + 12, cold)).toBeUndefined()
  const [out, back] = charges.filter((e) => run.shots[e.at].b.phase === 2)
  const outward = rushTrail(run.shots, out.at + 12, out)
  expect(outward.from).toBe(run.shots[out.at - 1].beast.x)
  expect(outward.to).toBe(run.shots[out.at + 12].beast.x)
  expect(outward.to).toBeLessThan(outward.from)
  const t = back.at + 8
  const first = rushTrail(run.shots, t, out)
  const second = rushTrail(run.shots, t, back)
  expect(first.to).toBe(run.shots[out.at + 23].beast.x)
  expect(first.ground).toBe(run.shots[out.at].beast.floor)
  expect(first.age).toBeGreaterThan(0)
  expect(second.age).toBe(0)
  expect(second.to).toBeGreaterThan(second.from)
  expect(rushTrail(run.shots, t + 24, out)).toBeUndefined()
  expect(rushTrail(run.shots, out.at + 12, out)).toEqual(outward)
})

test("the AI can jump the low follow-up but not the first stab", () => {
  const h = hunt(["A5", "A6", "D1", "D2", "T1", "E1"], 2607552)
  const dodge = h.events.find((e) => e.type === "dodge" && e.attack === "drill" && e.key === "A6")
  const hits = h.events.filter((e) => e.type === "slam" && e.key === "drill" && e.at <= dodge.at)
  expect(hits.slice(-2).map((e) => e.shape)).toEqual(["front", "low"])
  expect(h.frames.slice(hits.at(-1).at, dodge.at + 1).every(({ p }) => immune(p, hits.at(-1)))).toBe(true)
})

test("part destruction cannot cancel an already telegraphed arc", () => {
  const p = hunter(equipped)
  const b = monster()
  b.phase = 2
  const events = []
  const emit = (type, data) => events.push({ type, ...data })
  begin(b, p, "arc", emit)
  b.part = 0
  b.age = 66
  advance(b, p, () => 0.5, emit)
  expect(events.at(-1).shape).toBe("hip")
  begin(b, p, "arc", emit)
  b.age = 66
  advance(b, p, () => 0.5, emit)
  expect(events.at(-1).type).toBe("fizzle")
  expect(b.threats.map((t) => t.shape)).toEqual(["head"])
})

test("all 20 modules execute through the same AI, only on the correct build", () => {
  const covered = new Set()
  const variants = presets.map((p) => p.kit).concat([["A1", "A3", "D1", "D3", "T2", "E1"]])
  for (const kit of variants) {
    const h = hunt(kit)
    for (const e of h.events) {
      if (!["action", "brace", "proc"].includes(e.type)) continue
      expect(kit).toContain(e.key)
      covered.add(e.key)
      if (e.type !== "proc") continue
      expect(kit).toContain(e.trigger)
      covered.add(e.trigger)
    }
    for (const e of h.events.filter((e) => e.type === "cut")) {
      const { p, b } = h.frames[e.at]
      const move = attacks[e.key] ?? counter
      const [on, base] = move.hits[e.index]
      expect(p.age).toBeGreaterThanOrEqual(on)
      expect(p.age).toBeLessThan(on + 4)
      expect(contact(p, b, move)).toBe(true)
      expect(e.amount).toBe(Math.round(base * (e.boost ? 1.35 : 1)))
    }
    expect(h.frames.every((f) => f.p.stamina >= 0 && f.p.stamina <= 85 && f.b.part >= 0 && f.b.part <= 100)).toBe(true)
  }
  expect([...covered].sort()).toEqual(Object.keys(skills).sort())
})

test("defense windows and on-hit effects are bounded", () => {
  const p = hunter(equipped)
  p.cooldown.D1 = 81
  p.cooldown.D3 = 12
  const procs = []
  effect(p, "T1", (...args) => procs.push(args))
  expect(p.cooldown).toEqual({ D1: 48, D2: 0, D3: 0, D4: 0 })
  p.move = "E4"
  effect(p, "T1", (...args) => procs.push(args))
  expect(procs).toHaveLength(1)
  expect(immune({ move: "D1", age: 2 }, { shape: "rush" })).toBe(false)
  expect(immune({ move: "D1", age: 3 }, { shape: "rush" })).toBe(true)
  expect(immune({ move: "D1", age: 17 }, { shape: "rush" })).toBe(false)
  expect(immune({ move: "A6", age: 23 }, { shape: "low" })).toBe(true)
  expect(immune({ move: "A6", age: 23 }, { shape: "front" })).toBe(false)
  p.move = "A4"
  p.poise = true
  hurt(p, 18, -1)
  expect(p.hp).toBe(67)
  expect(p.move).toBe("A4")
})

test("a descending slash can pass under both raised hooves without dealing damage", () => {
  const h = hunt(["A2", "A6", "D2", "D4", "T5", "E1"], 2607962)
  const first = h.frames.findIndex(
    ({ p, b }) => p.move === "A6" && p.age === attacks.A6.hits[0][0] && b.move === "kick" && b.age === 35,
  )
  expect(first).toBeGreaterThan(0)
  for (let i = first; i < first + 4; i++) {
    const { p, b } = h.frames[i]
    expect(contact(p, b, attacks.A6)).toBe(true)
    expect(bladeContact(p, b, h.frames.slice(i - 3, i))).toBeUndefined()
    expect(b.hp).toBe(h.frames[first - 1].b.hp)
  }
})

test("hit stop reuses a snapshot, and defeat never restarts the AI", () => {
  const h = hunt(["A2", "A5", "D2", "D4", "T4", "E3"])
  const first = h.events.find((e) => e.type === "cut")
  expect(h.frames[first.at]).toBe(h.frames[first.at + 1])
  expect(h.result).toBe("defeat")
  expect(h.frames.slice(h.end).every((f) => f.p.hp === 0 && f.p.move === "lost")).toBe(true)
  expect(h.events.some((e) => e.type === "proc")).toBe(false)
})

test("all skill clips cover their full duration and the main replay is seekable", () => {
  const hero = atlases.hero.frames
  for (const [key, a] of Object.entries({ ...attacks, ...defense, E4: counter })) {
    if (!a.duration) continue
    expect(hero[key].length).toBe(a.duration)
  }
  for (const sheet of Object.values(atlases)) {
    for (const frames of Object.values(sheet.frames)) {
      expect(frames.every(([index, ...pt]) => sheet.atlas[index] && pt.every(Number.isFinite))).toBe(true)
    }
  }
  const h = hunt(equipped)
  const { shots, cues } = direct(h)
  expect(shots).toHaveLength(h.frames.length)
  expect(cues.filter((c) => c.type === "cut").every((c) => c.spark && Number.isFinite(c.spark.x + c.spark.y))).toBe(
    true,
  )
  expect(shots.every((s, i) => !i || Math.abs(s.cx - shots[i - 1].cx) <= 8.01)).toBe(true)
  expect(cues.every((e, i) => e.at < shots.length && (!i || e.at >= cues[i - 1].at))).toBe(true)
  expect(shots.every((s) => s.zoom > 0 && 450 + (s.beast.y + s.beast.dy * s.beast.scale - s.cy) * s.zoom >= 90)).toBe(
    true,
  )
  expect(shots.every((s) => 450 + (Math.max(s.hunter.floor, s.beast.floor) - s.cy) * s.zoom < 845)).toBe(true)
})

import { expect, setSystemTime, test } from "bun:test"
import { activity, transcript } from "./chat/messages.js"
import { transition } from "./stage/drag.js"
import { napClock, transitionPet } from "./stage/animation.js"
import { companionClock, minute } from "./desktop/clock"
import { dockingEdge, perchBounds, placePet } from "./desktop/layout"

const newestFirst = [
  { type: "idle", outcome: "succeeded", time: { created: 10000 } },
  {
    type: "assistant",
    content: [
      { type: "reasoning", text: "internal" },
      { type: "text", text: "Hello " },
      { type: "text", text: "there" },
    ],
  },
  { type: "user", text: "Read this", files: [{ name: "notes.txt" }] },
]

test("both lower corners keep the compact pet anchored with the chat inside the monitor", () => {
  const area = { x: -1440, y: -100, width: 1440, height: 860 }

  for (const x of [-1600, -15]) {
    const closed = placePet({ x, y: 900 }, area, "closed")
    const open = placePet(closed.bounds, area, "auto")
    expect(open.bounds).toEqual(closed.bounds)
    expect(open.bounds.y + open.bounds.height).toBe(760)
    expect(open.side).toBe(x === -1600 ? "right" : "left")
    expect(closed.bounds.width).toBe(176)
    expect(closed.bounds.height).toBe(176)
    expect(open.panel?.x).toBe(x === -1600 ? -1440 + 176 + 6 : -176 - 6 - 440)
    expect(open.panel?.y).toBe(304)
    expect(placePet(open.bounds, area, "closed")).toEqual(closed)
  }
})

test("open chooses the wider side, stays there while dragging, and flips when space runs out", () => {
  const area = { x: 0, y: 0, width: 1280, height: 800 }
  const first = placePet({ x: 400, y: 250 }, area, "auto")
  expect(first.side).toBe("right")
  expect(first.panel?.y).toBe(110)
  const middle = placePet({ x: 600, y: 250 }, area, first.side)
  expect(middle.side).toBe("right")
  const edge = placePet({ x: 1000, y: 0 }, area, middle.side)
  expect(edge.side).toBe("left")
  expect(edge.panel?.y).toBe(0)
})

test("the side panel shrinks to fit a narrow work area and stays on screen", () => {
  const point = { x: 0, y: 20 }
  const narrow = placePet(point, { x: 0, y: 0, width: 500, height: 240 }, "auto")
  expect(narrow.panel).toEqual({ x: 182, y: 0, width: 318, height: 240 })
  const tiny = placePet(point, { x: 0, y: 0, width: 200, height: 170 }, "auto")
  expect(tiny.panel).toEqual({ x: 0, y: 0, width: 200, height: 170 })
})

test("sleep needs 45 uninterrupted seconds at home, including after a chain of expeditions", () => {
  const clock = napClock(0)
  expect(clock.remaining(44_999)).toBe(1)
  expect(clock.remaining(45_000)).toBe(0)
  expect(clock.expedition(true, 45_001)).toBe(true)
  clock.reset(46_000)
  expect(clock.remaining(100_000)).toBeUndefined()
  expect(clock.expedition(true, 110_000)).toBe(false)
  expect(clock.remaining(200_000)).toBeUndefined()
  expect(clock.expedition(false, 200_000)).toBe(true)
  expect(clock.expedition(false, 240_000)).toBe(false)
  expect(clock.remaining(244_999)).toBe(1)
  expect(clock.remaining(245_000)).toBe(0)
  clock.reset(260_000)
  expect(clock.remaining(260_000)).toBe(45_000)
})

test("idle can nap between refreshes and a fresh request supersedes the nap before it starts", () => {
  const idle = { type: "playing", pose: "idle", clip: "idle" }
  expect(transitionPet(idle, { type: "end", clip: "idle" })).toBe(idle)
  const sleepy = transitionPet(idle, { type: "sleep" })
  expect(sleepy).toEqual({ type: "turning", pose: "idle", clip: "idle", next: "nap" })
  const nap = transitionPet(sleepy, { type: "swap" })
  expect(transitionPet(nap, { type: "status", pose: "idle" })).toBe(nap)
  const working = transitionPet(sleepy, { type: "status", pose: "working" })
  expect(transitionPet(working, { type: "swap" })).toEqual({ type: "playing", pose: "working", clip: "working" })
})

test("approaching during the dip into a nap cancels the pending sleep frame", () => {
  const idle = { type: "playing", pose: "idle", clip: "idle" }
  const sleepy = transitionPet(idle, { type: "sleep" })
  const awake = transitionPet(sleepy, { type: "wake" })
  expect(awake).toEqual(idle)
  expect(transitionPet(awake, { type: "swap" })).toBe(awake)
})

test("a quiet pet can sleep and wake with motion reduced, while a working pet stays alert", () => {
  const idle = { type: "playing", pose: "idle", clip: "idle" }
  const nap = transitionPet(idle, { type: "sleep", still: true })
  expect(nap).toEqual({ ...idle, clip: "nap" })
  expect(transitionPet(nap, { type: "wake", still: true })).toEqual(idle)
  const greeting = transitionPet(nap, { type: "greet", still: true })
  expect(greeting).toEqual({ ...idle, clip: "greet" })
  expect(transitionPet(greeting, { type: "end", clip: "greet", still: true })).toEqual(idle)
  const working = transitionPet(nap, { type: "status", pose: "working", still: true })
  expect(transitionPet(working, { type: "sleep", still: true })).toBe(working)
})

test("approval preempts a tool transition and a late greeting cannot displace it", () => {
  const tool = { type: "turning", pose: "tool", clip: "working", next: "tool" }
  const approval = transitionPet(tool, { type: "status", pose: "approval" })
  expect(approval).toEqual({ type: "playing", pose: "approval", clip: "approval" })
  expect(transitionPet(approval, { type: "swap" })).toBe(approval)
  expect(transitionPet(approval, { type: "end", clip: "greet" })).toBe(approval)
  expect(transitionPet(approval, { type: "greet" })).toBe(approval)
  expect(transitionPet(approval, { type: "status", pose: "done", still: true })).toEqual({
    type: "playing",
    pose: "done",
    clip: "done",
  })
})

test("renders public session messages in conversation order and shows only visible content", () => {
  expect(transcript(newestFirst)).toEqual([
    { author: "you", text: "Read this\nnotes.txt" },
    { author: "title", text: "Hello there" },
  ])
})

test("a small pointer wobble is a click, but dragging back to the grab point is still a drag", () => {
  const press = { type: "press", pointerId: 1, x: 120, y: 140, windowX: 60, windowY: 80 }
  const pressed = transition({ type: "idle" }, press)
  const release = { type: "release", pointerId: 1 }
  const near = transition(pressed, { type: "move", pointerId: 1, x: 122, y: 141 })

  expect(transition(near, release).type).toBe("idle")
  const dragged = transition(pressed, { type: "move", pointerId: 1, x: 114, y: 140 })
  const back = transition(dragged, { type: "move", pointerId: 1, x: 120, y: 140 })

  expect(transition(back, release).type).toBe("dragged")
  expect(transition(back, { type: "release", pointerId: 2 })).toBe(back)
  expect(transition(back, { type: "cancel", pointerId: 1 }).type).toBe("idle")
  expect(transition(transition(back, release), press).type).toBe("pressed")
})

test("a completion expires three seconds after the server timestamp, including after reconnect", () => {
  expect(activity(newestFirst, false, [], 10000)).toEqual({ pose: "done", until: 13000 })
  expect(activity(newestFirst, false, [], 12999)).toEqual({ pose: "done", until: 13000 })
  expect(activity(newestFirst, false, [], 13000)).toEqual({ pose: "idle" })
  expect(activity(newestFirst, true, [], 13001)).toEqual({ pose: "working" })
})

test("pending approvals take priority over running tools and failures retain their detail", () => {
  const tool = [{ type: "assistant", content: [{ type: "tool", name: "read", state: { status: "running" } }] }]
  const request = { id: "per_test", action: "read", resources: ["notes.txt"] }
  expect(activity(tool, true, [request], 10000)).toEqual({ pose: "approval", request })
  expect(activity(tool, true, [], 10000)).toEqual({ pose: "tool", detail: "read" })
  expect(activity([{ type: "idle", outcome: "failed", error: { message: "Unavailable" } }], false, [], 10000)).toEqual({
    pose: "error",
    detail: "Unavailable",
  })
})

test("dragging near either edge leaves exactly half a pet inside that monitor", () => {
  const area = { x: -1440, y: -80, width: 1440, height: 860 }
  for (const x of [-1440, -176]) {
    const full = placePet({ x, y: 300 }, area, "closed").bounds
    const edge = dockingEdge(full, area)!
    expect(edge).toBe(x === -1440 ? "left" : "right")
    expect(perchBounds(full, edge, true)).toEqual({ ...full, width: 88, x: x === -1440 ? x : -88 })
    expect(perchBounds(full, edge, false)).toEqual(full)
  }
  expect(dockingEdge(placePet({ x: -600, y: 900 }, area, "closed").bounds, area)).toBeUndefined()
})

test("an hour of awake time prompts once, deferring while busy and restarting after a break", () => {
  let now = new Date(2026, 11, 13, 10).getTime()
  setSystemTime(new Date(now))
  try {
    const clock = companionClock(60)
    const tick = (minutes: number) => {
      for (let i = 0; i < minutes; i++) {
        now += minute
        setSystemTime(new Date(now))
        clock.sample()
      }
    }
    tick(59)
    expect(clock.due).toBe(false)
    tick(1)
    expect(clock.take(true)).toBe(false)
    expect(clock.take(false)).toBe(true)
    expect(clock.take(false)).toBe(false)
    tick(59)
    clock.pause(true)
    tick(100)
    clock.pause(false)
    tick(1)
    expect(clock.due).toBe(false)
    clock.configure(30)
    tick(30)
    expect(clock.take(false)).toBe(true)
    clock.configure(0)
    tick(120)
    expect(clock.due).toBe(false)
  } finally {
    setSystemTime()
  }
})

test("night hours and long sleep gaps never trigger a catch-up reminder", () => {
  const start = new Date(2026, 11, 13, 22).getTime()
  setSystemTime(new Date(start))
  try {
    const clock = companionClock(30)
    for (let i = 1; i <= 30; i++) {
      setSystemTime(new Date(start + i * minute))
      expect(clock.sample()).toBe(minute)
    }
    expect(clock.take(false)).toBe(false)
    setSystemTime(new Date(start + 12 * 60 * minute))
    expect(clock.sample()).toBe(0)
    expect(clock.due).toBe(false)
  } finally {
    setSystemTime()
  }
})

import type { MainContext } from "@opencode/plugin/gui/main"
import { powerMonitor, type BrowserWindow, type MessagePortMain } from "electron"
import { Schema } from "effect"
import { companionClock, intervals, minute } from "./clock"

const Book = Schema.Struct({
  taps: Schema.Number,
  rounds: Schema.Number,
  time: Schema.Number,
  days: Schema.Number,
  lastDay: Schema.String,
  interval: Schema.Literals(intervals),
  notes: Schema.Array(Schema.Struct({ text: Schema.String, at: Schema.Number, hunt: Schema.optional(Schema.String) })),
})
export const NotebookAction = Schema.Union([
  Schema.Struct({ type: Schema.Literal("note"), text: Schema.String, hunt: Schema.optional(Schema.String) }),
  Schema.Struct({ type: Schema.Literal("interval"), value: Schema.Literals(intervals) }),
])

export function createNotebook(ctx: MainContext, pet: BrowserWindow, busy: () => Promise<boolean>, remind: () => void) {
  const store = ctx.storage.store("notebook", {
    schema: Book,
    initial: { taps: 0, rounds: 0, days: 0, lastDay: "", time: 0, interval: 60, notes: [] },
  })
  const clock = companionClock(store.value.interval)
  let port: MessagePortMain | undefined
  const pauses = new Set<"lock" | "sleep">()
  let checking = false

  function saveTime() {
    const time = clock.sample()
    const day = new Date().toDateString()
    if (pauses.size || (!time && day === store.value.lastDay)) return
    store.update((draft) => {
      draft.time += time
      if (draft.lastDay !== day) {
        draft.lastDay = day
        draft.days++
      }
    })
    publish()
  }
  async function checkBreak() {
    if (!clock.due || checking) return
    checking = true
    try {
      const working = await busy()
      if (!pet.isDestroyed() && clock.take(working)) remind()
    } finally {
      checking = false
    }
  }
  function pause(reason: "lock" | "sleep") {
    if (!pauses.size) saveTime()
    pauses.add(reason)
    clock.pause(true)
  }
  function resume(reason: "lock" | "sleep") {
    if (!pauses.delete(reason) || pauses.size) return
    clock.pause(false)
    saveTime()
  }
  const lock = () => pause("lock")
  const suspend = () => pause("sleep")
  const wake = () => resume("sleep")
  const unlock = () => resume("lock")
  powerMonitor.on("lock-screen", lock).on("suspend", suspend).on("resume", wake).on("unlock-screen", unlock)
  saveTime()
  const timer = setInterval(() => {
    saveTime()
    void checkBreak()
  }, minute)
  pet.once("closed", () => {
    clearInterval(timer)
    powerMonitor.off("lock-screen", lock).off("suspend", suspend).off("resume", wake).off("unlock-screen", unlock)
    saveTime()
  })

  return {
    checkBreak,
    count(key: "taps" | "rounds") {
      store.update((draft) => {
        draft[key]++
      })
      publish()
    },
    connect(channel: MessagePortMain) {
      port = channel
      port.once("close", () => {
        if (port === channel) port = undefined
      })
      publish()
    },
    receive(action: typeof NotebookAction.Type) {
      if (action.type === "interval") {
        saveTime()
        store.update((draft) => {
          draft.interval = action.value
        })
        clock.configure(action.value)
        publish()
        return
      }
      const text = action.text.trim()
      if (!text || text.length > 240) return
      store.update((draft) => {
        draft.notes.unshift({ text, at: Date.now(), hunt: action.hunt })
      })
      publish()
    },
  }
  function publish() {
    port?.postMessage({ type: "notebook", book: store.value })
  }
}

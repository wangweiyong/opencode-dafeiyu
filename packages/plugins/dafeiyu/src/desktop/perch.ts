import { screen, type BrowserWindow, type Point, type Rectangle } from "electron"
import { perchBounds, type Edge } from "./layout"

function near(point: Point, bounds: Rectangle) {
  return (
    point.x >= bounds.x - 22 &&
    point.x < bounds.x + bounds.width + 22 &&
    point.y >= bounds.y - 22 &&
    point.y < bounds.y + bounds.height + 22
  )
}

export function createPerch(
  win: BrowserWindow,
  bounds: () => Rectangle,
  notify: (edge: Edge | undefined, tucked: boolean, revision: number) => void,
) {
  let edge: Edge | undefined
  let revision = 0
  let tucked = false
  let held = false
  let lastNear = 0
  let timer: ReturnType<typeof setInterval> | undefined

  function paint() {
    // Keep the whole slide visible. Expand before a peek, crop only after the renderer settles.
    if (!tucked) win.setBounds(bounds())
    notify(edge, tucked, ++revision)
  }

  function check() {
    if (!edge) return
    const now = Date.now()
    if (held || near(screen.getCursorScreenPoint(), win.getBounds())) lastNear = now
    const next = now - lastNear >= 550
    if (next === tucked) return
    tucked = next
    paint()
  }

  win.once("closed", () => clearInterval(timer))
  return {
    get docked() {
      return !!edge
    },
    dock(next: Edge | undefined) {
      clearInterval(timer)
      edge = next
      tucked = false
      lastNear = Date.now()
      paint()
      if (edge) timer = setInterval(check, 100)
    },
    settled(finished: number) {
      if (edge && tucked && finished === revision) win.setBounds(perchBounds(bounds(), edge, true))
    },
    hold(value: boolean) {
      held = value
      check()
    },
  }
}

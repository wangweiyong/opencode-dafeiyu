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
  let clipped = false
  let held = false
  let lastNear = 0
  let timer: ReturnType<typeof setInterval> | undefined

  function paint() {
    // Resizing a transparent window can discard its compositor surface for a frame.
    // Keep the same bounds and release the input region before sliding back out.
    if (!tucked && clipped) {
      if (process.platform === "darwin") win.setIgnoreMouseEvents(false)
      else win.setShape([])
      clipped = false
    }
    notify(edge, tucked, ++revision)
  }

  function check() {
    if (!edge) return
    const now = Date.now()
    if (held || near(screen.getCursorScreenPoint(), perchBounds(bounds(), edge, clipped))) lastNear = now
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
      if (!edge || !tucked || clipped || finished !== revision) return
      const full = bounds()
      const visible = perchBounds(full, edge, true)
      // macOS has no window shapes. The proximity check restores input on approach.
      if (process.platform === "darwin") win.setIgnoreMouseEvents(true)
      else win.setShape([{ ...visible, x: visible.x - full.x, y: 0 }])
      clipped = true
    },
    hold(value: boolean) {
      held = value
      check()
    },
  }
}

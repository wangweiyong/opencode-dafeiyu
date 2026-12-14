import type { Point, Rectangle } from "electron"

type Side = "left" | "right"

export const petSize = 176

// All coordinates are desktop DIPs in the current monitor's work area.
export function placePet(point: Point, area: Rectangle, preferred: Side | "auto" | "closed") {
  const width = Math.min(petSize, area.width)
  const height = Math.min(petSize, area.height)
  const right = area.x + area.width
  const bottom = area.y + area.height

  const bounds = {
    x: clamp(point.x, area.x, right - width),
    y: clamp(point.y, area.y, bottom - height),
    width,
    height,
  }

  if (preferred === "closed") return { bounds, side: preferred, panel: undefined } as const

  const gap = 6
  const idealWidth = 440
  const room = { left: bounds.x - area.x - gap, right: right - bounds.x - width - gap }
  const wider = room.left > room.right ? "left" : "right"
  // Keep the open panel on its side while it fits, including small movements around the midpoint.
  const side =
    preferred !== "auto" && (room[preferred] >= idealWidth || room[wider] - room[preferred] < 24) ? preferred : wider
  const panelWidth = Math.min(idealWidth, area.width, Math.max(224, room[side]))
  const panelHeight = Math.min(456, area.height)

  const panel = {
    x: clamp(side === "left" ? bounds.x - gap - panelWidth : bounds.x + width + gap, area.x, right - panelWidth),
    y: clamp(bounds.y + (height - panelHeight) / 2, area.y, bottom - panelHeight),
    width: panelWidth,
    height: panelHeight,
  }

  return { bounds, side, panel }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)))
}

export type Edge = "left" | "right"

export function dockingEdge(bounds: Rectangle, area: Rectangle): Edge | undefined {
  if (area.width <= bounds.width) return
  if (bounds.x <= area.x + 12) return "left"
  if (bounds.x + bounds.width >= area.x + area.width - 12) return "right"
}

export function perchBounds(full: Rectangle, edge: Edge, tucked: boolean) {
  if (!tucked) return full
  const width = Math.ceil(full.width / 2)
  return { ...full, x: edge === "right" ? full.x + full.width - width : full.x, width }
}

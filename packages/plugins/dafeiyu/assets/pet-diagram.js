// The reader accepts ordinary Markdown as well as the reference skill's text/draw/steps records.
export function lessonParts(source) {
  const parts = []
  const lines = source.replaceAll("\r\n", "\n").split("\n")
  let prose = []
  const flush = () => {
    const text = prose.join("\n").trim()
    if (text) parts.push({ type: "text", text })
    prose = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/.exec(line)
    if (fence) {
      const start = i
      while (i + 1 < lines.length && !lines[i + 1].trim().startsWith(fence[1])) i++
      const content = lines.slice(start + 1, i + 1).join("\n").trim()
      if (i + 1 < lines.length) i++
      if (/^(svg|xml|html|)$/i.test(fence[2]) && /^<svg\b/i.test(content)) {
        flush()
        parts.push({ type: "diagram", svg: content })
        continue
      }
      if (/^jsonl?$/i.test(fence[2])) {
        const records = content.split("\n").filter(Boolean).map(viewRecord)
        if (records.length && records.every(Boolean)) {
          flush()
          parts.push(...records)
          continue
        }
      }
      prose.push(...lines.slice(start, i + 1))
      continue
    }
    if (/^\s*<svg\b/i.test(line)) {
      flush()
      const start = i
      while (i + 1 < lines.length && !/<\/svg>/i.test(lines[i])) i++
      parts.push({ type: "diagram", svg: lines.slice(start, i + 1).join("\n") })
      continue
    }
    const record = viewRecord(line)
    if (record) {
      flush()
      parts.push(record)
      continue
    }
    prose.push(line)
  }
  flush()
  return parts
}

function viewRecord(line) {
  if (!line.trimStart().startsWith("{")) return
  try {
    const value = JSON.parse(line)
    if (value?.t === "text" && typeof value.md === "string") return { type: "text", text: value.md }
    if (value?.t !== "view" || !["draw", "steps"].includes(value.kind) || typeof value.svg !== "string") return
    return {
      type: "diagram", svg: value.svg,
      title: typeof value.title === "string" ? value.title : "",
      alt: typeof value.alt === "string" ? value.alt : "",
      frames: Array.isArray(value.steps) ? value.steps.slice(0, 16).map((s) => typeof s?.say === "string" ? s.say : "") : [],
    }
  } catch {
    return
  }
}

const ns = "http://www.w3.org/2000/svg"
const elements = new Set("svg g title desc defs marker linearGradient radialGradient stop clipPath rect circle ellipse line polyline polygon path text tspan".split(" "))
const geometry = new Set("viewBox x y x1 x2 y1 y2 cx cy r rx ry fx fy dx dy d points width height refX refY markerWidth markerHeight markerUnits orient offset gradientUnits gradientTransform transform".split(" "))
const presentation = new Set("fill stroke color opacity fill-opacity stroke-opacity stroke-width stroke-linecap stroke-linejoin fill-rule stroke-dasharray stroke-dashoffset font-size font-weight text-anchor dominant-baseline alignment-baseline stop-color stop-opacity marker-start marker-mid marker-end clip-path".split(" "))
const textElements = new Set(["text", "tspan", "title", "desc"])

function readSVG(source) {
  if (source.length > 49152 || /<!DOCTYPE|<!ENTITY/i.test(source)) return
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml")
  const root = parsed.documentElement
  if (root.localName === "svg" && !parsed.querySelector("parsererror")) return root
}

export function lessonPassage(source) {
  return lessonParts(source).map((part) => {
    if (part.type === "text") return part.text
    const root = readSVG(part.svg)
    const labels = Array.from(root?.querySelectorAll("text") ?? [], (node) => node.textContent.trim())
    return [part.title || root?.querySelector("title")?.textContent, part.alt || root?.querySelector("desc")?.textContent, ...labels, ...(part.frames || [])].filter(Boolean).join("\n")
  }).filter(Boolean).join("\n\n")
}

// Rebuild only static drawing elements. Presentation may refer to definitions within this figure.
function copyShape(node, prefix) {
  if (!elements.has(node.tagName)) return
  const shape = document.createElementNS(ns, node.tagName)
  const setPaint = (key, value) => {
    if (!presentation.has(key)) return
    const reference = /^url\(#([\w.-]+)\)$/.exec(value)
    if (reference) shape.setAttribute(key, "url(#" + prefix + reference[1] + ")")
    else if (/^(?:var\(--[\w-]+\)|[\w#.,%+ -]+|rgba?\([\d.% ,/]+\)|hsla?\([\d.% ,/]+\))$/.test(value)) shape.setAttribute(key, value)
  }
  for (const attr of node.attributes) {
    const key = attr.name
    const value = attr.value.trim()
    if (key === "id" && /^[\w.-]+$/.test(value)) shape.id = prefix + value
    else if (key === "style") {
      for (const field of value.split(";")) {
        const [name, val] = field.split(":")
        if (val) setPaint(name.trim(), val.trim())
      }
    } else if (key === "data-step" || key === "data-say") {
      if (/^([1-9]\d?)(-[1-9]\d?)?$/.test(value)) shape.setAttribute(key, value)
    } else if (geometry.has(key)) shape.setAttribute(key, value)
    else setPaint(key, value)
  }
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && textElements.has(node.tagName)) shape.append(child.textContent)
    if (child.nodeType === Node.ELEMENT_NODE) {
      const copied = copyShape(child, prefix)
      if (copied) shape.append(copied)
    }
  }
  return shape
}

let sequence = 0
export function diagramFigure(part, labels) {
  const figure = document.createElement("figure")
  figure.className = "lesson-diagram"
  const root = readSVG(part.svg)
  const title = part.title || root?.querySelector("title")?.textContent || ""
  const alt = part.alt || root?.querySelector("desc")?.textContent || title
  const svg = root && root.querySelectorAll("*").length <= 900 && copyShape(root, "pet-figure-" + ++sequence + "-")
  const view = svg?.getAttribute?.("viewBox")?.trim().split(/[ ,]+/).map(Number)
  if (!svg || view?.length !== 4 || !view.every(Number.isFinite) || view[2] <= 0 || view[3] <= 0 ||
      !svg.querySelector("path,rect,line,circle,ellipse,polygon,polyline,text")) {
    figure.textContent = alt || labels.diagramUnavailable
    return figure
  }
  svg.removeAttribute("width")
  svg.removeAttribute("height")
  svg.setAttribute("role", "img")
  svg.setAttribute("aria-label", alt || labels.diagram)
  const canvas = document.createElement("div")
  canvas.className = "diagram-canvas"
  canvas.append(svg)
  figure.append(canvas)
  if (title) {
    const caption = document.createElement("figcaption")
    caption.textContent = title
    figure.prepend(caption)
  }
  const layers = Array.from(svg.querySelectorAll("[data-step],[data-say]"))
  const count = Math.min(16, Math.max(1, part.frames?.length || 0, ...layers.flatMap((layer) =>
    [layer.dataset.step, layer.dataset.say].filter(Boolean).flatMap((range) => range.split("-").map(Number)))))
  if (count < 2) return figure
  const nav = document.createElement("div")
  nav.className = "diagram-frames"
  const previous = document.createElement("button")
  const next = document.createElement("button")
  previous.type = next.type = "button"
  previous.textContent = labels.previousFrame
  next.textContent = labels.nextFrame
  const index = document.createElement("output")
  index.setAttribute("aria-live", "polite")
  let frame = 1
  function reveal(n) {
    frame = n
    for (const layer of layers) {
      const [from, until] = (layer.dataset.step || layer.dataset.say).split("-").map(Number)
      layer.classList.toggle("future-layer", frame < from || frame > (until ?? count))
      layer.classList.toggle("past-caption", !!layer.dataset.say && Number(layer.dataset.say) < frame)
    }
    index.textContent = frame + " / " + count
    index.setAttribute("aria-label", part.frames?.[frame - 1] || index.textContent)
    previous.disabled = frame === 1
    next.disabled = frame === count
  }
  previous.onclick = () => reveal(frame - 1)
  next.onclick = () => reveal(frame + 1)
  nav.append(previous, index, next)
  figure.append(nav)
  reveal(1)
  return figure
}

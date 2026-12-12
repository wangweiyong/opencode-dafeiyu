import { diagramFigure, lessonParts } from "./pet-diagram.js"

const $ = (id) => document.getElementById(id)
let course
let labels
let selected
let timer
let pending
let etag
let displayedBody

// Build text nodes for model output, including emphasis and code. Literal HTML stays text.
function inline(block, value) {
  for (const part of value.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)) {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = document.createElement("strong")
      strong.textContent = part.slice(2, -2)
      block.append(strong)
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const code = document.createElement("code")
      code.textContent = part.slice(1, -1)
      block.append(code)
    } else block.append(part)
  }
}

function body(text) {
  const fragment = document.createDocumentFragment()
  const lines = text.replaceAll("\r\n", "\n").split("\n")
  let i = 0
  while (i < lines.length) {
    const line = lines[i++]
    if (!line.trim()) continue
    if (/^\s*```/.test(line)) {
      const code = document.createElement("pre")
      const start = i
      while (i < lines.length && !/^\s*```/.test(lines[i])) i++
      code.textContent = lines.slice(start, i++).join("\n")
      fragment.append(code)
      continue
    }
    const block = document.createElement(/^#{1,6}\s/.test(line) ? "h3" : "p")
    let value = line.replace(/^#{1,6}\s+/, "")
    if (block.tagName === "P") {
      while (i < lines.length && lines[i].trim() && !/^\s*```|^#{1,6}\s/.test(lines[i])) value += "\n" + lines[i++]
    }
    inline(block, value)
    fragment.append(block)
  }
  return fragment
}

function draw(selectStep, scroll = false) {
  const i = Math.max(0, course.steps.findIndex((step) => step.id === selectStep))
  const step = course.steps[i]
  const changed = selected !== step.id || displayedBody !== step.text
  selected = step.id
  document.title = step.title + " · " + labels.reader
  $("brand").textContent = labels.reader
  $("topic").textContent = course.topic || course.steps[0].title
  $("outline-heading").textContent = labels.outline
  $("outline").replaceChildren(...course.steps.map((item, j) => {
    const li = document.createElement("li")
    const button = document.createElement("button")
    const number = document.createElement("span")
    number.textContent = String(j + 1)
    button.append(number, item.title)
    if (item.id === selected) button.setAttribute("aria-current", "step")
    button.onclick = () => draw(item.id, true)
    li.append(button)
    return li
  }))
  $("progress").textContent = labels.step.replace("{{number}}", String(i + 1)) + (step.last ? " · " + labels.last : "")
  $("chapter").textContent = step.title
  if (changed) {
    $("body").replaceChildren(...lessonParts(step.text).map((part) => part.type === "diagram" ? diagramFigure(part, labels) : body(part.text)))
    displayedBody = step.text
  }
  $("ask").textContent = labels.aside
  $("next").textContent = labels.next
  $("next").hidden = step.last || (i === course.steps.length - 1 && !course.next && !course.busy)
  $("next").disabled = i === course.steps.length - 1 && (!course.next || !!pending)
  $("reader").hidden = false
  $("status").textContent = course.error || (course.busy || pending ? labels.working : "")
  if (scroll) $("chapter").scrollIntoView({ block: "nearest" })
}

async function sync() {
  clearTimeout(timer)
  try {
    const response = await fetch("./state", { cache: "no-store", headers: etag ? { "If-None-Match": etag } : {} })
    if (response.status === 304) {
      timer = setTimeout(sync, document.hidden ? 4000 : 850)
      return
    }
    if (!response.ok) throw Error()
    const state = await response.json()
    labels = state.labels
    document.documentElement.lang = state.lang
    const tail = course?.steps.at(-1)?.id
    course = state.course
    etag = response.headers.get("etag")
    if (course.error || course.busy || course.steps.at(-1).id !== tail) pending = undefined
    draw(!selected || selected === tail ? course.steps.at(-1).id : selected)
    timer = setTimeout(sync, document.hidden ? 4000 : 850)
  } catch {
    pending = undefined
    $("reader").hidden = true
    $("next").disabled = $("ask").disabled = true
    $("status").textContent = labels?.readerClosed || document.title
  }
}

async function action(type, quote = "") {
  const step = selected
  if (type === "next") {
    if (pending) return
    pending = step
    $("next").disabled = true
    $("status").textContent = labels.working
  }
  try {
    const response = await fetch("./" + type, { method: "POST", body: JSON.stringify({ step, quote: quote.slice(0, 6500) }) })
    if (!response.ok) throw Error()
  } catch {
    pending = undefined
    $("status").textContent = labels.readerActionError
    $("next").disabled = !course.next
  }
}
$("next").onclick = () => {
  const i = course.steps.findIndex((step) => step.id === selected)
  if (i < course.steps.length - 1) return draw(course.steps[i + 1].id, true)
  void action("next")
}
$("ask").onpointerdown = (event) => event.preventDefault()
$("ask").onclick = () => {
  const selection = getSelection()
  const quote = selection && $("body").contains(selection.anchorNode) && $("body").contains(selection.focusNode)
    ? selection.toString().trim() : ""
  void action("ask", quote)
}
void sync()

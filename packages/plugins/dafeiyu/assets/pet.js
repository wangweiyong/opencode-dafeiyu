import { lessonPassage } from "./pet-diagram.js"
import { animatePet } from "./pet-animation.js"
import { activity, lessonCourses, transcript } from "./pet-state.js"
import { enablePetDrag } from "./pet-drag.js"

import { followupWindows, receiveFollowup } from "./pet-learning.js"

const aside = location.search === "?followup" ? await receiveFollowup() : undefined
const params = new URLSearchParams((aside ? window.opener.location : location).hash.slice(1))
const base = params.get("server")
const directory = params.get("directory")
const model = JSON.parse(params.get("model"))
const labels = JSON.parse(params.get("labels"))
const unavailableModel = model ? labels.modelUnavailable.replace("{{model}}", () => `${model.providerID}/${model.id}`) : labels.noModel
// Keep references to the same controls when their section moves into the side panel.
const elements = new Map(Array.from(document.querySelectorAll("[id]"), (node) => [node.id, node]))
const $ = (id) => elements.get(id)
const stage = $("stage")
if (!aside && new Date().getHours()>=5 && new Date().getHours()<12) {
  const wake=$("wake-pose")
  wake.hidden=false
  const still=params.get("motion")!=="full" && matchMedia("(prefers-reduced-motion: reduce)").matches
  const wakeup=wake.animate((still ? [2,2] : [0,1,2,2,3]).map((col,i)=>({
    backgroundPosition:col*100/3+"% 0%",translate:still ? "none" : ["0 55%","0 14%","0","0","0"][i],easing:"steps(1,end)",
  })),{duration:still ? 700 : 2250,fill:"both"})
  wakeup.onfinish=()=>{wake.hidden=true;wakeup.cancel()}
}
const petMenu = $("pet-menu")
const quitPet = $("quit-pet")
const chat = $("chat")
const input = $("input")
const files = []
const maxBytes = 20 * 1024 * 1024
const locationQuery = new URLSearchParams({ "location[directory]": directory })
const lifetime = new AbortController()
const branches = aside ? undefined : followupWindows(lifetime.signal, () => layoutPort?.postMessage({ type: "round" }))
let layoutPort
let panel
let expanded = false
let attention
let activeSession = false
let breakTimer
let huntMotion
const bubble = $("break-bubble")
function publishAttention() {
  if (!layoutPort) return
  const busy = activeSession || ["working", "tool", "approval"].includes(stage.className)
  const reveal = busy || expanded || petMenu.open || !bubble.hidden || !!huntMotion
  const key = [busy, reveal].join("/")
  if (attention === key) return
  attention = key
  layoutPort.postMessage({ type: "attention", busy, reveal })
}
function hideBreak() {
  clearTimeout(breakTimer)
  bubble.hidden = true
  publishAttention()
}
window.addEventListener("message", (event) => {
  if (panel && event.source === panel && event.origin === location.origin && event.data === "pet-panel-ready") {
    const doc = panel.document
    doc.documentElement.lang = document.documentElement.lang
    doc.title = labels.title
    doc.body.append(chat)
    chat.hidden = false
    bindDesktopInput(doc)
    // Let the styled controls paint before the first native reveal.
    panel.requestAnimationFrame(() => panel.requestAnimationFrame(() => layoutPort?.postMessage({ type: "panel-ready" })))
    return
  }
  if (event.source !== window || event.data !== "pet-window-port" || !event.ports[0]) return
  layoutPort?.close()
  layoutPort = event.ports[0]
  $("open-hunt").disabled = $("open-book").disabled = quitPet.disabled = false
  attention = undefined
  publishAttention()
  layoutPort.onmessage = ({ data }) => {
    if (data.type === "hunt-outfit") {
      stage.dataset.outfit=data.outfit
      return
    }
    if (data.type === "hunt-cue") {
      if (expanded || petMenu.open || ["working", "tool", "approval"].includes(stage.className)) return
      if (data.thought && bubble.hidden) {
        bubble.firstElementChild.textContent=data.thought
        bubble.hidden=false
        clearTimeout(breakTimer)
        breakTimer=setTimeout(hideBreak,5500)
      }
      const pose = $("hunt-pose")
      huntMotion?.cancel()
      pose.hidden = false
      pose.style.scale = data.left ? "-1 1" : "1"
      const still = params.get("motion") !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches
      huntMotion = animateHuntPose(pose,data.form,data.row,data.duration,still,"both")
      huntMotion.onfinish = () => {
        huntMotion.cancel()
        huntMotion = undefined
        pose.hidden = true
        publishAttention()
      }
      publishAttention()
      return
    }
    if (data.type === "perch") {
      document.documentElement.dataset.edge = data.edge
      document.documentElement.toggleAttribute("data-tucked", data.tucked)
      player.perch(data.edge, data.tucked)
      if (data.tucked) {
        const slides = $("companion").getAnimations()
        // Reduced motion may finish the tuck by canceling a transition. Main ignores superseded revisions.
        void Promise.allSettled(slides.map((slide) => slide.finished)).then(() => {
          layoutPort?.postMessage({ type: "perch-settled", revision: data.revision })
        })
      }
      return
    }
    if (data.type === "reminder") {
      bubble.firstElementChild.textContent = labels.breakMessage
      bubble.hidden = false
      publishAttention()
      clearTimeout(breakTimer)
      breakTimer = setTimeout(hideBreak, 30_000)
      return
    }
    if (data.type === "dismiss") {
      expanded = false
      publishAttention()
      stage.setAttribute("aria-expanded", "false")
      $("pet").dataset.side = "closed"
      return
    }
    if (data.type === "focus-input") {
      if (expanded) input.focus({ preventScroll: true })
      return
    }
    if (data.type === "reader-error") {
      notice(labels.readerActionError, true)
      return
    }
    if (data.type === "reader-next" || data.type === "reader-ask") {
      if (data.session !== sessionID) return
      const course = courses.find((course) => course.steps.some((step) => step.id === data.step))
      const step = course?.steps.find((step) => step.id === data.step)
      if (!step) return
      if (data.type === "reader-ask") {
        branches.open({ text: lessonPassage(step.text), lesson: { ...step, topic: course.topic } }, data.quote)
        return
      }
      if (course.next && course.steps.at(-1).id === step.id) void advance(course)
      return
    }
    $("pet").dataset.side = data.side
  }
  layoutPort.postMessage({ type: expanded ? "open" : "close" })
  publishReader()
  if (!chat.hidden) layoutPort.postMessage({ type: "panel-ready" })
}, { signal: lifetime.signal })
const player = animatePet($("pet-frame"), lifetime.signal, params.get("motion"))
let sessionID
let courses = []
const openedCourses = new Set()
let readerSnapshot
let history = []
let logSnapshot
let permission
let refreshTimer
let doneTimer
let refreshing = false
let dirty = false
let sending = false
let modelReady = false
let replying = false

function paint(next, detail, until) {
  clearTimeout(doneTimer)
  if (next === "done") doneTimer = window.setTimeout(() => paint("idle"), Math.max(0, until - Date.now()))
  $("chat-status").textContent = detail || labels[next]
  $("chat-status").hidden = !["working", "tool", "error", "approval", "offline"].includes(next)
  const pose = next === "opening" ? "idle" : next === "offline" ? "error" : next
  stage.className = pose
  player.show(pose)
  publishAttention()
}

function controls() {
  $("new-session").disabled = !sessionID || sending || replying
  $("send").disabled = !sessionID || !modelReady || sending || (!input.value.trim() && files.length === 0)
  $("allow").disabled = $("reject").disabled = replying
  $("attach").disabled = $("clear").disabled = sending
  input.readOnly = sending
  $("attachments").hidden = !files.length
  $("files").textContent = files.map((file) => file.name).join(", ")
}

function expand(open) {
  if (aside || open === expanded) return
  if (open && (!panel || panel.closed)) {
    panel = window.open(new URL("./pet-panel.html", location.href), "pet-chat")
    if (!panel) return
  }
  expanded = open
  publishAttention()
  stage.setAttribute("aria-expanded", String(open))
  layoutPort?.postMessage({ type: open ? "open" : "close" })
}

function notice(message, retry = false) {
  $("notice").textContent = message
  $("retry").hidden = !retry
}

function failed(error) {
  if (lifetime.signal.aborted) return
  paint("error")
  notice(error.message, true)
}

async function request(path, data) {
  const response = await fetch(base + path, {
    method: data === undefined ? "GET" : "POST",
    headers: data === undefined ? undefined : { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new Error(body?.message || response.statusText || String(response.status))
  }
  if (response.status !== 204) return response.json()
}

function publishReader() {
  if (!layoutPort || !sessionID || aside) return
  layoutPort.postMessage({ type: "reader-update", session: sessionID, courses })
  const course = courses.at(-1)
  if (!course || course.busy || !course.steps[0].text || openedCourses.has(course.id)) return
  openedCourses.add(course.id)
  layoutPort.postMessage({ type: "reader-open", id: course.id })
}

async function advance(course) {
  if (sending || !modelReady || !course.next) return
  const target = sessionID
  const step = course.steps.at(-1)
  sending = true
  course.next = false
  course.busy = true
  course.error = ""
  publishReader()
  controls()
  try {
    await request(`/api/session/${target}/prompt`, {
      id: step.id + "_next", text: labels.next, skills: [{ id: "pet-guided-learning" }],
      metadata: { pet: { continuedFrom: step.id } },
    })
    layoutPort?.postMessage({ type: "round" })
    scheduleRefresh()
  } catch (error) {
    if (sessionID === target) {
      course.busy = false
      course.next = true
      course.error = error.message
      publishReader()
      failed(error)
    }
  } finally {
    sending = false
    controls()
  }
}

function renderRow(log, item) {
  if (!aside && (item.continuedFrom || (item.lesson && !courses.some((course) => course.id === item.lesson.id)))) return []
  const doc = log.ownerDocument
  const row = doc.createElement("div")
  row.className = item.author === "you" ? "user-message" : "pet-message"
  const by = doc.createElement("span")
  by.className = "sr-only"
  by.textContent = labels[item.author]
  if (!item.lesson || aside) {
    row.append(by, doc.createTextNode(item.text))
    return [row]
  }
  const open = doc.createElement("button")
  open.type = "button"
  open.className = "reader-link"
  open.textContent = labels.openReader
  open.onclick = () => layoutPort?.postMessage({ type: "reader-open", id: item.lesson.id })
  row.append(by, doc.createTextNode(item.lesson.title), open)
  return [row]
}

async function lessonHistory(target, page) {
  // Keep the first step and its page URL when a long chat crosses an API page boundary.
  const messages = [...page.data]
  let cursor = page.cursor?.next
  while (cursor && sessionID === target) {
    const index = history.findIndex((item) => item.id === messages.at(-1)?.id)
    if (index >= 0) return messages.concat(history.slice(index + 1))
    const older = await request(`/api/session/${target}/message?limit=100&cursor=${encodeURIComponent(cursor)}`)
    messages.push(...older.data)
    cursor = older.cursor?.next
  }
  return messages
}

async function refresh() {
  if (!sessionID || refreshing) return
  refreshing = true
  const target = sessionID
  try {
    do {
      dirty = false
      const [messages, active, permissions] = await Promise.all([
        request(`/api/session/${target}/message?order=desc&limit=100`),
        request("/api/session/active"),
        request(`/api/session/${target}/permission`),
      ])
      if (sessionID !== target) return
      activeSession = Object.keys(active.data).length > 0
      const view = activity(messages.data, active.data[target], permissions.data, Date.now())
      const log = $("log")
      const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 5
      const full = aside ? messages.data : await lessonHistory(target, messages)
      if (sessionID !== target) return
      history = full
      const rows = transcript(full)
      const canAdvance = !active.data[target] && modelReady && !sending && !permissions.data.length
      if (!aside) {
        const error = view.pose === "error" ? view.detail || labels.error : view.pose === "approval" ? labels.approval : ""
        const updated = lessonCourses(rows, canAdvance, !!active.data[target], error)
        const snapshot = JSON.stringify(updated)
        if (snapshot !== readerSnapshot) {
          readerSnapshot = snapshot
          courses = updated
          publishReader()
        }
      }
      const snapshot = JSON.stringify(rows)
      if (snapshot !== logSnapshot) {
        logSnapshot = snapshot
        log.replaceChildren(...rows.flatMap((item) => renderRow(log, item)))
      }
      if (atBottom) log.scrollTop = log.scrollHeight
      permission = view.request
      $("permission").hidden = !permission
      if (permission) {
        $("resources").textContent = [permission.action, ...permission.resources, permission.message]
          .filter(Boolean)
          .join("\n")
      }
      paint(view.pose, view.detail, view.until)
    } while (dirty && !lifetime.signal.aborted)
  } catch (error) {
    if (sessionID === target) throw error
  } finally {
    refreshing = false
    if (sessionID !== target && !lifetime.signal.aborted) scheduleRefresh()
  }
}

function scheduleRefresh() {
  dirty = true
  if (refreshing || refreshTimer !== undefined) return
  refreshTimer = window.setTimeout(() => {
    refreshTimer = undefined
    void refresh().catch(failed)
  }, 100)
}

async function checkModel() {
  const result = await request(`/api/model/default?${locationQuery}`)
  modelReady = Boolean(model && result.data?.providerID === model.providerID && result.data.id === model.id)
  notice(modelReady ? "" : unavailableModel, !modelReady)
  controls()
}

async function connect() {
  $("retry").disabled = true
  try {
    if (!sessionID) {
      const created = await request("/api/session", {
        location: { directory },
        ...(model && { model }),
        ...(aside ? { id: "ses_pet_aside_" + aside.context.step, agent: "pet-followup" } : {}),
      })
      sessionID = created.data.id
    }
    await checkModel()
    await refresh()
  } finally {
    $("retry").disabled = false
  }
}

async function newSession() {
  if (chat.inert || $("new-session").disabled) return
  chat.inert = true
  try {
    const created = await request("/api/session", { location: { directory }, ...(model && { model }) })
    await request(`/api/session/${sessionID}/interrupt`, {})
    branches?.close(true)
    logSnapshot = undefined
    sessionID = created.data.id
    courses = []
    history = []
    openedCourses.clear()
    readerSnapshot = undefined
    publishReader()
    permission = undefined
    $("log").replaceChildren()
    $("permission").hidden = true
    $("resources").textContent = ""
    input.value = ""
    files.length = 0
    notice(modelReady ? "" : unavailableModel, !modelReady)
    paint("idle")
    controls()
    scheduleRefresh()
  } catch (error) {
    failed(error)
  } finally {
    chat.inert = false
    input.focus()
  }
}

function attach(list) {
  if (sending || !list?.length) return
  const added = Array.from(list)
  if ([...files, ...added].reduce((size, file) => size + file.size, 0) > maxBytes) {
    notice(labels.tooLarge)
    return
  }
  files.push(...added)
  controls()
}

function attachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, uri: reader.result })
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function submit(event) {
  event.preventDefault()
  if ($("send").disabled) return
  sending = true
  controls()
  notice("")
  paint("working")
  try {
    const question = input.value.trim()
    await request(`/api/session/${sessionID}/prompt`, {
      text: aside ? JSON.stringify({ topic: aside.context.topic, step: aside.context.title, passage: aside.context.text, selection: aside.context.selection, question }) : question,
      ...(aside ? { metadata: { pet: { question } } } : {}),
      files: await Promise.all(files.map(attachment)),
    })
    input.value = ""
    if (aside) {
      window.opener.postMessage({ type: "pet-aside-round", step: aside.context.step }, location.origin)
      saveAsideDraft()
    } else {
      layoutPort?.postMessage({ type: "round" })
    }
    files.length = 0
    scheduleRefresh()
  } catch (error) {
    failed(error)
  } finally {
    sending = false
    controls()
  }
}

async function reply(decision) {
  if (replying || !permission) return
  replying = true
  controls()
  try {
    await request(`/api/session/${sessionID}/permission/${permission.id}/reply`, { decision })
    $("permission").hidden = true
    scheduleRefresh()
  } catch (error) {
    failed(error)
    scheduleRefresh()
  } finally {
    replying = false
    controls()
  }
}

document.documentElement.lang = params.get("lang")
document.title = labels.title
chat.setAttribute("aria-label", labels.title)
$("chat-title").textContent = aside ? labels.asideTitle : labels.petName
$("empty-prompt").textContent = labels.emptyPrompt
$("empty-chat").hidden = Boolean(aside)
stage.setAttribute("aria-label", labels.toggle)
stage.title = labels.toggle
$("attach").title = $("attach").ariaLabel = labels.attach
$("attach").ariaDescription = labels.drop
$("clear").title = $("clear").ariaLabel = labels.clear
input.placeholder = input.ariaLabel = labels.prompt
for (const key of ["allow", "reject", "retry"]) $(key).textContent = labels[key]
$("send").title = $("send").ariaLabel = labels.send
$("input-hint").textContent = labels.newline
$("new-session").title = $("new-session").ariaLabel = labels.newSession
$("new-session").onclick = newSession
document.documentElement.dataset.motion = params.get("motion")
petMenu.setAttribute("aria-label", labels.petName)
$("open-hunt").textContent = labels.hunt
$("open-hunt").onclick = () => {
  petMenu.close()
  layoutPort?.postMessage({ type: "hunt" })
}
$("open-book").textContent = labels.notebook
$("open-book").onclick = () => {
  petMenu.close()
  layoutPort?.postMessage({ type: "notebook" })
}
petMenu.onclose = publishAttention
bubble.onclick = hideBreak
quitPet.textContent = labels.quit
quitPet.onclick = () => layoutPort?.postMessage({ type: "quit" })
// Handle the gesture in the page before Electron offers the host's generic context menu.
$("companion").oncontextmenu = (event) => {
  event.preventDefault()
  if (!petMenu.open) petMenu.showModal()
  publishAttention()
}
window.addEventListener("blur", () => petMenu.close(), { signal: lifetime.signal })
stage.addEventListener("pointerenter", player.interact, { signal: lifetime.signal })
enablePetDrag(stage, $("companion"), (move) => {
  player.interact()
  layoutPort?.postMessage(move)
})
stage.onclick = () => {
  player.tap()
  layoutPort?.postMessage({ type: "tap" })
  expand(!expanded)
}
$("hide-chat").title = $("hide-chat").ariaLabel = labels.close
$("hide-chat").onclick = () => expand(false)
$("attach").onclick = () => $("picker").click()
$("picker").onchange = (event) => {
  attach(event.target.files)
  event.target.value = ""
}
$("clear").onclick = () => {
  files.length = 0
  controls()
}
$("composer").onsubmit = submit
input.onkeydown = (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  if (!$("send").disabled) $("composer").requestSubmit()
}
function saveAsideDraft() {
  window.opener.postMessage({ type: "pet-aside-draft", step: aside.context.step, draft: input.value }, location.origin)
}
input.oninput = () => {
  controls()
  if (aside) saveAsideDraft()
}
$("allow").onclick = () => void reply("once")
$("reject").onclick = () => void reply("reject")
$("retry").onclick = () => void connect().catch(failed)
function bindDesktopInput(doc) {
  for (const event of ["pointerdown", "pointerup", "keydown", "input", "wheel"]) {
    doc.addEventListener(event, player.interact, { capture: true, passive: true, signal: lifetime.signal })
  }
  doc.onkeydown = (event) => {
    if (event.isComposing || event.keyCode === 229 || petMenu.open) return
    if (event.key === "Escape" && aside) window.close()
    if (event.key === "Escape" && expanded) {
      expand(false)
      stage.focus({ preventScroll: true })
    }
  }
  doc.ondragover = (event) => event.preventDefault()
  doc.ondrop = (event) => {
    event.preventDefault()
    expand(true)
    attach(event.dataTransfer?.files)
  }
}

if (aside) {
  document.title = labels.asideTitle
  document.body.className = "pet-panel followup"
  document.body.append(chat)
  $("pet").hidden = true
  chat.hidden = false
  chat.setAttribute("aria-label", labels.asideTitle)
  $("new-session").hidden = true
  $("hide-chat").onclick = () => window.close()
  const showExcerpt = () => {
    $("excerpt").hidden = false
    $("excerpt").textContent = aside.context.selection || aside.context.title
  }
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.opener || event.data?.type !== "pet-aside-context" ||
        event.data.context.step !== aside.context.step) return
    aside.context = event.data.context
    showExcerpt()
  }, { signal: lifetime.signal })
  showExcerpt()
  input.value = aside.draft
  input.focus()
}
bindDesktopInput(document)
paint("opening")
const events = new EventSource(base + "/api/event")
events.onmessage = ({ data }) => {
  const event = JSON.parse(data)
  if (event.type === "server.connected") {
    if (sessionID) void connect().catch(failed)
    return
  }
  if (event.type === "model.updated" && !modelReady) void checkModel().catch(failed)
  if (!aside && sessionID && event.data.sessionID !== sessionID &&
      event.type.startsWith("session.execution.")) scheduleRefresh()
  if (event.data.sessionID !== sessionID || !sessionID) return
  if (event.type.startsWith("session.") || event.type.startsWith("permission.")) {
    if (!event.type.endsWith(".delta")) scheduleRefresh()
  }
}
events.onerror = () => {
  modelReady = false
  controls()
  paint("offline")
  notice(labels.offline, true)
}
window.addEventListener(
  "pagehide",
  () => {
    branches?.close(true)
    events.close()
    layoutPort?.close()
    clearTimeout(refreshTimer)
    clearTimeout(doneTimer)
    clearTimeout(breakTimer)
    lifetime.abort()
  },
  { once: true },
)
void connect().catch(failed)

import { animatePet } from "./animation.js"
import { enablePetDrag } from "./drag.js"
import { animateHuntPose } from "../art/motion.js"
import { createChatPanel } from "../chat/panel.js"

const params = new URLSearchParams(location.hash.slice(1))
const labels = JSON.parse(params.get("labels"))
// Keep references to the same controls when their section moves into the side panel.
const elements = new Map(Array.from(document.querySelectorAll("[id]"), (node) => [node.id, node]))
const $ = (id) => elements.get(id)
const stage = $("stage")
if (new Date().getHours() >= 5 && new Date().getHours() < 12) {
  const wake = $("wake-pose")
  wake.hidden = false
  const still = params.get("motion") !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches
  const wakeup = wake.animate(
    (still ? [2, 2] : [0, 1, 2, 2, 3]).map((col, i) => ({
      backgroundPosition: (col * 100) / 3 + "% 0%",
      translate: still ? "none" : ["0 55%", "0 14%", "0", "0", "0"][i],
      easing: "steps(1,end)",
    })),
    { duration: still ? 700 : 2250, fill: "both" },
  )
  wakeup.onfinish = () => {
    wake.hidden = true
    wakeup.cancel()
  }
}
const petMenu = $("pet-menu")
const quitPet = $("quit-pet")
const chat = $("chat")
const input = $("input")
const lifetime = new AbortController()
let layoutPort
let panel
let expanded = false
let attention
let breakTimer
let huntMotion
const bubble = $("break-bubble")
function publishAttention() {
  if (!layoutPort) return
  const busy = ["working", "tool", "approval"].includes(stage.className)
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
window.addEventListener(
  "message",
  (event) => {
    if (panel && event.source === panel && event.origin === location.origin && event.data === "pet-panel-ready") {
      const doc = panel.document
      doc.documentElement.lang = document.documentElement.lang
      doc.title = labels.title
      doc.body.append(chat)
      chat.hidden = false
      bindDesktopInput(doc)
      // Let the styled controls paint before the first native reveal.
      panel.requestAnimationFrame(() =>
        panel.requestAnimationFrame(() => layoutPort?.postMessage({ type: "panel-ready" })),
      )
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
        stage.dataset.outfit = data.outfit
        return
      }
      if (data.type === "hunt-cue") {
        if (expanded || petMenu.open || ["working", "tool", "approval"].includes(stage.className)) return
        if (data.thought && bubble.hidden) {
          bubble.firstElementChild.textContent = data.thought
          bubble.hidden = false
          clearTimeout(breakTimer)
          breakTimer = setTimeout(hideBreak, 5500)
        }
        const pose = $("hunt-pose")
        huntMotion?.cancel()
        pose.hidden = false
        pose.style.scale = data.left ? "-1 1" : "1"
        const still = params.get("motion") !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches
        huntMotion = animateHuntPose(pose, data.form, data.row, data.duration, still, "both")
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
      $("pet").dataset.side = data.side
    }
    layoutPort.postMessage({ type: expanded ? "open" : "close" })

    if (!chat.hidden) layoutPort.postMessage({ type: "panel-ready" })
  },
  { signal: lifetime.signal },
)
const player = animatePet($("pet-frame"), lifetime.signal, params.get("motion"))
const conversation = createChatPanel(
  $,
  labels,
  lifetime,
  (pose) => {
    stage.className = pose
    player.show(pose)
    publishAttention()
  },
  () => layoutPort?.postMessage({ type: "round" }),
)
function expand(open) {
  if (open === expanded) return
  if (open && (!panel || panel.closed)) {
    panel = window.open(new URL("./pet-panel.html", location.href), "pet-chat")
    if (!panel) return
  }
  if (open) conversation.start()
  expanded = open
  publishAttention()
  stage.setAttribute("aria-expanded", String(open))
  layoutPort?.postMessage({ type: open ? "open" : "close" })
}

document.documentElement.lang = params.get("lang")
document.title = labels.title
stage.setAttribute("aria-label", labels.toggle)
stage.title = labels.toggle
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
function bindDesktopInput(doc) {
  for (const event of ["pointerdown", "pointerup", "keydown", "input", "wheel"]) {
    doc.addEventListener(event, player.interact, { capture: true, passive: true, signal: lifetime.signal })
  }
  doc.onkeydown = (event) => {
    if (event.isComposing || event.keyCode === 229 || petMenu.open) return
    if (event.key === "Escape" && expanded) {
      expand(false)
      stage.focus({ preventScroll: true })
    }
  }
  doc.ondragover = (event) => event.preventDefault()
  doc.ondrop = (event) => {
    event.preventDefault()
    expand(true)
    conversation.attach(event.dataTransfer?.files)
  }
}
bindDesktopInput(document)
window.addEventListener(
  "pagehide",
  () => {
    clearTimeout(breakTimer)
    layoutPort?.close()
    lifetime.abort()
  },
  { once: true },
)

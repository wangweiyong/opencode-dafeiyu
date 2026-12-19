import { openHuntLedger } from "../game/ledger.js"
import { byId, task } from "./dom.js"
import { createCottage } from "./cottage.js"
import { watchExpedition } from "./expedition.js"
import { createGuide } from "./guide.js"
import { createLog } from "./log.js"
import { createMail } from "./mail.js"
import { createNotebookPage } from "./notebook.js"
import { createPlayer } from "./replay.js"
import { word, language, params, tr } from "./words.js"
import { createWorkshop } from "./workshop.js"

for (const el of document.querySelectorAll("[data-i]")) el.textContent = word(el.dataset.i)
for (const el of document.querySelectorAll("[data-label]")) el.setAttribute("aria-label", word(el.dataset.label))
document.documentElement.lang = language ? "en" : "zh-Hans"
document.title = word("dafeiyu") + " · " + word("journal")
byId("scrub").setAttribute("aria-label", tr("回放进度", "Replay position"))

const state = { page: "home", diaryDay: "today" }
const cottage = createCottage(state)
const player = createPlayer(state, () => mail.readVisibleMail())
const mail = createMail(state, update, player.openReplay)
const showLetters = mail.showLetters
const expedition = watchExpedition(state, update, player.playTape)
const pulse = expedition.pulse
const workshop = createWorkshop(state, update)
const showGuide = createGuide(state, navigate, player.openReplay, workshop.edit, depart)
const notebook = createNotebookPage(state, navigate, player.openReplay)
const showLog = createLog(state, navigate, player.openReplay, notebook.writeNote)

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data !== "pet-window-port" || !event.ports[0]) return
  state.port = event.ports[0]
  state.port.onmessage = ({ data }) => {
    if (data === "journal-hide") {
      workshop.close()
      byId("replay").close()
      byId("print").close()
      task(() => {
        navigate("home")
        cottage.close()
      })
    }
    if (data === "journal-open" || data === "notebook-open") task(() => openJournal(data))
    if (data.type === "notebook") notebook.receive(data.book)
  }
  expedition.connected()
})

async function depart() {
  const updated = await state.ledger.depart()
  await update(updated)
  if (updated.result) await player.playTape(updated.result, 0, true)
}

async function update(operation) {
  const updated = await operation
  const changed = updated.camp.loadout.join() !== state.camp?.loadout.join()
  const received = updated.camp.latestLetter !== state.camp?.latestLetter
  const returned = updated.camp.latest && updated.camp.latest !== state.camp?.latest
  state.camp = updated.camp
  await expedition.follow(updated)
  if (byId("cottage").hidden) return
  render()
  if (state.page === "notebook" && (returned || received)) await notebook.refresh()
  if (state.page === "log" && (returned || received)) await showLog()
  if (state.page === "guide" && (returned || updated.result?.frames || changed)) await showGuide()
  if (state.page === "album" && received) await showLetters()
}
function navigate(target) {
  if (state.page === "workshop" && target !== "workshop") workshop.close()
  if (target === "home") {
    state.page = "home"
    byId("field-panel").close()
    return
  }
  if (target !== "album") state.albumHunt = undefined
  state.page = target
  for (const p of document.querySelectorAll(".page")) p.hidden = p.id !== target
  byId("panel-title").textContent = word(
    { notebook: "notebook", workshop: "worktable", album: "album", log: "log", guide: "guide" }[state.page],
  )
  if (!byId("field-panel").open) byId("field-panel").showModal()
  byId("close-panel").focus({ preventScroll: true })
  document.querySelector(".panel-body").scrollTop = 0
  if (state.camp) render()
  if (state.page === "notebook") task(notebook.refresh)
  if (state.page === "album" && state.ledger) task(showLetters)
  if (state.page === "log" && state.ledger) task(showLog)
  if (state.page === "guide" && state.ledger) task(showGuide)
}
for (const b of document.querySelectorAll("[data-page]"))
  b.onclick = () => {
    state.albumHunt = undefined
    navigate(b.dataset.page)
  }
byId("close-panel").onclick = () => navigate("home")
byId("field-panel").onclose = () => {
  if (!byId("field-panel").open) {
    workshop.close()
    state.page = "home"
  }
}
byId("field-panel").onclick = (event) => {
  if (event.target !== byId("field-panel")) return
  const rect = byId("field-panel").getBoundingClientRect()
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    navigate("home")
}
function render() {
  cottage.render()
  if (state.page === "workshop") {
    const focus = document.activeElement?.id
    workshop.render()
    if (focus) byId(focus)?.focus({ preventScroll: true })
  }
}
// Reopening the cottage refreshes the trip without opening the album over the room.
async function openJournal(target) {
  if (target === "notebook-open") {
    workshop.close()
    byId("replay").close()
    byId("print").close()
  }
  await update(state.ledger.tick())
  cottage.open()
  navigate(target === "notebook-open" ? "notebook" : "home")
  await pulse()
}
task(async () => {
  state.ledger = await openHuntLedger()
  await update(state.ledger.tick())
  if (!params.has("desktop")) {
    cottage.open()
    if (params.has("preview")) navigate("workshop")
  }
  if (state.page === "album") await showLetters()
  if (state.page === "log") await showLog()
  if (state.page === "guide") await showGuide()
  await pulse()
  setInterval(() => {
    const camp = state.camp
    if (camp.active || (!camp.memory?.home && !camp.memory?.dream)) return
    task(() => update(state.ledger.tick()))
  }, 15000)
})

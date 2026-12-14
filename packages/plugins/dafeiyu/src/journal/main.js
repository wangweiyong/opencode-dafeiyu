import { openHuntLedger } from "../game/ledger.js"
import { byId, task } from "./dom.js"
import { watchExpedition } from "./expedition.js"
import { createGuide } from "./guide.js"
import { createLab } from "./lab.js"
import { createLog } from "./log.js"
import { createMail } from "./mail.js"
import { createNotebookPage } from "./notebook.js"
import { createPlayer } from "./replay.js"
import { createSatchel } from "./satchel.js"
import { word, language, tr, params } from "./words.js"
import { createWorkshop } from "./workshop.js"

for (const el of document.querySelectorAll("[data-i]")) el.textContent = word(el.dataset.i)
for (const el of document.querySelectorAll("[data-label]")) el.setAttribute("aria-label", word(el.dataset.label))
for (const currency of ["dew", "coins", "shards"]) byId(currency).parentElement.title = word(currency)
document.documentElement.lang = language ? "en" : "zh-Hans"
document.title = word("dafeiyu") + " · " + word("journal")
byId("scrub").setAttribute("aria-label", tr("回放进度", "Replay position"))

const state = { page: "home", diaryDay: "today" }
const player = createPlayer(state, () => mail.readVisibleMail())
const mail = createMail(state, update, navigate, player.openReplay)
const showLetters = mail.showLetters
const showNewMail = mail.showNewMail
const satchel = createSatchel(state, update, navigate, player.playTape)
const status = satchel.status
const expedition = watchExpedition(state, update, status)
const pulse = expedition.pulse
const renderBench = createWorkshop(state, update)
const showGuide = createGuide(state, update, navigate, player.openReplay)
const notebook = createNotebookPage(state, navigate, player.openReplay)
const openLab = createLab(state, update, player.playTape)
const showLog = createLog(state, navigate, player.openReplay, openLab, notebook.writeNote)

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data !== "pet-window-port" || !event.ports[0]) return
  state.port = event.ports[0]
  state.port.onmessage = ({ data }) => {
    if (data === "journal-open") task(openJournal)
    if (data === "notebook-open") task(() => navigate("notebook"))
    if (data.type === "notebook") notebook.receive(data.book)
  }
  expedition.connected()
})

async function update(operation) {
  const updated = await operation
  const received = updated.camp.latestLetter !== state.camp?.latestLetter
  state.camp = updated.camp
  await expedition.follow(updated)
  const returned = state.camp.latest && state.camp.latest !== state.latest?.id
  if (returned) state.latest = await state.ledger.read("hunts", state.camp.latest)
  render()
  if (state.page === "notebook" && (returned || received)) await notebook.refresh()
  if (state.page === "log" && returned) await showLog()
  if (state.page === "guide" && returned) await showGuide()
  if (state.page === "album" && received) await showLetters()
  if (state.page === "log" && received && !returned) await showLog()
}
function navigate(target) {
  if (target === "home") {
    state.page = "home"
    byId("field-panel").close()
    return
  }
  if (target !== "album") state.albumHunt = undefined
  if (target !== "camp") {
    satchel.stopPreview()
  }
  state.page = target
  for (const p of document.querySelectorAll(".page")) p.hidden = p.id !== target
  byId("panel-title").textContent = word(
    { notebook: "notebook", camp: "home", workshop: "worktable", album: "album", log: "log", guide: "guide" }[
      state.page
    ],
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
    state.page = "home"
    satchel.stopPreview()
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
  byId("dew").textContent = state.camp.dew
  byId("coins").textContent = state.camp.coins
  byId("companion-level").textContent =
    tr("随行猎手", "Hunter") +
    " Lv." +
    (1 + Math.floor(state.camp.xp / 120)) +
    " · " +
    (state.camp.xp % 120) +
    "/120 EXP"
  byId("shards").textContent = state.camp.shards
  document.querySelector(".heading-pet").dataset.outfit = state.camp.outfit
  byId("room-pet").dataset.outfit = state.camp.outfit
  byId("room-pet").hidden = !!state.active
  byId("mail-dot").hidden = !state.camp.unreadMail
  byId("mail-dot").textContent = state.camp.unreadMail || ""
  document
    .querySelector(".prop.letters")
    .setAttribute("aria-label", state.camp.unreadMail ? tr("旅途来信，有新照片", "Postcards, new mail") : word("album"))
  byId("today").textContent = new Date().toLocaleDateString(language ? "en" : "zh-CN", {
    month: "short",
    day: "numeric",
    weekday: "short",
  })
  status()
  if (state.page === "workshop") {
    const focus = document.activeElement?.id
    renderBench()
    if (focus) byId(focus)?.focus({ preventScroll: true })
    return
  }
  if (state.page !== "camp") return
  satchel.showRoute()
}
// The desktop window stays loaded while hidden. Only an explicit open should bring up the album.
async function openJournal() {
  await update(state.ledger.tick())
  await pulse()
  // pulse queues the return of any overdue expedition, including its photos.
  task(showNewMail)
}
task(async () => {
  state.ledger = await openHuntLedger()
  await update(state.ledger.tick())
  if (!state.camp.latest) state.latest = (await state.ledger.hunts())[0]
  render()
  if (state.page === "album") await showLetters()
  if (state.page === "log") await showLog()
  if (state.page === "guide") await showGuide()
  await pulse()
  if (!params.has("desktop")) task(showNewMail)
  setInterval(() => task(() => update(state.ledger.tick())), 15000)
})

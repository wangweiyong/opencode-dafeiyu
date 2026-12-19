import { recordedSpecies } from "../game/battle/catalog.js"
import { byId, element, button, task } from "./dom.js"
import { params, tr, language, word } from "./words.js"

export function createNotebookPage(state, navigate, openReplay) {
  const desktop = params.has("desktop")
  const field = byId("note-line")
  const save = byId("note-save")
  const link = byId("note-hunt")
  const interval = byId("interval")
  const previewKey = "dafeiyu-journal-notes"
  let book = desktop ? undefined : { notes: JSON.parse(localStorage.getItem(previewKey) ?? "[]") }
  let selected
  let entries = new Map()
  field.placeholder = field.ariaLabel = tr("今天想记住什么？", "What would you like to remember?")
  save.textContent = tr("记一笔", "Add note")
  link.ariaLabel = tr("关联狩猎", "Link hunt")
  byId("breaks").hidden = !desktop
  byId("break-label").textContent = tr(
    "休息提醒 · 忙碌时顺延，夜间静默",
    "Break reminder · deferred while busy, quiet at night",
  )
  for (const n of [30, 45, 60, 90, 120, 0])
    interval.add(new Option(n ? n + tr(" 分钟", " min") : tr("关闭", "Off"), String(n)))
  interval.onchange = () => state.port.postMessage({ type: "interval", value: Number(interval.value) })
  const controls = () => {
    save.disabled = !book || !field.value.trim()
  }
  field.oninput = controls
  byId("note-form").onsubmit = (event) => {
    event.preventDefault()
    if (save.disabled) return
    const note = { text: field.value.trim(), hunt: link.value || undefined }
    if (desktop) state.port.postMessage({ type: "note", ...note })
    else {
      book.notes.unshift({ ...note, at: Date.now() })
      localStorage.setItem(previewKey, JSON.stringify(book.notes))
      renderNotes()
    }
    field.value = ""
    controls()
  }
  function renderNotes() {
    controls()
    if (!book || state.page !== "notebook") return
    if (desktop) {
      interval.disabled = false
      interval.value = String(book.interval)
      byId("bond").textContent = tr(
        "相伴 " +
          book.days +
          " 天 · " +
          Math.floor(book.time / 60000) +
          " 分钟 · 摸头 " +
          book.taps +
          " 次 · 聊天 " +
          book.rounds +
          " 轮",
        book.days +
          " days · " +
          Math.floor(book.time / 60000) +
          " min · " +
          book.taps +
          " taps · " +
          book.rounds +
          " chats",
      )
    }
    byId("notes").replaceChildren(
      ...book.notes.map((note) => {
        const row = element("article", "entry")
        row.append(element("small", "", new Date(note.at).toLocaleString()), element("p", "note-body", note.text))
        const trip = entries.get(note.hunt)
        if (trip && !recordedSpecies(trip).archived)
          row.append(button("▶ " + title(trip), () => task(() => openReplay(trip.id, 0)), "text-button"))
        return row
      }),
    )
  }
  function title(entry) {
    return (
      recordedSpecies(entry).name[language] + " · " + word(entry.result) + " · " + new Date(entry.date).toLocaleString()
    )
  }
  return {
    writeNote(entry) {
      selected = entry.id
      navigate("notebook")
    },
    receive(data) {
      book = data
      renderNotes()
    },
    async refresh() {
      const all = await state.ledger.hunts()
      const photos = await state.ledger.photos()
      entries = new Map(all.map((e) => [e.id, e]))
      const today = new Date().toDateString()
      const recent = all.filter((e) => new Date(e.date).toDateString() === today)
      const mail = photos.filter((p) => new Date(p.date).toDateString() === today).length
      byId("note-day").textContent = tr(
        "今天 · 狩猎 " + recent.length + " 场 · 收到照片 " + mail + " 张",
        "Today · " + recent.length + " hunts · " + mail + " photos",
      )
      const current = selected ?? link.value
      link.replaceChildren(new Option(tr("日常相伴", "Daily life"), ""), ...all.map((e) => new Option(title(e), e.id)))
      link.value = current
      selected = undefined
      renderNotes()
    },
  }
}

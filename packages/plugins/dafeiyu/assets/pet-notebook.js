const params = new URLSearchParams(location.hash.slice(1))
const labels = JSON.parse(params.get("labels"))
const lang = params.get("lang")
document.documentElement.lang = lang
document.title = labels.notebook
const get = (id) => document.getElementById(id)
for (const [id, key] of Object.entries({ title: "notebook", stats: "stats", journal: "journal", save: "saveNote", "interval-label": "intervalLabel", quiet: "quiet" })) {
  get(id).textContent = labels[key]
}
const counts = new Map()
for (const key of ["days", "rounds", "taps", "hours"]) {
  const row = document.createElement("div")
  const name = document.createElement("dt")
  name.textContent = labels[key]
  const value = document.createElement("dd")
  counts.set(key, value)
  row.append(name, value)
  get("counts").append(row)
}
const select = get("interval")
for (const value of [30, 45, 60, 90, 120, 0]) {
  select.add(new Option(value ? value + " " + labels.minutes : labels.off, String(value)))
}
const line = get("line")
line.placeholder = line.ariaLabel = labels.noteHint
const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
const date = new Intl.DateTimeFormat(lang, { month: "short", day: "numeric" })
function note(who, text, at) {
  const row = document.createElement("li")
  const author = document.createElement("b")
  author.textContent = who
  row.append(author)
  if (at) {
    const stamp = document.createElement("time")
    stamp.dateTime = new Date(at).toISOString()
    stamp.textContent = date.format(at)
    row.append(stamp)
  }
  const message = document.createElement("p")
  message.textContent = text
  row.append(message)
  return row
}
let port
let renderedNotes
function controls() { get("save").disabled = !port || !line.value.trim() }
line.oninput = controls
select.onchange = () => port?.postMessage({ type: "interval", value: Number(select.value) })
get("entry").onsubmit = (event) => {
  event.preventDefault()
  if (get("save").disabled) return
  port.postMessage({ type: "note", text: line.value.trim() })
  line.value = ""
  controls()
  line.focus()
}
window.addEventListener("message", (event) => {
  if (event.source !== window || event.data !== "pet-window-port" || !event.ports[0]) return
  port = event.ports[0]
  select.disabled = false
  controls()
  port.onmessage = ({ data }) => {
    for (const [key, element] of counts) element.textContent = format.format(key === "hours" ? data.time / 3600000 : data[key])
    select.value = String(data.interval)
    const notes = JSON.stringify(data.notes)
    if (notes === renderedNotes) return
    if (renderedNotes === undefined) requestAnimationFrame(() => port.postMessage({ type: "ready" }))
    renderedNotes = notes
    get("notes").replaceChildren(...data.notes.map((entry) => note(labels.you, entry.text, entry.at)), note(labels.petName, labels.firstNote))
  }
})

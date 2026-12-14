import { activity, transcript } from "./messages.js"

export function createChatPanel($, labels, lifetime, showPose, onRound) {
  const base = location.origin
  const chat = $("chat")
  const input = $("input")
  let directory, model, locationQuery, events
  let started = false
  const files = []
  const maxBytes = 20 * 1024 * 1024
  let sessionID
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
    showPose(pose)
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
      signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(35000)]),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => undefined)
      throw new Error(body?.message || response.statusText || String(response.status))
    }
    if (response.status !== 204) return response.json()
  }

  function renderRow(log, item) {
    const doc = log.ownerDocument
    const row = doc.createElement("div")
    row.className = item.author === "you" ? "user-message" : "pet-message"
    const by = doc.createElement("span")
    by.className = "sr-only"
    by.textContent = labels[item.author]
    row.append(by, doc.createTextNode(item.text))
    return row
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

        const view = activity(messages.data, active.data[target], permissions.data, Date.now())
        const log = $("log")
        const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 5
        const rows = transcript(messages.data)
        const snapshot = JSON.stringify(rows)
        if (snapshot !== logSnapshot) {
          logSnapshot = snapshot
          log.replaceChildren(...rows.map((item) => renderRow(log, item)))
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
    notice(modelReady ? "" : unavailableModel(), !modelReady)
    controls()
  }

  async function connect() {
    $("retry").disabled = true
    try {
      if (!directory) {
        const config = await request("/chat-config")
        directory = config.directory
        model = config.model
        locationQuery = new URLSearchParams({ "location[directory]": directory })
      }
      if (!sessionID) {
        const created = await request("/api/session", {
          location: { directory },
          ...(model && { model }),
        })
        sessionID = created.data.id
      }
      if (!events) subscribe()
      await checkModel()
      await refresh()
    } finally {
      $("retry").disabled = false
    }
  }

  function unavailableModel() {
    return model
      ? labels.modelUnavailable.replace("{{model}}", () => `${model.providerID}/${model.id}`)
      : labels.noModel
  }
  async function newSession() {
    if (chat.inert || $("new-session").disabled) return
    chat.inert = true
    try {
      const created = await request("/api/session", { location: { directory }, ...(model && { model }) })
      await request(`/api/session/${sessionID}/interrupt`, {})

      logSnapshot = undefined
      sessionID = created.data.id

      permission = undefined
      $("log").replaceChildren()
      $("permission").hidden = true
      $("resources").textContent = ""
      input.value = ""
      files.length = 0
      notice(modelReady ? "" : unavailableModel(), !modelReady)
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
        text: question,
        files: await Promise.all(files.map(attachment)),
      })
      input.value = ""
      onRound()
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

  chat.setAttribute("aria-label", labels.title)
  $("chat-title").textContent = labels.petName
  $("empty-prompt").textContent = labels.emptyPrompt

  $("attach").title = $("attach").ariaLabel = labels.attach
  $("attach").ariaDescription = labels.drop
  $("clear").title = $("clear").ariaLabel = labels.clear
  input.placeholder = input.ariaLabel = labels.prompt
  for (const key of ["allow", "reject", "retry"]) $(key).textContent = labels[key]
  $("send").title = $("send").ariaLabel = labels.send
  $("input-hint").textContent = labels.newline
  $("new-session").title = $("new-session").ariaLabel = labels.newSession
  $("new-session").onclick = newSession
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
  input.oninput = controls
  $("allow").onclick = () => void reply("once")
  $("reject").onclick = () => void reply("reject")
  $("retry").onclick = () => void connect().catch(failed)
  function subscribe() {
    events = new EventSource(base + "/api/event")
    events.onmessage = ({ data }) => {
      const event = JSON.parse(data)
      if (event.type === "server.connected") {
        if (sessionID) void connect().catch(failed)
        return
      }
      if (event.type === "model.updated" && !modelReady) void checkModel().catch(failed)
      if (sessionID && event.data?.sessionID !== sessionID && event.type.startsWith("session.execution."))
        scheduleRefresh()
      if (event.data?.sessionID !== sessionID || !sessionID) return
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
  }
  lifetime.signal.addEventListener("abort", () => {
    events?.close()
    clearTimeout(refreshTimer)
    clearTimeout(doneTimer)
  })
  return {
    attach,
    start() {
      if (started) return
      started = true
      paint("opening")
      void connect().catch(failed)
    },
  }
}

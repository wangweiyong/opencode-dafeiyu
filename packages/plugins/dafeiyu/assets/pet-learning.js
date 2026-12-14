// The main window owns drafts in memory. Each passage has a separate server session.
export function followupWindows(signal, onRound) {
  const branches = new Map()
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return
    const branch = branches.get(event.data?.step)
    if (!branch || event.source !== branch.popup) return
    if (event.data.type === "pet-aside-ready") {
      branch.popup.postMessage({ type: "pet-aside-context", context: branch.context, draft: branch.draft }, location.origin)
    }
    if (event.data.type === "pet-aside-round") onRound()
    if (event.data.type === "pet-aside-draft") branch.draft = event.data.draft
  }, { signal })
  return {
    open(item, selection) {
      const step = item.lesson.id
      const branch = branches.get(step) ?? { draft: "" }
      branch.context = { step, topic: item.lesson.topic, title: item.lesson.title, text: item.text, selection: selection || branch.context?.selection || "" }
      if (branch.popup && !branch.popup.closed) {
        branch.popup.postMessage({ type: "pet-aside-context", context: branch.context }, location.origin)
        branch.popup.focus()
        return
      }
      branch.popup = window.open(new URL("?followup", location.href), "pet-aside-" + step)
      if (branch.popup) branches.set(step, branch)
    },
    close(clear = false) {
      for (const branch of branches.values()) branch.popup?.close()
      if (clear) branches.clear()
    },
  }
}

export function receiveFollowup() {
  const step = window.name.slice("pet-aside-".length)
  return new Promise((resolve) => {
    function receive(event) {
      if (event.origin !== location.origin || event.source !== window.opener ||
          event.data?.type !== "pet-aside-context" || event.data.context.step !== step) return
      window.removeEventListener("message", receive)
      resolve(event.data)
    }
    window.addEventListener("message", receive)
    window.opener.postMessage({ type: "pet-aside-ready", step }, location.origin)
  })
}

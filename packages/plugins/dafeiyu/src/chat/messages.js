// Sessions return newest first. Never show private reasoning in the pet panel.
export function transcript(messages) {
  return messages.toReversed().flatMap((message) => {
    if (message.type === "user") {
      const names = (message.files ?? []).map((file) => file.name)
      return [{ author: "you", text: [message.text, ...names].filter(Boolean).join("\n") }]
    }
    if (message.type !== "assistant") return []
    const text = message.content
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("")
    return text ? [{ author: "title", text }] : []
  })
}
export function activity(messages, active, permissions, now) {
  if (permissions.length) return { pose: "approval", request: permissions[0] }
  const latest = messages.find((item) => ["assistant", "user", "idle"].includes(item.type))
  if (active) {
    const tool = latest?.type === "assistant" && latest.content.findLast((part) => part.type === "tool")
    if (tool && ["running", "streaming"].includes(tool.state.status)) return { pose: "tool", detail: tool.name }
    return { pose: "working" }
  }
  const error = latest?.error
  if (error || latest?.outcome === "failed") return { pose: "error", detail: error?.message }
  if (latest?.type === "idle" && latest.outcome === "succeeded") {
    const until = latest.time.created + 3000
    if (now < until) return { pose: "done", until }
  }
  return { pose: "idle" }
}

// The API returns newest first. A completed step and the idle marker are separate messages.
export function transcript(messages) {
  let topic = ""
  let number = 0
  let question = ""
  return messages.toReversed().flatMap((message) => {
    if (message.type === "user") {
      const files = (message.files ?? []).map((file) => file.name).filter(Boolean)
      const text = [message.metadata?.pet?.question ?? message.text, ...files].filter(Boolean).join("\n")
      if (!message.metadata?.pet?.continuedFrom) {
        question = text
      }
      return [{ author: "you", text, ...(message.metadata?.pet?.continuedFrom ? { continuedFrom: message.metadata.pet.continuedFrom } : {}) }]
    }
    if (message.type !== "assistant") return []
    const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("")
    const heading = /^\s*\[\[pet:(first|step|last)\]\][ \t]+([^\r\n]+)\r?\n+/.exec(text)
    if (!heading) {
      if (text) number = 0
      return text ? [{ author: "title", text }] : []
    }
    if (heading[1] === "first" || number === 0) {
      topic = question
      number = 0
    }
    const body = text.slice(heading[0].length).split(/^\[\[pet:(?:first|step|last)\]\]/m, 1)[0].trim()
    return [{
      author: "title", text: body,
      lesson: { id: message.id, title: heading[2].trim(), number: ++number, last: heading[1] === "last", topic },
    }]
  })
}

// Each topic has its own temporary URL. Only published steps go to the reader.
export function lessonCourses(rows, available, busy, error) {
  const courses = []
  for (const item of rows) {
    if (!item.lesson) continue
    const lesson = item.lesson
    if (!courses.length || lesson.number === 1) {
      courses.push({ id: lesson.id, topic: lesson.topic, steps: [], next: false, busy: false, error: "" })
    }
    courses.at(-1).steps.push({ id: lesson.id, title: lesson.title, text: item.text, last: lesson.last })
  }
  const course = courses.at(-1)
  const tail = rows.at(-1)
  if (course && (tail?.lesson || tail?.continuedFrom === course.steps.at(-1).id)) {
    course.next = Boolean(available && tail.lesson && !tail.lesson.last)
    course.busy = busy && !course.steps.at(-1).last
    course.error = error
  }
  return courses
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

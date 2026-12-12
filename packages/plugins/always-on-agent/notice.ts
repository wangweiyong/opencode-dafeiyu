import type { Task } from "./task"
import { excerpt } from "./task"

export const noticePrefix = "frm_always_on_"

export function noticeCard(task: Task, key: string, title: string, message: string) {
  return {
    sessionID: task.owner,
    id: noticePrefix + key,
    title,
    metadata: { kind: "question", source: "always-on-agent" },
    fields: [
      {
        key: "receipt",
        type: "string",
        title,
        description: [excerpt(task.objective, 160), excerpt(message, 500)].filter(Boolean).join("\n"),
        required: true,
        custom: false,
        options: [{ value: "seen", label: "知道了" }],
      },
    ] as const,
  }
}

export function acknowledge(task: Task, key: string): Task {
  if (task.notice?.key === key && task.notice.pending) return { ...task, notice: { ...task.notice, pending: false } }
  if (task.reminders.some((item) => item.id === key && !item.sent))
    return { ...task, reminders: task.reminders.map((item) => (item.id === key ? { ...item, sent: true } : item)) }
  return task
}

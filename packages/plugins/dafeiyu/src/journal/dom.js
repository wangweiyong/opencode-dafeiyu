import { tr } from "./words.js"

export const byId = (id) => document.getElementById(id)
export const reduced = matchMedia("(prefers-reduced-motion: reduce)")
export function element(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}
export function button(text, handler, cls) {
  const node = element("button", cls, text)
  node.type = "button"
  node.onclick = handler
  return node
}
export function notify(message) {
  byId("notice").textContent = message
  if (message) byId("notice").showPopover()
  else byId("notice").hidePopover()
}
let queue = Promise.resolve()
export function task(work) {
  queue = queue.then(work).catch((error) => {
    console.error(error)
    notify(
      tr("手记暂时无法读取或保存。请留出磁盘空间，再重新打开。", "Journal unavailable. Check disk space and reopen."),
    )
  })
  return queue
}

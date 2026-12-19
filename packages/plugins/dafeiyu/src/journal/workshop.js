import template from "../hunt/loadout.html" with { type: "text" }
import { loadArt } from "../hunt/assets.js"
import { outfit } from "../hunt/outfit.js"
import { gallery } from "../hunt/review.js"
import { byId, button, task } from "./dom.js"
import { word } from "./words.js"

export function createWorkshop(state, update) {
  const scope = byId("loadout-editor").attachShadow({ mode: "open" })
  const get = (id) => scope.getElementById(id)
  byId("edit-kit").onclick = edit

  function edit() {
    scope.innerHTML = template
    const panel = get("editor")
    const controller = new AbortController()
    const signal = controller.signal
    let raf
    panel.onclose = () => {
      controller.abort()
      cancelAnimationFrame(raf)
      scope.replaceChildren()
    }
    get("leave").onclick = () => panel.close()
    panel.showModal()
    task(async () => {
      const art = await loadArt(panel.querySelector("progress"), signal)
      if (signal.aborted) return
      const kit = outfit(art, state.camp.loadout, get)
      const review = gallery(art, panel, signal)
      get("browse").onclick = () => review.showModal()
      get("save-kit").onclick = () =>
        task(async () => {
          await update(state.ledger.equip(kit.current()))
          panel.close()
        })
      get("kit").hidden = false
      get("load").hidden = true
      get("leave").focus()
      function frame(now) {
        if (!review.open) kit.preview(Math.floor(now * 0.06))
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    })
  }

  return {
    edit,
    close() {
      get("review")?.close()
      get("editor")?.close()
    },
    render() {
      byId("loadout-summary").textContent = state.camp.loadout.map(word).join(" · ")
      byId("wardrobe").replaceChildren(
        ...state.camp.clothes.map((value) => {
          const item = button(word(value), () => task(() => update(state.ledger.dress(value))))
          item.setAttribute("aria-pressed", String(value === state.camp.outfit))
          return item
        }),
      )
    },
  }
}

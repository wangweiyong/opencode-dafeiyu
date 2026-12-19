import { huntSpecies } from "../game/battle/catalog.js"
import { collectibleScenes } from "../game/memory/experience.js"
import { actor } from "../hunt/cels.js"
import { byId, element, button, task } from "./dom.js"
import { tr, language, word, photoTitles } from "./words.js"

export function createGuide(state, navigate, openReplay, edit, depart) {
  const scenes = huntSpecies.map(collectibleScenes)
  const collectionKeys = scenes.flatMap((list, i) => list.map((scene) => huntSpecies[i].id + "/" + scene))
  async function showGuide() {
    const entries = await state.ledger.hunts()
    if (state.page !== "guide") return
    byId("guide-summary").textContent =
      tr("已讨伐 ", "Cleared ") +
      huntSpecies.filter((_, i) => state.camp.cleared.includes(i)).length +
      " / " +
      huntSpecies.length +
      " · " +
      tr("收藏 ", "Collected ") +
      collectionKeys.filter((key) => state.camp.collected.includes(key)).length +
      " / " +
      collectionKeys.length
    byId("bestiary").replaceChildren(
      ...huntSpecies.map((s, i) => {
        const card = element("article", "entry")
        if (i > 0 && !state.camp.cleared.includes(i - 1)) {
          card.append(
            element("h2", "", "0" + (i + 1) + " · ???"),
            element("p", "hint", tr("讨伐前一只后解锁", "Clear the previous hunt")),
          )
          return card
        }
        const hunts = entries.filter((e) => e.target === i)
        const photo = element("img")
        photo.alt = s.place[language]
        photo.src = "./pet-sprites/field-" + s.id + ".webp"
        photo.className = "guide-field"
        const details = element("div")
        card.append(photo, details)
        details.append(
          element("small", "", "0" + (i + 1) + "  ·  " + s.place[language]),
          element("h2", "", s.name[language]),
          element("p", "hint", s.clue[language]),
          element("p", "loot", s.part[language]),
          element(
            "p",
            "hint",
            tr("狩猎 ", "Hunts ") +
              hunts.length +
              " · " +
              word("won") +
              " " +
              hunts.filter((e) => e.result === "won").length +
              " · " +
              word("broken") +
              " " +
              hunts.filter((e) => e.part).length,
          ),
        )
        const collection = element("div", "badges")
        for (const key of scenes[i]) {
          const found = state.camp.collected.includes(s.id + "/" + key)
          const label = photoTitles[key][language]
          const badge = element("span", found ? "found" : "", (found ? "✓ " : "○ ") + label)
          collection.append(badge)
        }
        if (i === 0) {
          card.classList.add("first-hunt")
          const scene = element("div", "guide-scene")
          const sprite = actor("bull", "idle", 0, -1, 0, 0, 1)
          const canvas = element("canvas")
          canvas.width = sprite.w
          canvas.height = sprite.h
          const page = new Image()
          page.onload = () =>
            canvas.getContext("2d").drawImage(page, sprite.sx, sprite.sy, sprite.w, sprite.h, 0, 0, sprite.w, sprite.h)
          page.src = "./hunt/" + sprite.key + ".webp"
          photo.replaceWith(scene)
          scene.append(photo, canvas)
          const row = element("div", "row")
          const start = button(tr("出发讨伐", "Start hunt"), () => task(depart), "depart")
          if (state.camp.active) {
            start.textContent = word("spectate")
            start.onclick = () => byId("watch").click()
          }
          row.append(button(word("loadout"), edit), start)
          details.append(collection, element("p", "equipped", state.camp.loadout.map(word).join(" · ")), row)
        } else {
          details.append(collection, element("p", "hint", tr("尚未开放讨伐", "Hunt unavailable")))
        }
        if (hunts.length)
          details.append(button(word("replay"), () => task(() => openReplay(hunts[0].id, 0)), "text-button"))
        return card
      }),
    )
  }

  return showGuide
}

import { huntSpecies } from "../game/battle/catalog.js"
import { byId, element, button, task } from "./dom.js"
import { tr, language, word, photoTitles } from "./words.js"

export function createGuide(state, update, navigate, openReplay) {
  async function showGuide() {
    const entries = await state.ledger.hunts()
    if (state.page !== "guide") return
    byId("guide-summary").textContent =
      tr("已讨伐 ", "Cleared ") +
      state.camp.cleared.length +
      " / " +
      huntSpecies.length +
      " · " +
      tr("收藏 ", "Collected ") +
      state.camp.collected.filter((key) => key.includes("/")).length +
      " / " +
      huntSpecies.length * 9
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
        const hunts = entries.filter((e) => e.version >= 4 && e.target === i)
        const photo = element("img")
        photo.alt = s.place[language]
        photo.src = "./pet-sprites/field-" + (s.field ?? s.id) + ".webp"
        photo.className = "guide-field " + s.id
        card.append(
          photo,
          element("small", "", s.place[language]),
          element("h2", "", s.name[language]),
          element("p", "hint", s.clue[language]),
          element("p", "loot", s.part[language] + " → " + word(s.unlock) + " / " + word(s.id)),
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
        for (const key of [
          "part",
          "summit",
          "airborne",
          "defeat",
          "perfect",
          "weave",
          "close",
          "missed",
          i % 2 ? "stars" : "whale",
        ]) {
          const found = state.camp.collected.includes(s.id + "/" + key)
          const label = photoTitles[key][language]
          const badge = element("span", found ? "found" : "", (found ? "✓ " : "○ ") + label)
          collection.append(badge)
        }
        card.append(collection)
        if (hunts.length)
          card.append(button(word("replay"), () => task(() => openReplay(hunts[0].id, 0)), "text-button"))
        card.append(
          button(tr("设为目标", "Set target"), () =>
            task(async () => {
              await update(state.ledger.target(i))
              navigate("camp")
            }),
          ),
        )
        return card
      }),
    )
  }

  return showGuide
}

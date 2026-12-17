import { drawNightCard } from "../art/night.js"
import { recordedSpecies } from "../game/battle/catalog.js"
import { byId, button, task, element } from "./dom.js"
import { tr, word, postcards, language, roadsideNotes, notes, relicName, secs } from "./words.js"

export function createMail(state, update, openReplay) {
  function canReadMail() {
    return (
      state.page === "album" &&
      !state.albumHunt &&
      document.hasFocus() &&
      !document.hidden &&
      !byId("print").open &&
      !byId("replay").open
    )
  }
  async function showLetters() {
    if (state.page !== "album") return
    const inbox = await state.ledger.inbox(canReadMail())
    const letters = (await inbox.result)
      .filter((p) => !state.albumHunt || p.hunt === state.albumHunt)
      .sort((a, b) => b.date - a.date)
    await update(inbox)
    if (state.page !== "album") return
    byId("mail-count").textContent = letters.length
      ? tr("共 " + letters.length + " 张照片", letters.length + " postcards")
      : ""
    if (state.albumHunt)
      byId("mail-count").prepend(
        button(
          tr("全部照片", "All photos"),
          () => {
            state.albumHunt = undefined
            task(showLetters)
          },
          "text-button",
        ),
      )
    byId("letters").replaceChildren(
      ...letters.map((letter) => {
        const species = recordedSpecies(letter)
        const file = letter.file
        const scene = letter.scene ?? file.slice(species.id.length + 1)
        const note = !file
          ? word(scene)
          : species.post
            ? postcards[file.split("-")[0]].find((item) => item.file === file).note[language]
            : (roadsideNotes[scene]?.[language] ??
              notes[letter.target]?.[["encounter", "part", "summit"].indexOf(scene)]?.[language] ??
              postcards[species.id]?.find((p) => p.file === file)?.note[language] ??
              "")
        const picture = file ? new Image() : element("canvas")
        if (file) {
          picture.loading = "lazy"
          picture.alt = note
          picture.src = "./pet-postcards/" + file + ".webp"
        } else {
          picture.width = 450
          picture.height = 230
          picture.setAttribute("aria-label", note)
          drawNightCard(picture, scene, letter.date)
        }
        const rank = letter.rank ? word(letter.rank) + " · " : ""
        const print = button(
          "",
          () => {
            byId("print-image").hidden = !file
            byId("print-frame").hidden = !!file
            if (file) {
              byId("print-image").src = picture.src
              byId("print-image").alt = note
            } else drawNightCard(byId("print-frame"), scene, letter.date)
            byId("print-place").textContent = rank + species.place[language]
            byId("print-note").textContent = note
            byId("print-date").textContent =
              new Date(letter.taken ?? letter.date).toLocaleString(language ? "en" : "zh-CN") +
              "　·　" +
              word("dafeiyu")
            byId("print-gear").textContent = letter.gear
              ? [letter.outfit, ...Object.values(letter.gear)]
                  .filter((v) => v && v !== "none")
                  .map(word)
                  .join(" / ")
              : ""
            if (letter.level) byId("print-gear").textContent += " / " + relicName(letter.relic, letter.level)
            byId("print-play").hidden = !letter.hunt || letter.at == null
            if (letter.at != null && letter.hunt) {
              byId("print-play").textContent = tr("回到这一刻", "Replay moment") + " · " + secs(letter.at)
              byId("print-play").onclick = () => task(() => openReplay(letter.hunt, Math.max(0, letter.at - 1.5)))
            }
            byId("print").showModal()
          },
          "letter-print",
        )
        print.append(
          picture,
          element(
            "small",
            "",
            rank +
              species.place[language] +
              "　·　" +
              new Date(letter.date).toLocaleDateString(language ? "en" : "zh-CN"),
          ),
          element("span", "photo-note", note),
        )
        return print
      }),
    )
    if (!letters.length)
      byId("letters").append(
        element(
          "p",
          "empty",
          tr(
            "信匣还是空的。等她在路上遇到有趣的事，就会寄照片回来。",
            "The letter box is empty. She’ll send a picture when something catches her eye.",
          ),
        ),
      )
  }
  byId("close-print").onclick = () => byId("print").close()
  function readVisibleMail() {
    if (state.camp?.unreadMail && canReadMail()) task(showLetters)
  }
  byId("print").onclose = readVisibleMail
  window.addEventListener("focus", readVisibleMail)

  return { showLetters, readVisibleMail }
}

import { recordedSpecies } from "../game/battle/catalog.js"
import { byId, button, task, element } from "./dom.js"
import { tr, language, word, secs, relicName, findings, legacyFindings, momentName } from "./words.js"

export function createLog(state, navigate, openReplay, openLab, writeNote) {
  async function showLog() {
    const all = await state.ledger.hunts()
    const photos = await state.ledger.photos()
    if (state.page !== "log") return
    const today = new Date(),
      yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    const date = state.diaryDay === "today" ? today : yesterday
    const entries = all.filter(
      (e) => state.diaryDay === "all" || new Date(e.date).toDateString() === date.toDateString(),
    )
    byId("days").replaceChildren(
      ...[
        ["today", tr("今天", "Today")],
        ["yesterday", tr("昨天", "Yesterday")],
        ["all", tr("全部狩猎", "All hunts")],
      ].map(([id, label]) => {
        const b = button(label, () => {
          state.diaryDay = id
          task(showLog)
        })
        b.setAttribute("aria-pressed", String(state.diaryDay === id))
        return b
      }),
    )
    const victories = new Set(entries.filter((e) => e.result === "won").map((e) => recordedSpecies(e).id)).size
    const moves = entries.reduce((n, e) => n + (e.unlocked?.length ?? 0), 0)
    byId("day-summary").textContent = tr(
      "讨伐 " + victories + " 种魔物　·　习得 " + moves + " 个模组",
      victories + " species subdued　·　" + moves + " new modules",
    )
    const photoCount = photos.filter(
      (p) => state.diaryDay === "all" || new Date(p.date).toDateString() === date.toDateString(),
    ).length
    const parts = entries.filter((e) => e.part).length
    const wins = entries.filter((e) => e.result === "won").length
    const scales = entries.reduce((n, e) => n + e.reward, 0)
    const fishing = entries.filter((e) => e.anecdote === "fishing").length * 30
    byId("day-summary").textContent +=
      " · " +
      tr(
        "胜利 " + wins + " 场 · 部位破坏 " + parts + " 次 · 照片 " + photoCount + " 张 · 鳞片 " + scales + " 枚",
        wins + " wins · " + parts + " breaks · " + photoCount + " photos · " + scales + " scales",
      ) +
      (fishing ? tr(" · 摸鱼 " + fishing + " 分钟", " · Fishing " + fishing + " min") : "")
    byId("hunt-count").textContent = entries.length + tr(" 场狩猎", " hunts")
    byId("entries").replaceChildren(...entries.map(huntEntry))
    if (!entries.length)
      byId("entries").append(
        element(
          "p",
          "empty",
          tr(
            "这一天还没有狩猎记录。大肥鱼归来后，就能在这里回看交手的经过。",
            "No hunts recorded for this day. Her battle log will be here when she returns.",
          ),
        ),
      )
  }
  function huntEntry(entry) {
    const species = recordedSpecies(entry)
    const card = element("article", "entry")
    card.append(
      element("small", "", new Date(entry.date).toLocaleString(language ? "en" : "zh-CN")),
      element("h2", "", species.name[language] + " · " + word(entry.result)),
      element(
        "p",
        "entry-info",
        Object.values(entry.gear)
          .filter((id) => id !== "none")
          .map(word)
          .join(" / ") +
          " · +" +
          entry.reward +
          " " +
          word("shards"),
      ),
      button(
        tr("观看完整回放", "Watch full replay") + " · " + secs(entry.duration),
        () => task(() => openReplay(entry.id, 0)),
        "text-button",
      ),
    )
    if (entry.legs > 1) card.append(element("small", "", word(entry.itinerary) + " · " + entry.leg + "/" + entry.legs))
    if (entry.rank) card.append(element("p", "hint", relicName(entry.relic, entry.rank)))
    if (entry.prints)
      card.append(
        button(
          tr("查看本场照片", "Photos from this hunt") + " · " + entry.prints,
          () => {
            state.albumHunt = entry.id
            navigate("album")
          },
          "text-button",
        ),
      )
    if (entry.trait) card.append(element("p", "aside-note", word(entry.trait) + " · " + word(entry.mood)))
    if (entry.anecdote) card.append(element("p", "aside-note", word(entry.anecdote)))
    if (entry.part)
      card.append(
        element(
          "p",
          "loot",
          species.part[language] +
            " ×1" +
            (entry.unlocked?.length ? " · " + tr("习得", "Learned ") + entry.unlocked.map(word).join(" / ") : ""),
        ),
      )
    if (entry.discovery)
      card.append(
        element(
          "p",
          "discovery",
          (entry.version >= 4 ? findings : legacyFindings)[entry.target][language] +
            (entry.version >= 4 && species.outfit ? " · " + word(species.outfit) : ""),
        ),
      )
    if (entry.moments?.length) {
      const timeline = element("details", "hunt-events")
      timeline.append(element("summary", "", tr("交战经过", "Battle events") + " · " + entry.moments.length))
      for (const e of entry.moments)
        timeline.append(
          button(
            secs(e.time) + "　" + momentName(e, entry.target),
            () => task(() => openReplay(entry.id, Math.max(0, e.time - 1))),
            "text-button",
          ),
        )
      card.append(timeline)
    }
    card.append(button(tr("记一笔", "Add note"), () => writeNote(entry), "text-button"))
    if (entry.version >= 6) card.append(button(word("lab"), () => task(() => openLab(entry.id)), "text-button"))
    return card
  }
  return showLog
}

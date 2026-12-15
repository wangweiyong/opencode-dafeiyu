import { HuntBeast } from "../art/rig.js"
import { beastSequence, beastSignatures, drawBeastStudy } from "../art/study.js"
import { huntSpecies, recordedSpecies } from "../game/battle/catalog.js"
import { huntSlots } from "../game/build/loadout.js"
import { huntLengths } from "../game/expedition/route.js"
import { byId, button, reduced, element, task, notify } from "./dom.js"
import { battleTime } from "../game/expedition/stage.js"
import { tr, language, word, relicName, secs } from "./words.js"

export function createSatchel(state, update, navigate, playTape) {
  let previewId, previewFrame
  async function monsterPreview(index) {
    if (previewId === index) return
    previewId = index
    cancelAnimationFrame(previewFrame)
    const species = huntSpecies[index]
    const beast = new HuntBeast(species.id)
    const field = new Image()
    field.src = "./pet-sprites/field-" + (species.field ?? species.id) + ".webp"
    const canvas = byId("monster")
    const button = byId("study-move")
    button.disabled = true
    await Promise.all([field.decode(), beast.ready])
    if (previewId !== index) return
    button.disabled = false
    const attack = beastSequence(index, beastSignatures[index])
    const idle = beastSequence(index, "idle")
    const duration = attack.reduce((time, part) => time + part[1], 0)
    let started = -Infinity
    function paint(now) {
      if (state.page !== "camp" || previewId !== index) {
        if (previewId === index) previewId = undefined
        return
      }
      const time = (now - started) / 1000
      const acting = time < duration
      const w = canvas.clientWidth * 2,
        h = canvas.clientHeight * 2
      if (w && h && (canvas.width !== w || canvas.height !== h)) {
        canvas.width = w
        canvas.height = h
      }
      drawBeastStudy(canvas, beast, field, index, acting ? attack : idle, acting ? time : (now / 1000) % 1.7)
      if (acting || !reduced.matches) previewFrame = requestAnimationFrame(paint)
    }
    button.onclick = () => {
      cancelAnimationFrame(previewFrame)
      started = performance.now()
      paint(started)
    }
    paint(performance.now())
  }
  function showRoute() {
    const n = state.camp.target,
      species = huntSpecies[n]
    byId("last-hunt").hidden = !state.latest
    if (state.latest)
      byId("last-hunt").textContent =
        tr("上次归来 · ", "Last return · ") +
        recordedSpecies(state.latest).name[language] +
        " / " +
        word(state.latest.result) +
        " →"
    byId("itinerary").value = state.camp.itinerary
    byId("start-trip").disabled = !!state.active
    byId("schedule").disabled = state.camp.plan.length >= 5
    byId("plan").replaceChildren(
      element(
        "small",
        "",
        tr(
          "最多排 5 趟，按加入时的配装依次出发。远足和漫游每场多带 1 枚鳞片，漫游有机会遇到隐藏事件。",
          "Queue up to 5 trips with saved kits. Longer trips earn an extra scale per hunt. Two-hour trips can reveal secret scenes.",
        ),
      ),
      ...state.camp.plan.map((trip, i) => {
        const row = element("div", "row")
        row.append(
          element(
            "span",
            "",
            i +
              1 +
              " · " +
              huntSpecies[trip.target].name[language] +
              " / " +
              word(trip.itinerary) +
              " / " +
              word(trip.gear.finish),
          ),
          button(tr("取消", "Remove"), () => task(() => update(state.ledger.cancel(i))), "text-button"),
        )
        return row
      }),
    )
    byId("poster").dataset.target = n
    byId("chapter").textContent = tr("主线调查 0", "SURVEY 0") + (n + 1) + " / 0" + huntSpecies.length
    byId("monster").setAttribute("aria-label", species.name[language])
    byId("study-move").textContent = tr("▶ 看招式", "▶ Preview move")
    monsterPreview(n).catch(() => notify(tr("魔物预览载入失败", "Could not load monster preview")))
    byId("species").textContent = species.name[language]
    byId("place").textContent = species.place[language]
    byId("clue").textContent = species.clue[language]
    byId("kit-list").replaceChildren(
      ...Object.keys(huntSlots)
        .filter((slot) => state.camp.gear[slot] !== "none")
        .map((slot) => {
          const value = state.camp.gear[slot]
          const row = element("div", "kit-row")
          row.append(element("span", "", word(slot)), element("strong", "", word(value)))
          return row
        }),
    )
    if (state.camp.relic !== "none")
      byId("kit-list").append(element("small", "", relicName(state.camp.relic, state.camp.relics[state.camp.relic])))
    byId("cleared").textContent = state.camp.cleared.length + " / " + huntSpecies.length + " " + tr("已讨伐", "subdued")
    byId("routes").replaceChildren(
      ...huntSpecies.map((s, i) => {
        const locked = i > 0 && !state.camp.cleared.includes(i - 1)
        const item = button("", () => task(() => update(state.ledger.target(i))), "route")
        item.disabled = locked
        item.setAttribute("aria-pressed", String(i === n))
        const desc = element("span")
        desc.append(
          element("strong", "", s.name[language]),
          element("small", "", locked ? tr("讨伐前一只后解锁", "Clear previous hunt") : s.place[language]),
        )
        item.append(element("span", "ordinal", "0" + (i + 1)), desc)
        return item
      }),
    )
  }
  function status() {
    if (!state.camp) return
    const now = Date.now()
    byId("trail-status").hidden = !state.active
    byId("travel").hidden = !state.active
    byId("watch").hidden =
      !state.active || now < state.active.battleAt || battleTime(state.active, now) >= state.active.duration
    if (!state.active) {
      byId("progress").textContent = state.camp.latest
        ? tr("她正在家歇脚，歇够了会再出门。", "She is resting at home until her next outing.")
        : tr("她还在屋里收拾，过一会儿就会自己出门。", "She is getting ready and will head out on her own.")
      return
    }
    const stage =
      now < state.active.battleAt
        ? tr("沿足迹前进", "Following tracks")
        : now < state.active.battleAt + (state.active.battleSpan ?? state.active.duration) * 1000
          ? tr("正在与魔物交锋", "Engaged with the monster")
          : tr("沿小路回家", "On the way home")
    const message =
      (state.active.legs > 1 ? state.active.leg + "/" + state.active.legs + " · " : "") +
      stage +
      " · " +
      secs(Math.ceil((state.active.returns - now) / 1000))
    const trail = recordedSpecies(state.active).place[language] + " · " + message
    if (byId("trail-status").textContent !== trail) byId("trail-status").textContent = trail
    if (byId("progress").textContent !== trail) byId("progress").textContent = trail
    byId("travel").max = state.active.returns - state.active.started
    byId("travel").value = now - state.active.started
  }
  byId("watch").onclick = () => {
    const trip = state.active
    if (trip) task(() => playTape(trip, Math.max(0, battleTime(trip, Date.now())), true))
  }
  byId("start-trip").onclick = () => task(() => update(state.ledger.start()))
  byId("schedule").onclick = () => task(() => update(state.ledger.schedule()))
  for (const id of Object.keys(huntLengths)) byId("itinerary").add(new Option(word(id), id))
  byId("itinerary").onchange = (event) => {
    const itinerary = event.target.value
    task(() => update(state.ledger.itinerary(itinerary)))
  }
  byId("last-hunt").onclick = () => {
    state.diaryDay = "all"
    navigate("log")
  }
  function stopPreview() {
    cancelAnimationFrame(previewFrame)
    previewId = undefined
  }
  return { showRoute, status, stopPreview }
}

import { recordedSpecies } from "../game/battle/catalog.js"
import { huntSlots, canEquip } from "../game/build/loadout.js"
import { compareBuilds } from "../game/training/comparison.js"
import { byId, element, button, task, notify } from "./dom.js"
import { word, tr, language } from "./words.js"

export function createLab(state, update, playTape) {
  const dialog = byId("lab")
  byId("lab-back").onclick = () => dialog.close()
  dialog.onclose = () => {
    byId("lab-results").replaceChildren()
    byId("lab-controls").replaceChildren()
  }
  return async function openLab(id) {
    const tape = await state.ledger.read("replays", id)
    const gear = { ...tape.gear }
    const controls = byId("lab-controls")
    const results = byId("lab-results")
    const select = element("select")
    select.ariaLabel = word("presets")
    for (let i = 0; i < 3; i++)
      select.add(
        new Option(
          word("presets") + " " + (i + 1) + (state.camp.presets[i] ? tr(" · 覆盖", " · Replace") : ""),
          String(i),
        ),
      )
    const trial = { gear, target: tape.target, relic: tape.relic ?? "none" }
    const queue = button(word("schedule") + " · " + word(state.camp.itinerary), () =>
      task(async () => {
        const result = await state.ledger.queueTrial(trial)
        await update(result)
        if (result.result) dialog.close()
        else notify(tr("请检查行程是否已满，或模组是否已解锁。", "Check the queue and module unlocks."))
      }),
    )
    queue.disabled = state.camp.plan.length >= 5
    const save = button(tr("保存为预设", "Save kit"), () =>
      task(async () => {
        const result = await state.ledger.save(Number(select.value), trial)
        await update(result)
        if (result.result) dialog.close()
      }),
    )
    byId("lab-title").textContent = word("lab") + " · " + recordedSpecies(tape).name[language]
    byId("lab-help").textContent = tr(
      "沿用这场的属性和潮印，左右两组使用相同种子。试炼没有掉落，也不改变行程。",
      "Original stats and sigil. Matched seeds, no rewards or itinerary changes.",
    )
    if (!tape.seed)
      byId("lab-help").textContent += tr(
        " 旧录像没有种子，对照从 9901 开始。",
        " This older replay has no seed. Comparisons start at 9901.",
      )
    const slotInputs = Object.entries(huntSlots).map(([slot, choices]) => {
      const row = element("label", "row", word(slot))
      const input = element("select")
      input.id = "trial-" + slot
      for (const key of choices) input.add(new Option(word(key), key))
      input.value = gear[slot]
      input.onchange = () => {
        gear[slot] = input.value
        refresh()
      }
      row.append(input)
      return row
    })
    function refresh() {
      results.replaceChildren()
      for (const input of controls.querySelectorAll("[id^=trial-]")) {
        const slot = input.id.slice(6)
        for (const option of input.options) option.disabled = !canEquip({ ...state.camp, gear }, slot, option.value)
      }
    }
    function run(count) {
      const groups = compareBuilds(tape, gear, count)
      results.replaceChildren(
        ...groups.map(({ totals, fights }, index) => {
          const side = element("article", "panel")
          side.append(element("h3", "", index ? tr("调整后", "Trial") : tr("原配装", "Original")))
          const labels = [
            tr("胜场", "Wins"),
            tr("破坏场次", "Breaks"),
            tr("被打断", "Interrupted"),
            tr("反击命中", "Counters"),
            tr("总受伤", "Damage taken"),
          ]
          side.append(
            element(
              "p",
              "hint",
              Object.values(totals)
                .map((v, i) => labels[i] + " " + v)
                .join(" · "),
            ),
          )
          for (const fight of fights) {
            const line = button(
              "▶ " +
                fight.seed +
                "  " +
                word(fight.result) +
                (fight.part ? tr(" · 破坏", " · Break") : "") +
                "  " +
                fight.duration.toFixed(2) +
                " s",
              () => task(() => playTape(fight, 0)),
              "text-button",
            )
            side.append(line)
          }
          return side
        }),
      )
    }
    const actions = element("div", "choices")
    actions.append(
      button(tr("对照 1 场", "Compare 1"), () => run(1)),
      button(tr("对照 10 场", "Compare 10"), () => run(10)),
      select,
      save,
      queue,
    )
    controls.replaceChildren(...slotInputs, actions)
    refresh()
    dialog.showModal()
  }
}

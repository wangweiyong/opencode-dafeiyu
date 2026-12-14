import { animateHuntPose } from "../art/motion.js"
import { huntSkills, huntSpecies } from "../game/battle/catalog.js"
import { relicRecipe, huntSlots, canEquip, trainingCost } from "../game/build/loadout.js"
import { trainingBonus } from "../game/build/training.js"
import { byId, reduced, element, button, task } from "./dom.js"
import { word, tr, relicName, hints, language } from "./words.js"

export function createWorkshop(state, update) {
  let preview
  function previewMove(value) {
    const form = value === "sword" ? "parry" : value === "pierce" ? "thrust" : value
    const skill = huntSkills[form]
    if (!skill) return
    preview?.cancel()
    byId("preview-label").textContent = word(form)
    preview = animateHuntPose(byId("skill-preview"), form, skill.row, skill.duration, reduced.matches, "forwards")
  }
  function renderCollection() {
    byId("presets").replaceChildren(
      ...[0, 1, 2].map((i) => {
        const kit = state.camp.presets[i]
        const row = element("div", "train-row")
        const info = element("div")
        info.append(element("strong", "", tr("方案 ", "Set ") + (i + 1)))
        if (kit)
          info.append(
            element(
              "small",
              "",
              [kit.gear.finish, kit.gear.style, kit.relic]
                .filter((v) => v !== "none")
                .map(word)
                .join(" · "),
            ),
          )
        const save = button(kit ? tr("覆盖", "Replace") : tr("保存", "Save"), () =>
          task(() => update(state.ledger.save(i))),
        )
        const use = button(tr("套用", "Load"), () =>
          task(async () => {
            await update(state.ledger.apply(i))
            previewMove(state.camp.gear.finish)
          }),
        )
        use.disabled = !kit
        const actions = element("div", "choices")
        actions.append(save, use)
        row.append(info, actions)
        return row
      }),
    )
    const clear = button(tr("卸下潮印", "Unequip"), () => task(() => update(state.ledger.equip("none"))), "text-button")
    clear.disabled = state.camp.relic === "none"
    byId("relics").replaceChildren(
      ...huntSpecies.flatMap((s, i) => {
        if (i && !state.camp.cleared.includes(i - 1)) return []
        const recipe = relicRecipe(state.camp, s.id)
        const item = element("div", "gear-group")
        item.append(element("strong", "", relicName(s.id, recipe.level)), element("p", "hint", hints[s.id][language]))
        const actions = element("div", "choices")
        const wear = button(state.camp.relic === s.id ? tr("已佩戴", "Equipped") : tr("佩戴", "Equip"), () =>
          task(() => update(state.ledger.equip(s.id))),
        )
        wear.disabled = !recipe.level || state.camp.relic === s.id
        actions.append(wear)
        if (recipe.level < 3) {
          const craft = button(
            (recipe.level ? tr("强化", "Upgrade") : tr("制作", "Forge")) +
              " · " +
              s.part[language] +
              " ×" +
              recipe.parts +
              " + " +
              word("shards") +
              " ×" +
              recipe.scales,
            () => task(() => update(state.ledger.forge(s.id))),
          )
          craft.disabled = !recipe.ready
          actions.append(craft)
        }
        item.append(actions)
        return [item]
      }),
      clear,
    )
  }

  function renderBench() {
    renderCollection()
    byId("bench-resources").textContent = ["dew", "coins", "shards"]
      .map((id) => word(id) + " " + state.camp[id])
      .join("　·　")
    byId("income").textContent = tr(
      "相伴每分钟获得潮露、金币、经验各 1；每升一级加赠 5 滴潮露。",
      "Each minute earns 1 dew, coin and XP. Each level adds 5 dew.",
    )
    byId("gear").replaceChildren(
      ...Object.entries(huntSlots).map(([slot, values]) => {
        const group = element("div", "gear-group")
        const row = element("label", "row", word(slot))
        const selected = state.camp.gear[slot]
        const choices = element("select")
        choices.id = "slot-" + slot
        for (const v of values) {
          const source = huntSpecies.find((s) => s.unlock === v)
          const locked =
            source && !state.camp.skills.includes(v)
              ? source.part[language]
              : v === "hammer" && !state.camp.crafted
                ? word("forge")
                : ""
          const option = new Option(word(v) + (locked ? " · " + locked : ""), v)
          option.disabled = !canEquip(state.camp, slot, v)
          choices.add(option)
        }
        choices.value = selected
        choices.onchange = () => {
          const v = choices.value
          task(async () => {
            await update(state.ledger.configure(slot, v))
            previewMove(v)
            byId(choices.id).focus({ preventScroll: true })
          })
        }
        row.append(choices)
        group.append(row, element("p", "hint", hints[selected][language]))
        return group
      }),
    )
    byId("training").replaceChildren(
      ...["vitality", "technique"].map((stat) => {
        const row = element("div", "train-row"),
          info = element("div")
        info.append(
          element("strong", "", word(stat) + "  Lv." + state.camp[stat]),
          element(
            "small",
            "",
            stat === "vitality"
              ? tr("生命 / 体力上限", "HP / stamina") +
                  " " +
                  (85 + Math.round(trainingBonus(state.camp[stat]) * 12)) +
                  " / " +
                  (85 + Math.round(trainingBonus(state.camp[stat]) * 6))
              : tr("伤害", "Damage") + " +" + (trainingBonus(state.camp[stat]) * 9).toFixed(1) + "%",
          ),
        )
        const cost = trainingCost(state.camp[stat])
        const currency = stat === "vitality" ? "dew" : "coins"
        const train = button(tr("训练", "Train") + " · " + cost + " " + word(currency), () =>
          task(() => update(state.ledger.train(stat))),
        )
        train.disabled = state.camp[currency] < cost
        row.append(info, train)
        return row
      }),
    )
    byId("craft").textContent =
      word("hammer") + " · " + (state.camp.crafted ? tr("已制作", "Crafted") : "2 " + word("shards"))
    byId("craft").disabled = state.camp.crafted || state.camp.shards < 2
    byId("materials").textContent = huntSpecies
      .filter((s) => state.camp.materials[s.id])
      .map((s) => s.part[language] + " ×" + state.camp.materials[s.id])
      .join(" · ")
    byId("wardrobe").replaceChildren(
      ...state.camp.clothes.map((v) => {
        const item = button(word(v), () => task(() => update(state.ledger.dress(v))))
        item.setAttribute("aria-pressed", String(v === state.camp.outfit))
        return item
      }),
    )
    if (!byId("preview-label").textContent) previewMove(state.camp.gear.finish)
  }
  byId("craft").onclick = () =>
    task(async () => {
      await update(state.ledger.craft())
      previewMove("hammer")
    })

  return renderBench
}

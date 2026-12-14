import { huntSpecies } from "./battle/catalog.js"
import { validKit, canEquip, forgeRelic } from "./build/loadout.js"
import { train } from "./build/training.js"
import { depart } from "./expedition/departure.js"
import { advance, arrive } from "./expedition/journey.js"
import { expeditionPlan, huntLengths } from "./expedition/route.js"
import { openArchive } from "./storage/indexeddb.js"

// The journal submits commands. Each command observes the camp and writes its effects in one transaction.
export async function openHuntLedger() {
  const storage = await openArchive()
  const change = storage.change
  return {
    read: storage.read,
    photos: () => storage.all("postcards"),
    hunts: async () => (await storage.all("hunts")).sort((a, b) => b.date - a.date),
    inbox: (markRead) =>
      change(["postcards"], (camp, archive) => {
        if (markRead) camp.unreadMail = 0
        return archive.all("postcards")
      }),
    tick: () => change(["replays", "postcards"], advance),
    arrive: (hunt) =>
      change(["hunts", "postcards", "replays"], (camp, archive, now) => arrive(camp, archive, now, hunt)),
    start: () =>
      change(["replays"], (camp, archive, now) => {
        if (!camp.active) return depart(camp, archive, now, expeditionPlan(camp))
      }),
    schedule: () =>
      change([], (camp) => {
        if (camp.plan.length < 5) camp.plan.push(expeditionPlan(camp))
      }),
    cancel: (index) =>
      change([], (camp) => {
        camp.plan.splice(index, 1)
      }),
    save: (index, trial) =>
      change([], (camp) => {
        if (![0, 1, 2].includes(index)) return
        const kit = trial ?? camp
        if (!validKit(camp, kit)) return
        camp.presets[index] = { gear: { ...kit.gear }, relic: kit.relic }
        return true
      }),
    queueTrial: (kit) =>
      change([], (camp) => {
        if (camp.plan.length >= 5 || !validKit(camp, kit)) return
        if (!huntSpecies[kit.target] || (kit.target > 0 && !camp.cleared.includes(kit.target - 1))) return
        camp.plan.push(expeditionPlan({ ...camp, ...kit }))
        return true
      }),
    apply: (index) =>
      change([], (camp) => {
        const kit = camp.presets[index]
        if (!kit) return
        camp.gear = { ...kit.gear }
        camp.relic = kit.relic
      }),
    forge: (id) => change([], (camp) => forgeRelic(camp, id)),
    equip: (id) =>
      change([], (camp) => {
        if (id === "none" || camp.relics[id]) camp.relic = id
      }),
    configure: (slot, value) =>
      change([], (camp) => {
        if (canEquip(camp, slot, value)) camp.gear[slot] = value
      }),
    itinerary: (value) =>
      change([], (camp) => {
        if (Object.hasOwn(huntLengths, value)) camp.itinerary = value
      }),
    dress: (value) =>
      change([], (camp) => {
        if (camp.clothes.includes(value)) camp.outfit = value
      }),
    target: (value) =>
      change([], (camp) => {
        if (huntSpecies[value] && (value === 0 || camp.cleared.includes(value - 1))) camp.target = value
      }),
    train: (stat) => change([], (camp) => train(camp, stat)),
    craft: () =>
      change([], (camp) => {
        if (camp.crafted || camp.shards < 2) return
        camp.shards -= 2
        camp.crafted = true
      }),
  }
}

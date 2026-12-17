import { validKit, canEquip, forgeRelic } from "./build/loadout.js"
import { train } from "./build/training.js"
import { advance } from "./expedition/journey.js"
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
    tick: () => change(["hunts", "replays", "postcards"], advance),
    save: (index, trial) =>
      change([], (camp) => {
        if (![0, 1, 2].includes(index)) return
        const kit = trial ?? camp
        if (!validKit(camp, kit)) return
        camp.presets[index] = { gear: { ...kit.gear }, relic: kit.relic }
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
    dress: (value) =>
      change([], (camp) => {
        if (camp.clothes.includes(value)) camp.outfit = value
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

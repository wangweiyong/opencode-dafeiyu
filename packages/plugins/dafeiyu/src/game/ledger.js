import { hunter } from "../hunt/hunter.js"
import { advance, depart } from "./expedition/journey.js"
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
    depart: () => change(["replays"], depart),
    equip(kit) {
      hunter(kit)
      return change([], (camp) => {
        camp.loadout = [...kit]
      })
    },
    dress: (value) =>
      change([], (camp) => {
        if (camp.clothes.includes(value)) camp.outfit = value
      }),
  }
}

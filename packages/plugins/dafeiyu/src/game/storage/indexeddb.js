import { accrue } from "../build/training.js"
import { upgradeHuntCamp, newCamp } from "../expedition/camp.js"
import { historicLetters } from "../memory/postcards.js"

function journalRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function openArchive() {
  const boot = Date.now()
  const opening = indexedDB.open("dafeiyu-hunting-journal", 2)
  opening.onupgradeneeded = (event) => {
    const db = opening.result
    const letters = db.createObjectStore("postcards")
    if (event.oldVersion === 0) {
      for (const name of ["camp", "replays", "hunts"]) db.createObjectStore(name)
      return
    }
    const old = opening.transaction.objectStore("album")
    old.name = "hunts"
    const records = old.openCursor()
    records.onsuccess = () => {
      const row = records.result
      if (!row) return
      const entry = row.value
      for (const letter of historicLetters(entry)) letters.add(letter, letter.id)
      // Preserve archived battle stills with their timestamps on the combat record.
      entry.stills = entry.photos
      delete entry.photos
      row.update(entry)
      row.continue()
    }
  }
  const db = await journalRequest(opening)
  db.onversionchange = () => db.close()
  // Read the current camp inside each write transaction. Multiple windows can never pay out a hunt twice.
  async function change(stores, edit) {
    const tx = db.transaction(["camp", ...stores], "readwrite")
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error ?? new Error("Journal write interrupted"))
    })
    const table = tx.objectStore("camp")
    const camp = upgradeHuntCamp((await journalRequest(table.get("camp"))) ?? newCamp())
    const now = Date.now()
    accrue(camp, boot, now)
    const archive = {
      add: (store, record) => tx.objectStore(store).add(record, record.id),
      all: (store) => journalRequest(tx.objectStore(store).getAll()),
    }
    const result = edit(camp, archive, now)
    table.put(camp, "camp")
    await done
    return { camp, result }
  }
  const read = (table, key) => journalRequest(db.transaction(table).objectStore(table).get(key))
  const all = (name) => journalRequest(db.transaction(name).objectStore(name).getAll())
  return { read, change, all }
}

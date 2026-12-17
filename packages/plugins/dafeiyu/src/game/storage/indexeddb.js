import { recordedSpecies } from "../battle/catalog.js"
import { accrue } from "../build/training.js"
import { upgradeHuntCamp, newCamp } from "../expedition/camp.js"
import { historicLetters } from "../memory/postcards.js"

function journalRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// V2 snapshots have a replay timestamp but no illustration. Night cards have neither.
function removeReplayPrints(tx) {
  const letters = tx.objectStore("postcards")
  const hunts = tx.objectStore("hunts")
  const camps = tx.objectStore("camp")
  const all = letters.getAll()
  all.onsuccess = () => {
    const snapshots = all.result.filter((p) => p.hunt && p.at != null && !p.file)
    if (!snapshots.length) return
    const removed = new Set(snapshots.map((p) => p.id))
    for (const id of removed) letters.delete(id)
    const kept = all.result.filter((p) => !removed.has(p.id))
    for (const id of new Set(snapshots.map((p) => p.hunt))) {
      const entry = hunts.get(id)
      entry.onsuccess = () => {
        if (!entry.result) return
        entry.result.prints = kept.filter((p) => p.hunt === id).length
        hunts.put(entry.result, id)
      }
    }
    const current = camps.get("camp")
    current.onsuccess = () => {
      const camp = current.result
      if (!camp) return
      const keys = new Set(snapshots.map((p) => recordedSpecies(p).id + "/" + p.scene))
      camp.collected = camp.collected.filter((key) => !keys.has(key))
      // Deliveries from the same hunt arrive together. Unread mail covers the newest deliveries.
      const newest = all.result.sort((a, b) => b.date - a.date)
      camp.unreadMail = newest.slice(0, camp.unreadMail ?? 0).filter((p) => !removed.has(p.id)).length
      if (removed.has(camp.latestLetter)) camp.latestLetter = newest.find((p) => !removed.has(p.id))?.id
      camps.put(camp, "camp")
    }
  }
}

export async function openArchive() {
  const boot = Date.now()
  const opening = indexedDB.open("dafeiyu-hunting-journal", 3)
  opening.onupgradeneeded = (event) => {
    if (event.oldVersion === 2) return removeReplayPrints(opening.transaction)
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

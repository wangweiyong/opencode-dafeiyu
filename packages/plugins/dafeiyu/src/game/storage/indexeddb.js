import { newCamp } from "../expedition/camp.js"

function journalRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function openArchive() {
  const opening = indexedDB.open("dafeiyu-hunting-journal", 6)
  opening.onupgradeneeded = (event) => {
    if (event.oldVersion >= 6) return
    // Version 6 starts a fresh campaign. Earlier recordings use incompatible battle frames.
    const db = opening.result
    for (const name of Array.from(db.objectStoreNames)) db.deleteObjectStore(name)
    for (const name of ["camp", "replays", "hunts", "postcards"]) db.createObjectStore(name)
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
    const camp = (await journalRequest(table.get("camp"))) ?? newCamp()
    const archive = {
      read: (store, key) => journalRequest(tx.objectStore(store).get(key)),
      add: (store, record) => tx.objectStore(store).add(record, record.id),
      all: (store) => journalRequest(tx.objectStore(store).getAll()),
    }
    const result = await edit(camp, archive, Date.now())
    table.put(camp, "camp")
    await done
    return { camp, result }
  }
  const read = (table, key) => journalRequest(db.transaction(table).objectStore(table).get(key))
  const all = (name) => journalRequest(db.transaction(name).objectStore(name).getAll())
  return { read, change, all }
}

import { recordedSpecies } from "../battle/catalog.js"

export function collectMail(camp, archive, letter) {
  archive.add("postcards", letter)
  camp.latestLetter = letter.id
  camp.unreadMail = (camp.unreadMail ?? 0) + 1
}

export function deliverLetter(camp, archive, now) {
  const letter = camp.active?.letter
  if (!letter || now < letter.date) return
  collectMail(camp, archive, letter)
  camp.lastStory ??= {}
  camp.lastStory[recordedSpecies(letter).id] = letter.scene
  delete camp.active.letter
}

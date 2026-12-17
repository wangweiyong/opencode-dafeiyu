import { recordedSpecies } from "../battle/catalog.js"

function nightScene(target) {
  return target % 2 ? "stars" : "whale"
}

export function collectibleScenes(species, target) {
  const night = nightScene(target)
  return species.post ? [night] : ["part", "summit", night]
}

export function huntMemories(camp, hunt, receipt) {
  const species = recordedSpecies(hunt)
  const memory = (camp.memory ??= { losses: {}, curious: 0, brave: 0, sleepy: 0 })
  const won = hunt.result === "won"
  const losses = (memory.losses[species.id] = won ? 0 : (memory.losses[species.id] ?? 0) + 1)
  const knock = hunt.events.find((e) => e.hit === "hurt" && e.stagger)
  const part = hunt.events.find((e) => e.part)
  const finish = hunt.frames.at(-1)
  const close = won && finish.fish.hp <= hunt.hp * 0.05
  const photos = []
  function add(scene, at, file) {
    const key = species.id + "/" + scene
    if (camp.collected.includes(key)) return
    camp.collected.push(key)
    const taken =
      at == null ? undefined : Math.round(hunt.battleAt + hunt.battleSpan * 1000 * Math.min(1, at / hunt.duration))
    photos.push({
      taken,
      id: hunt.id + "/" + scene,
      hunt: hunt.id,
      date: hunt.returns,
      version: hunt.version,
      target: hunt.target,
      at: at == null ? undefined : Math.min(hunt.duration, at),
      scene,
      rank: "rare",
      file,
      gear: hunt.gear,
      outfit: hunt.outfit,
      relic: hunt.relic,
      level: hunt.rank,
    })
  }
  if (!species.post && part) add("part", part.time, species.id + "-part")
  if (!species.post && receipt.discovery) add("summit", hunt.duration, species.id + "-summit")
  if (hunt.anecdote === "stars" || hunt.anecdote === "whale") add(hunt.anecdote)
  if (won || part) memory.brave++
  if (losses || hunt.itinerary === "roam") memory.sleepy++
  if (hunt.anecdote) memory.curious++
  receipt.trait =
    memory.brave > memory.sleepy && memory.brave >= memory.curious
      ? "brave"
      : memory.sleepy > memory.curious
        ? "sleepy"
        : "curious"
  receipt.mood =
    losses >= 3 ? "practice" : close ? "exhausted" : part ? "proud" : won ? "imitate" : knock ? "dizzy" : receipt.trait
  if (hunt.events.some((e) => e.stagger && e.move === "ram")) memory.dream = hunt.returns
  memory.home = { at: hunt.returns + 45000, mood: receipt.mood }
  receipt.prints = photos.length
  return photos
}

export function dailyMemory(camp, now) {
  const memory = camp.memory
  if (!memory || camp.active) return
  if (memory.dream && new Date(memory.dream).toDateString() !== new Date(now).toDateString()) {
    delete memory.dream
    return "dream"
  }
  if (memory.home && now >= memory.home.at) {
    const mood = memory.home.mood
    delete memory.home
    return mood
  }
}

export function travelStory(camp, minutes) {
  if (minutes >= 120 && Math.random() < 0.14) return nightScene(camp.target)
  const memory = camp.memory
  if (Math.random() > (minutes >= 120 ? 1 : minutes >= 60 ? 0.8 : minutes ? 0.5 : 0.12)) return
  const options = ["snack", "stone", "chase"]
  if (minutes >= 30) options.push("fishing")
  if (memory?.sleepy > memory?.brave) options.push("nap", "nap")
  if (memory?.brave) options.push("rescue")
  return options[Math.floor(Math.random() * options.length)]
}

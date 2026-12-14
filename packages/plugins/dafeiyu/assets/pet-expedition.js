// Frames retain both combatants and effects. Playback never runs today's AI against an old loadout.
const huntCores = ["sword", "counter", "pierce", "cannon", "hammer", "spray", "charge", "thrust", "quick", "vault"]
const huntDefenses = ["slip", "retreat", "shield", "hide", "armor", "rest"]
const huntPassives = [
  "gills",
  "shell",
  "gather",
  "feather",
  "refund",
  "rhythm",
  "reset",
  "brace",
  "burst",
  "crusher",
  "flow",
  "chill",
  "range",
  "foam",
  "wind",
]
const huntSlots = {
  finish: huntCores,
  support: ["none", ...huntCores],
  evade: huntDefenses,
  reserve: ["none", ...huntDefenses],
  charm: huntPassives,
  link: ["none", ...huntPassives],
  synergy: ["none", ...huntPassives],
  style: ["bold", "careful", "patient", "breaker", "kite", "duelist"],
}
const extraSlots = { support: "none", reserve: "none", link: "none", synergy: "none" }
function canEquip(camp, slot, value) {
  if (!huntSlots[slot]?.includes(value)) return false
  if (value === "none") return true
  if (value === "hammer" && !camp.crafted) return false
  if (huntSpecies.some((s) => s.unlock === value) && !camp.skills.includes(value)) return false
  return !Object.entries(camp.gear).some(([key, current]) => key !== slot && current === value)
}
function trainingCost(level) {
  return 2 + level + Math.floor((level * level) / 2)
}
const huntLengths = { walk: 0, short: 30, long: 60, roam: 120 }
const huntLegs = { walk: 1, short: 1, long: 2, roam: 3 }
const newCamp = () => ({
  dew: 3,
  coins: 3,
  xp: 0,
  shards: 0,
  vitality: 0,
  technique: 0,
  trainedMs: 0,
  lastTick: Date.now(),
  crafted: false,
  plan: [],
  presets: [],
  relics: {},
  relic: "none",
  roster: 4,
  cleared: [],
  target: 0,
  active: null,
  gear: { ...extraSlots, evade: "retreat", finish: "sword", charm: "gills", style: "bold" },
  materials: {},
  skills: [],
  clothes: ["maid"],
  outfit: "maid",
  itinerary: "short",
  collected: [],
})
const huntRound = (n) => Math.round(n * 1000) / 1000

function recordHunt(camp, now) {
  const duel = new TidalHunt(camp)
  const frames = []
  for (let tick = 0; ; tick++) {
    if (tick % 2 === 0 || duel.result) {
      const f = duel.fish,
        b = duel.boss
      frames.push({
        time: huntRound(duel.time),
        fish: {
          x: huntRound(f.x),
          y: huntRound(f.y),
          angle: huntRound(f.angle),
          hp: f.hp,
          energy: Math.round(f.energy),
          action: f.action,
          protected: f.shield > 0,
          armored: f.armor > duel.time,
          age: huntRound(f.age),
          flash: huntRound(f.flash),
        },
        boss: {
          x: huntRound(b.x),
          y: huntRound(b.y),
          angle: huntRound(b.angle),
          hp: b.hp,
          move: b.move,
          stage: b.stage,
          duration: b.duration,
          age: huntRound(b.age),
          flash: huntRound(b.flash),
          enraged: b.enraged,
          broken: b.broken,
          part: b.part,
          charge: b.charge,
          slowed: b.slowUntil > duel.time,
          target: { x: huntRound(b.target.x), y: huntRound(b.target.y) },
        },
        shots: duel.shots.map((s) => ({ x: huntRound(s.x), y: huntRound(s.y), angle: huntRound(s.angle) })),
        splashes: duel.splashes.map((s) => ({ ...s, x: huntRound(s.x), y: huntRound(s.y), age: huntRound(s.age) })),
      })
    }
    if (duel.result) break
    duel.step(1 / 60)
  }
  const duration = frames.at(-1).time
  const part = duel.events.find((event) => event.part)
  const legs = huntLegs[camp.itinerary]
  const minutes = huntLengths[camp.itinerary] / legs
  const travel = minutes ? minutes * 60 - duration - 5 : 8 + camp.target * 4
  return {
    version: 6,
    frameRate: 30,
    id: crypto.randomUUID(),
    started: now,
    battleAt: now + (minutes ? travel * 0.22 : travel) * 1000,
    battleSpan: minutes ? travel * 0.72 + duration : duration,
    returns: now + (minutes ? minutes * 60000 : (travel + duration + 5) * 1000),
    duration,
    frames,
    events: duel.events,
    leg: camp.leg ?? 1,
    legs,
    relic: camp.relic,
    rank: camp.relics[camp.relic] ?? 0,
    anecdote: travelStory(camp, huntLengths[camp.itinerary]),
    part: !!part,
    outfit: camp.outfit,
    itinerary: camp.itinerary,
    result: duel.result,
    target: camp.target,
    gear: { ...camp.gear },
    hp: duel.health,
    bossHp: huntSpecies[camp.target].health,
    vitality: camp.vitality,
    technique: camp.technique,
  }
}

// Derive the gait from archived positions. Arbitrary seeks and older recordings use the same foot phase.
const huntStrides = new WeakMap()
function strideTracks(hunt) {
  if (huntStrides.has(hunt)) return huntStrides.get(hunt)
  const tracks = { view: { ...huntView } }
  // Size the lens once for the entire tape. Very wide archived encounters still fit both silhouettes.
  for (const { fish, boss } of hunt.frames) {
    tracks.view.width = Math.max(tracks.view.width, Math.abs(fish.x - boss.x) + 240)
    tracks.view.height = Math.max(tracks.view.height, Math.abs(fish.y - boss.y) + 215)
  }
  for (const who of ["fish", "boss"]) {
    const path = new Float64Array(hunt.frames.length)
    for (let i = 1; i < path.length; i++) {
      const a = hunt.frames[i - 1][who],
        b = hunt.frames[i][who]
      const walking = who === "fish" ? !a.action : a.stage === "stalk"
      path[i] = path[i - 1] + (walking ? huntDistance(a, b) : 0)
    }
    tracks[who] = path
  }
  huntStrides.set(hunt, tracks)
  return tracks
}

function recordedFrame(hunt, seconds) {
  const t = huntLimit(seconds, 0, hunt.duration)
  const swordStance = hunt.gear?.finish === "sword"
  const tracks = strideTracks(hunt)
  const cast = { species: hunt.target, version: hunt.version, swordStance, view: tracks.view }
  if (t === hunt.duration) return { ...hunt.frames.at(-1), ...cast }
  const i = Math.min(Math.floor(t * (hunt.frameRate ?? 12) + 0.00001), hunt.frames.length - 1)
  const a = hunt.frames[i],
    b = hunt.frames[Math.min(i + 1, hunt.frames.length - 1)]
  const mix = a === b ? 0 : huntLimit((t - a.time) / (b.time - a.time), 0, 1)
  const actor = (who) => {
    const first = a[who],
      next = b[who],
      path = tracks[who]
    const step = (path[i + 1] ?? path[i]) - path[i]
    const same = first.action === next.action && first.stage === next.stage && first.move === next.move
    const age = same && next.age >= first.age ? first.age + (next.age - first.age) * mix : first.age
    return {
      ...first,
      age,
      x: first.x + (next.x - first.x) * mix,
      y: first.y + (next.y - first.y) * mix,
      walking: step > 0.005,
      stride: path[i] + step * mix,
    }
  }
  const fish = actor("fish"),
    boss = actor("boss")
  if (hunt.version >= 2) {
    // A straight chord between two snapshots of a sidestep cuts inside the monster.
    const dx = fish.x - boss.x,
      dy = fish.y - boss.y
    const distance = Math.hypot(dx, dy / huntDepth)
    const reach = huntFishRadius + recordedSpecies(hunt).radius
    if (distance > 0 && distance < reach) {
      const x = boss.x + (dx * reach) / distance,
        y = boss.y + (dy * reach) / distance
      fish.x = huntBoundX(x, huntFishRadius)
      fish.y = huntLimit(y, 32, huntField.height - 32)
      boss.x += fish.x - x
      boss.y += fish.y - y
    }
  }
  return { ...a, time: t, ...cast, fish, boss }
}

function upgradeHuntCamp(camp) {
  camp.gear = { ...extraSlots, ...camp.gear }
  camp.plan ??= []
  camp.presets ??= []
  camp.relics ??= {}
  camp.relic ??= "none"
  camp.coins ??= camp.dew
  camp.xp ??= 0
  if (camp.roster === 4) return camp
  return {
    ...newCamp(),
    ...camp,
    roster: 4,
    target: 0,
    cleared: [],
    legacyCleared: camp.cleared,
    gear: { ...camp.gear, style: "bold" },
  }
}

function settleHunt(camp, hunt) {
  const modern = hunt.version >= 4
  const species = recordedSpecies(hunt)
  const reward =
    (hunt.result === "won" ? 2 : 1) + (hunt.legs > 1 ? 1 : 0) + Number(Object.values(hunt.gear).includes("gather"))
  camp.shards += reward
  const cleared = modern ? camp.cleared : (camp.legacyCleared ??= [])
  const discovery = hunt.result === "won" && !cleared.includes(hunt.target)
  if (discovery) cleared.push(hunt.target)
  const unlocked = []
  if (modern && hunt.part) {
    camp.materials[species.id] = (camp.materials[species.id] ?? 0) + 1
    if (!camp.skills.includes(species.unlock)) {
      camp.skills.push(species.unlock)
      unlocked.push(species.unlock)
    }
  }
  if (modern && discovery && species.outfit && !camp.clothes.includes(species.outfit)) camp.clothes.push(species.outfit)
  camp.active = null
  return {
    id: hunt.id,
    version: hunt.version,
    target: hunt.target,
    date: hunt.returns,
    result: hunt.result,
    reward,
    discovery,
    relic: hunt.relic,
    rank: hunt.rank,
    leg: hunt.leg,
    legs: hunt.legs,
    itinerary: hunt.itinerary,
    part: hunt.part,
    unlocked,
    anecdote: hunt.anecdote,
    gear: hunt.gear,
    duration: hunt.duration,
    moments: hunt.events.filter(
      (e) =>
        e.interrupted ||
        e.part ||
        e.phase ||
        e.perfect ||
        e.miss ||
        e.hit === "counter" ||
        (e.hit === "hurt" && e.move === "ram"),
    ),
  }
}

function journalRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function nextOuting(now, first) {
  return now + Math.round(first ? 60_000 + Math.random() * 120_000 : 240_000 + Math.random() * 360_000)
}

const roadsideScenes = {
  thunderhorn: ["bridge", "paperboat", "encounter"],
  mossshell: ["fireflies", "encounter"],
  cloudwing: ["kerchief", "encounter"],
}
function nextRoadsideScene(species, last) {
  const scenes = roadsideScenes[species] ?? ["outward", "encounter"]
  return scenes[(scenes.indexOf(last) + 1) % scenes.length]
}
function packLetter(camp, hunt) {
  const species = recordedSpecies(hunt).id
  const last = camp.lastStory?.[species]
  if (last && Math.random() < 0.45) return
  const scene = nextRoadsideScene(species, last)
  const file = recordedSpecies(hunt).post?.[Number(scene === "encounter")] ?? species + "-" + scene
  const date = Math.round(hunt.started + (hunt.battleAt - hunt.started) * (0.4 + 0.45 * Math.random()))
  return { id: hunt.id, date, version: hunt.version, target: hunt.target, file, scene }
}

function historicLetters(entry) {
  const species = recordedSpecies(entry).id
  const older = { ash: ["embers", "shelter"], reef: ["boat", "tracks"], storm: ["kite", "letter"] }
  return entry.photos.map((p, i) => ({
    id: entry.id + "/" + i,
    date: entry.date,
    version: entry.version,
    target: entry.target,
    file: species + "-" + (p.scene ?? older[species][i]),
  }))
}

function deliverLetter(camp, tx, now) {
  const letter = camp.active?.letter
  if (!letter || now < letter.date) return
  tx.objectStore("postcards").add(letter, letter.id)
  camp.lastStory ??= {}
  camp.lastStory[recordedSpecies(letter).id] = letter.scene
  camp.latestLetter = letter.id
  camp.unreadMail = (camp.unreadMail ?? 0) + 1
  delete camp.active.letter
}

function expeditionPlan(camp) {
  return {
    target: camp.target,
    gear: { ...camp.gear },
    outfit: camp.outfit,
    itinerary: camp.itinerary,
    relic: camp.relic,
  }
}

function depart(camp, tx, now, route) {
  const hunt = recordHunt({ ...camp, ...route }, now)
  tx.objectStore("replays").add(hunt, hunt.id)
  camp.active = { id: hunt.id, battleAt: hunt.battleAt, returns: hunt.returns, letter: packLetter(camp, hunt) }
  if (hunt.leg < hunt.legs) camp.active.next = { ...route, leg: hunt.leg + 1 }
  delete camp.nextOutingAt
  return hunt
}

function relicRecipe(camp, id) {
  const level = camp.relics[id] ?? 0
  const parts = [1, 3, 6][level]
  const scales = [3, 8, 18][level]
  return { level, parts, scales, ready: level < 3 && camp.materials[id] >= parts && camp.shards >= scales }
}

function forgeRelic(camp, id) {
  const recipe = relicRecipe(camp, id)
  if (!recipe.ready || !huntSpecies.some((s) => s.id === id)) return
  camp.materials[id] -= recipe.parts
  camp.shards -= recipe.scales
  camp.relics[id] = recipe.level + 1
  camp.relic = id
}

async function openHuntLedger() {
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
    const delta = Math.max(0, now - Math.max(boot, camp.lastTick))
    // Missed heartbeats during system sleep do not earn wake-time training currency.
    if (delta <= 65000) camp.trainedMs += delta
    camp.lastTick = now
    const minutes = Math.floor(camp.trainedMs / 60000)
    const levels = Math.floor((camp.xp + minutes) / 120) - Math.floor(camp.xp / 120)
    camp.xp += minutes
    camp.coins += minutes
    camp.dew += minutes + levels * 5
    camp.trainedMs %= 60000
    const result = edit(camp, tx, now)
    table.put(camp, "camp")
    await done
    return { camp, result }
  }
  const read = (table, key) => journalRequest(db.transaction(table).objectStore(table).get(key))
  return {
    read,
    photos: () => journalRequest(db.transaction("postcards").objectStore("postcards").getAll()),
    tick: () =>
      change(["replays", "postcards"], (camp, tx, now) => {
        if (camp.active) {
          deliverLetter(camp, tx, now)
          return
        }
        const mood = dailyMemory(camp, now)
        if (mood) return { mood }
        camp.nextOutingAt ??= nextOuting(now, !camp.latest)
        if (now < camp.nextOutingAt) return
        const hunt = depart(camp, tx, camp.nextOutingAt, camp.plan.shift() ?? expeditionPlan(camp))
        deliverLetter(camp, tx, now)
        return hunt
      }),
    start: () =>
      change(["replays"], (camp, tx, now) => {
        if (!camp.active) return depart(camp, tx, now, expeditionPlan(camp))
      }),
    schedule: () =>
      change([], (camp) => {
        if (camp.plan.length < 5) camp.plan.push(expeditionPlan(camp))
      }),
    cancel: (index) =>
      change([], (camp) => {
        camp.plan.splice(index, 1)
      }),
    save: (index) =>
      change([], (camp) => {
        camp.presets[index] = { gear: { ...camp.gear }, relic: camp.relic }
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
    train: (stat) =>
      change([], (camp) => {
        if (!["vitality", "technique"].includes(stat)) return
        const cost = trainingCost(camp[stat])
        const currency = stat === "vitality" ? "dew" : "coins"
        if (camp[currency] < cost) return
        camp[currency] -= cost
        camp[stat]++
      }),
    craft: () =>
      change([], (camp) => {
        if (camp.crafted || camp.shards < 2) return
        camp.shards -= 2
        camp.crafted = true
      }),
    arrive: (hunt) =>
      change(["hunts", "postcards", "replays"], (camp, tx, now) => {
        if (camp.active?.id !== hunt.id || now < camp.active.returns) return
        deliverLetter(camp, tx, now)
        const remaining = camp.active.remaining ?? []
        const next = camp.active.next
        const receipt = settleHunt(camp, hunt)
        if (hunt.version >= 6) {
          for (const photo of huntMemories(camp, hunt, receipt)) {
            tx.objectStore("postcards").add(photo, photo.id)
            camp.latestLetter = photo.id
            camp.unreadMail = (camp.unreadMail ?? 0) + 1
          }
        }
        if (remaining.length) camp.active = { ...remaining[0], remaining: remaining.slice(1) }
        else if (next || camp.plan.length) {
          depart(camp, tx, hunt.returns, next ?? camp.plan.shift())
          deliverLetter(camp, tx, now)
        } else camp.nextOutingAt = nextOuting(now, false)
        if (hunt.photos) {
          const letters = historicLetters({ ...receipt, photos: hunt.photos })
          for (const [i, letter] of letters.entries()) {
            const key = hunt.target + "-" + hunt.photos[i].scene
            if (hunt.version >= 4 && camp.collected.includes(key)) continue
            if (hunt.version >= 4) camp.collected.push(key)
            tx.objectStore("postcards").add(letter, letter.id)
            camp.latestLetter = letter.id
            camp.unreadMail = (camp.unreadMail ?? 0) + 1
          }
        }
        tx.objectStore("hunts").add(receipt, hunt.id)
        camp.latest = hunt.id
      }),
    hunts: async () =>
      (await journalRequest(db.transaction("hunts").objectStore("hunts").getAll())).sort((a, b) => b.date - a.date),
    inbox: (markRead) =>
      change(["postcards"], (camp, tx) => {
        if (markRead) camp.unreadMail = 0
        return journalRequest(tx.objectStore("postcards").getAll())
      }),
  }
}

// Positions and attack footprints are shared with the canvas. All times are simulation seconds.
const huntField = { width: 900, height: 460 }
const huntView = { width: 710, height: 385 }
// Ground-plane ellipses share a perspective ratio, so their contact radii add exactly.
const huntDepth = 0.55
const huntFishRadius = 16
const legacySpecies = [
  {
    id: "ash",
    name: ["灰棘龙", "Ashspine"],
    place: ["熔灰盆地", "Cinder Basin"],
    health: 260,
    radius: 52,
    clue: [
      "尾棘发亮后只扫一次。穿到翼后，有时间收刀。",
      "Its glowing tail sweeps once. Slip behind the wing to counter.",
    ],
  },
  {
    id: "reef",
    name: ["双镰潮蜥", "Twinfin"],
    place: ["镜潮暗礁", "Mirror Reef"],
    health: 325,
    radius: 56,
    clue: [
      "第一扫过后，另一片尾镰会折返。退到圈外再蓄泡。",
      "The second tail blade swings back. Retreat before charging a shot.",
    ],
  },
  {
    id: "storm",
    name: ["鸣雷翼龙", "Stormcrest"],
    place: ["鸣雷高崖", "Thunder Bluff"],
    health: 390,
    radius: 48,
    clue: [
      "展翼时会扑向旧位置。躲开落点，重槌能打断它起身。",
      "Its dive locks onto your old position. A hammer can topple it on landing.",
    ],
  },
]
const huntSpecies = [
  {
    id: "thunderhorn",
    name: ["雷角兽", "Thunderhorn"],
    place: ["雷鸣山谷", "Thunder Valley"],
    health: 294,
    radius: 52,
    part: ["鸣雷断角", "Resonant horn"],
    unlock: "pierce",
    outfit: "horn",
    clue: [
      "刨地两下就要连续冲撞。让过第一趟，回身瞄它的金角。",
      "Two hoof scrapes signal a chain of rushes. Slip aside and counter the golden horn.",
    ],
  },
  {
    id: "mossshell",
    name: ["苔甲泽蜥", "Mossback"],
    place: ["苇灯湿地", "Reedlight Marsh"],
    health: 460,
    radius: 56,
    part: ["苔纹尾甲", "Moss tail plate"],
    unlock: "gather",
    outfit: "moss",
    clue: [
      "扇尾扫过去还会折返。退远一些，等尾甲落地再砸。",
      "Its fan tail sweeps twice. Step back and strike the grounded plates.",
    ],
  },
  {
    id: "cloudwing",
    name: ["雾翎狮鹫", "Mistplume"],
    place: ["云栖山脊", "Cloudrest Ridge"],
    health: 520,
    radius: 48,
    part: ["雾蓝风翎", "Mist flight plume"],
    unlock: "feather",
    outfit: "plume",
    clue: [
      "它盯住旧脚印才俯冲。让开落点，趁它拢翅攻击飞羽。",
      "Its dive locks onto a footprint. Leave the landing zone and strike the folding wings.",
    ],
  },
  {
    id: "lantern",
    field: "mossshell",
    post: ["reef-boat", "reef-tracks"],
    name: ["灯潮镰蜥", "Lanternfin"],
    place: ["荧光浅滩", "Glimmer Shoals"],
    health: 640,
    radius: 56,
    part: ["荧光镰片", "Luminous blade"],
    unlock: "foam",
    clue: [
      "吐息之后，尾镰会立刻回扫。瞄准退潮时的尾根，击碎镰片能阻止追扫。",
      "Breath chains into a sweep. Strike the tail in recovery to stop the follow-up.",
    ],
  },
  {
    id: "aurora",
    field: "cloudwing",
    post: ["storm-kite", "storm-letter"],
    name: ["极光雪隼", "Aurora falcon"],
    place: ["永夜雪原", "Nightfall Snowfield"],
    health: 760,
    radius: 48,
    part: ["极光冰羽", "Aurora plume"],
    unlock: "wind",
    clue: [
      "俯冲两次才会落地。击破飞羽能取消第二次俯冲。",
      "Dives twice before landing. Break the plume to stop the second dive.",
    ],
  },
]
const recordedSpecies = (record) => (record.version >= 4 ? huntSpecies : legacySpecies)[record.target]
const huntSkills = {
  ...Object.fromEntries(
    Object.entries(huntSwordForms).map(([name, form]) => [name, { ...form, duration: form.frames / 30 }]),
  ),
  slip: { row: 0, duration: 0.49, cost: 17 },
  retreat: { row: 1, duration: 0.56, cost: 16 },
  blade: { row: 0, duration: 0.52, cost: 7 },
  counter: { row: 0, duration: 1.02, cost: 19 },
  cannon: { row: 2, duration: 1.12, cost: 24 },
  hammer: { row: 3, duration: 1.32, cost: 22 },
  shield: { row: 0, duration: 0.48, cost: 14, cooldown: 5 },
  hide: { row: 0, duration: 0.8, cost: 21, cooldown: 4 },
  armor: { row: 0, duration: 0.38, cost: 12, cooldown: 7 },
  rest: { row: 0, duration: 1, cost: 0, cooldown: 5 },
  spray: { row: 2, duration: 0.56, cost: 8 },
  stagger: { row: 1, duration: 0.58, cost: 0 },
}
const huntMoves = {
  surge: { windup: 2.5, active: 0.44, recovery: 1.4, cooldown: 12, damage: 38, reach: 211 },
  ram: { windup: 0.75, active: 0.32, recovery: 1.18, cooldown: 3.7, damage: 25, reach: 110, width: 34 },
  sweep: { windup: 0.83, active: 0.27, recovery: 0.9, cooldown: 2.7, damage: 17, reach: 142 },
  breath: { windup: 1.05, active: 0.65, recovery: 1.15, cooldown: 4.5, damage: 22, reach: 425, width: 31 },
  dive: { windup: 1.15, active: 0.27, recovery: 1.65, cooldown: 5.8, damage: 26, reach: 94 },
}

function huntDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function huntAngle(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x)
}
function huntLimit(n, min, max) {
  return Math.max(min, Math.min(max, n))
}
function huntBoundX(x, radius) {
  return huntLimit(x, Math.max(32, radius), huntField.width - Math.max(32, radius))
}
function huntTravel(actor, angle, distance, radius = 32) {
  actor.x = huntBoundX(actor.x + Math.cos(angle) * distance, radius)
  actor.y = huntLimit(actor.y + Math.sin(angle) * distance, 32, huntField.height - 32)
}

function huntMoveBody(fish, boss, species, dx, dy, bossMoves, flank = 0) {
  const radius = huntSpecies[species].radius
  const actor = bossMoves ? boss : fish
  const other = bossMoves ? fish : boss
  const margin = bossMoves ? radius : huntFishRadius
  const x = huntBoundX(actor.x + dx, margin)
  const y = huntLimit(actor.y + dy, 32, huntField.height - 32)
  // Sweep in circular coordinates to find the first point of contact along the whole step.
  const vx = x - actor.x,
    vy = (y - actor.y) / huntDepth
  const rx = actor.x - other.x,
    ry = (actor.y - other.y) / huntDepth
  const speed2 = vx * vx + vy * vy,
    approach = -(rx * vx + ry * vy)
  const reach = radius + huntFishRadius
  const gap = Math.max(0, rx * rx + ry * ry - reach * reach)
  const discriminant = approach * approach - speed2 * gap
  const contact = approach > 0 && discriminant > 0 ? gap / (approach + Math.sqrt(discriminant)) : Infinity
  if (contact >= 1) {
    actor.x = x
    actor.y = y
    return
  }
  actor.x += vx * contact
  actor.y += vy * contact * huntDepth
  if (bossMoves) {
    // The heavier monster carries the hunter with it until the hunter reaches a wall.
    const pushX = huntBoundX(fish.x + x - actor.x, huntFishRadius) - fish.x
    const pushY = huntLimit(fish.y + y - actor.y, 32, huntField.height - 32) - fish.y
    fish.x += pushX
    fish.y += pushY
    actor.x += pushX
    actor.y += pushY
    return
  }
  const tx = -(actor.y - boss.y) / (huntDepth * reach),
    ty = (actor.x - boss.x) / reach
  const slide = flank ? flank * Math.sqrt(speed2) : vx * tx + vy * ty
  const sx = tx * slide * (1 - contact),
    sy = ty * huntDepth * slide * (1 - contact)
  // Clip the tangent as a segment. Clamping each axis separately could fold it back inside the body.
  const fraction = Math.min(
    1,
    sx ? (huntBoundX(actor.x + sx, margin) - actor.x) / sx : 1,
    sy ? (huntLimit(actor.y + sy, 32, huntField.height - 32) - actor.y) / sy : 1,
  )
  actor.x += sx * fraction
  actor.y += sy * fraction
}

function huntDanger(boss, point) {
  if (boss.move === "surge") return huntDistance(boss, point) <= huntMoves.surge.reach
  if (boss.stage === "backswing") return huntDistance(boss, point) <= 168
  if (boss.move === "dive") {
    const distance = huntDistance(boss.target, point)
    if (boss.stage === "echo") return Math.abs(distance - 145) <= 26
    return distance <= huntMoves.dive.reach
  }
  const distance = huntDistance(boss, point)
  const angle = huntAngle(boss, point) - boss.angle
  if (boss.move === "sweep") return distance <= huntMoves.sweep.reach && Math.cos(angle) >= Math.cos(Math.PI * 0.8)
  const forward = Math.cos(angle) * distance
  const move = huntMoves[boss.move] ?? huntMoves.breath
  return forward >= 0 && forward <= move.reach && Math.abs(Math.sin(angle) * distance) <= move.width
}

// Two full early levels, then diminishing returns. Old saves retain all purchased levels.
function trainingBonus(level) {
  return level <= 2 ? level : 2 + (6 * (level - 2)) / (level + 4)
}
function huntOpening(boss) {
  return ["recover", "down", "fatigue", "recharge"].includes(boss.stage)
}
class TidalHunt {
  constructor(profile, random = Math.random) {
    this.gear = profile.gear
    this.species = profile.target
    this.power = 1 + trainingBonus(profile.technique) * 0.09
    this.health = 85 + Math.round(trainingBonus(profile.vitality) * 12)
    this.endurance = 85 + Math.round(trainingBonus(profile.vitality) * 6)
    const rank = profile.relics?.[profile.relic] ?? 0
    this.relic = profile.relic
    this.rank = rank
    if (this.relic === "mossshell") this.health += rank * 8
    if (this.relic === "cloudwing") this.endurance += rank * 7
    this.cores = [this.gear.finish, this.gear.support].filter((id) => id && id !== "none")
    this.defenses = [this.gear.evade, this.gear.reserve].filter((id) => id && id !== "none")
    this.passives = new Set([this.gear.charm, this.gear.link, this.gear.synergy])
    this.chain = 0
    this.streak = 0
    this.empowered = false
    this.random = random
    this.time = 0
    this.result = ""
    this.shots = []
    this.splashes = []
    this.events = []
    this.followUntil = 0
    this.swordReady = {}
    this.fish = {
      x: 245,
      y: 230,
      angle: 0,
      hp: this.health,
      energy: this.endurance,
      action: "",
      shield: 0,
      armor: 0,
      age: 0,
      invulnerable: 0,
      flash: 0,
    }
    this.boss = {
      x: 627,
      y: 244,
      angle: Math.PI,
      hp: huntSpecies[this.species].health,
      stage: "stalk",
      age: 0,
      duration: 1.2,
      move: "",
      target: { x: 0, y: 0 },
      ready: {},
      hit: false,
      enraged: false,
      balance: 0,
      flash: 0,
      part: 100,
      broken: false,
      charge: this.species === 0 ? 2 : 0,
      slowUntil: 0,
    }
  }

  step(dt) {
    if (this.result) return
    this.time += dt
    const fish = this.fish
    if (this.boss.hp <= 0 && this.boss.stage === "down") {
      this.boss.age = Math.min(this.boss.duration, this.boss.age + dt)
      fish.age += dt
      this.splashes = []
      if (this.boss.age >= this.boss.duration) this.result = "won"
      return
    }
    fish.flash = Math.max(0, fish.flash - dt)
    fish.invulnerable = Math.max(0, fish.invulnerable - dt)
    this.boss.flash = Math.max(0, this.boss.flash - dt)
    for (const splash of this.splashes) splash.age += dt
    this.splashes = this.splashes.filter((splash) => splash.age < 0.4)
    this.updateFish(dt, this.pilot())
    for (const shot of this.shots) {
      shot.x += Math.cos(shot.angle) * dt * 600
      shot.y += Math.sin(shot.angle) * dt * 600
      shot.life -= dt
      if (
        Math.hypot(shot.x - this.boss.x, (shot.y - this.boss.y) / huntDepth) <=
        huntSpecies[this.species].radius + 5
      ) {
        shot.life = 0
        this.strike(shot.damage, shot.action)
      }
    }
    for (const shot of this.shots) if (shot.life < 0) this.miss(shot.action)
    this.shots = this.shots.filter((shot) => shot.life > 0)
    if (this.boss.hp <= 0) {
      this.phase("down", 0.72)
      fish.action = "cheer"
      fish.age = 0
      return
    }
    this.updateBoss(dt)
    if (fish.hp <= 0 || this.time >= 100) this.result = "lost"
  }

  pilot() {
    const b = this.boss,
      f = this.fish
    const distance = huntDistance(f, b),
      approach = huntAngle(f, b)
    const style = this.gear.style
    const careful = style === "careful" || style === "patient"
    const opening = huntOpening(b)
    const follow = this.followUntil > this.time && !f.dodge
    const risk = ["windup", "active", "echo", "backswing"].includes(b.stage)
    const can = (name) => f.energy >= huntSkills[name].cost && !(this.swordReady[name] > this.time)
    const move = (angle, action = "") => ({ x: Math.cos(angle), y: Math.sin(angle), action })
    const use = (action = "") => ({ x: 0, y: 0, action })
    const danger = risk && huntDanger(b, f)
    const remaining = b.duration - b.age
    if (danger && b.stage === "windup") {
      if (
        this.cores.includes("sword") &&
        b.move === "sweep" &&
        distance <= 124 &&
        remaining >= 0.18 &&
        remaining <= 0.76 &&
        can("parry")
      )
        return use("parry")
      if (
        (this.cores.includes("sword") || this.cores.includes("vault")) &&
        b.move === "dive" &&
        distance <= 184 &&
        remaining >= 0.51 &&
        remaining <= 0.82 &&
        can("vault")
      )
        return use("vault")
    }
    if (danger && (!follow || (style === "duelist" && b.stage === "windup" && remaining < 0.17))) {
      const late = style === "duelist" ? 0.1 : careful ? 0.29 : 0.14
      if (b.stage === "windup" && remaining > (b.move === "surge" ? 1.1 : late)) return use()
      const away = b.move === "dive" ? huntAngle(b.target, f) : huntAngle(b, f)
      const defense = this.defenses.find(
        (id) => !["rest", "armor"].includes(id) && can(id) && (id !== "shield" || !f.shield),
      )
      if (defense === "shield") return use("shield")
      if (f.shield || (f.armor > this.time && style === "bold")) return use()
      if (!defense) return move(away)
      const sidestep = b.angle + (Math.sin(away - b.angle) >= 0 ? Math.PI / 2 : -Math.PI / 2)
      const through = defense === "slip" && b.move === "sweep" && distance < 147
      const escape = through
        ? approach
        : b.move === "breath" || (b.move === "ram" && defense === "slip")
          ? sidestep
          : away
      const paths = [escape, escape + 0.95, escape - 0.95, escape + Math.PI]
      const score = (angle) => {
        const end = { x: f.x, y: f.y }
        huntTravel(end, angle, 112)
        return (huntDanger(b, end) ? -200 : 0) + huntDistance(f, end)
      }
      return move(through ? escape : paths.reduce((a, c) => (score(c) > score(a) + 1 ? c : a)), defense)
    }
    if (!risk && f.energy < 32 && this.defenses.includes("rest") && can("rest")) return use("rest")
    if (!risk && distance < 175 && this.defenses.includes("armor") && can("armor")) return use("armor")
    if (careful && !follow && !opening && f.energy < 37) return use()
    if (style === "patient" && !opening && !follow && !risk) return distance < 150 ? move(approach + Math.PI) : use()
    if (style === "duelist" && !opening && !follow && distance < 100) return use()
    const ranged = this.cores.some((id) => id === "cannon" || id === "spray")
    const kiting = style === "kite" && !follow && !opening
    const direction = kiting && distance < (ranged ? 220 : 85) ? approach + 2.35 : approach
    const walk = distance > (ranged ? 198 : 82) || kiting
    if (style === "breaker" && opening && !b.broken && distance < 130 && !follow) {
      const facing = Math.cos(huntAngle(b, f) - b.angle)
      if (([1, 3].includes(this.species) && facing > 0.1) || ([2, 4].includes(this.species) && Math.abs(facing) > 0.8))
        return move(approach + 1.15)
    }
    if (follow && distance <= 152 && this.cores.some((id) => id === "counter" || id === "pierce") && can("counter"))
      return use("counter")
    if (style === "breaker" && !b.broken && opening && distance < 153) {
      if (this.cores.includes("hammer") && distance < 135 && can("hammer")) return use("hammer")
      if (this.cores.includes("sword") && distance < 120 && can("charge")) return use("charge")
      if (this.cores.includes("pierce") && can("thrust")) return use("thrust")
    }
    for (const core of this.cores) {
      if (core === "sword" || huntSwordForms[core]) {
        const ready = (name) => (core === "sword" || name === core) && can(name)
        const heavy =
          (distance < 125 && (opening || b.stage === "roar")) ||
          (style === "bold" && b.stage === "stalk" && distance < 175)
        if ((heavy || (f.armor > this.time && distance < 125)) && ready("charge")) return use("charge")
        if (distance < 166 && (distance > 94 || follow || core === "thrust") && ready("thrust")) return use("thrust")
        if (distance < 135 && opening && (b.move === "dive" || core === "vault") && ready("vault")) return use("vault")
        if (distance <= 102 && (!risk || follow) && ready("quick")) return use("quick")
      }
      if (core === "cannon" && distance < 355 && (follow || opening || (!risk && f.energy > 60)) && can("cannon"))
        return use("cannon")
      if (core === "spray" && distance < 330 && can("spray") && !risk) return move(direction, "spray")
      if (core === "pierce" && distance <= 142 && opening && can("thrust")) return use("thrust")
      if (core === "hammer" && distance <= 124 && (opening || f.armor > this.time) && can("hammer"))
        return use("hammer")
    }
    if (distance < 100 && !risk && f.energy >= 30 && !kiting) return use("blade")
    return walk ? move(direction) : use()
  }

  updateFish(dt, input) {
    const f = this.fish
    const direction = Math.atan2(input.y, input.x)
    const moving = !!(input.x || input.y)
    const regen = 1 + (this.passives.has("feather") ? 0.55 : 0) + (this.passives.has("gills") ? 0.35 : 0)
    f.energy = Math.min(this.endurance, f.energy + (f.action ? 6 : 18) * regen * dt)
    if (
      this.gear.style !== "bold" &&
      ["quick", "blade", "spray"].includes(f.action) &&
      f.age >= 0.25 &&
      ["slip", "hide", "retreat", "shield"].includes(input.action)
    )
      f.action = ""
    if (!f.action) {
      if (moving) f.angle = direction
      const skill = huntSkills[input.action]
      if (skill && f.energy >= skill.cost) {
        f.action = input.action
        if (skill.cooldown) this.swordReady[f.action] = this.time + skill.cooldown
        f.parried = false
        f.age = 0
        f.energy -= skill.cost
        if (f.action === "slip" || f.action === "counter") {
          const b = this.boss,
            reach = huntSpecies[this.species].radius + huntFishRadius
          const angle = Math.atan2((f.y - b.y) / huntDepth, f.x - b.x)
          const clearance = (side) => {
            const x = b.x - side * Math.sin(angle) * reach,
              y = b.y + side * Math.cos(angle) * reach * huntDepth
            return Math.min(1, x - 32, huntField.width - 32 - x, y - 32, huntField.height - 32 - y)
          }
          const behind = f.x <= b.x ? 1 : -1
          f.flank = clearance(behind) >= clearance(-behind) ? behind : -behind
        }
        if (["slip", "retreat", "hide"].includes(f.action)) {
          f.invulnerable = (f.action === "hide" ? 0.72 : 0.37) + (this.passives.has("wind") ? 0.12 : 0)
          this.swordReady[f.action] = this.time + (skill.cooldown ?? 1.35)
          this.followUntil = this.time + 1.35
          f.dodge = { x: f.x, y: f.y, time: this.time }
        } else {
          f.angle = huntAngle(f, this.boss)
          this.followUntil = 0
          if (f.action === "armor") f.armor = this.time + 3.5
          if (f.action === "shield") f.shield = this.passives.has("foam") ? 48 : 28
          if (f.action === "spray") f.strafe = direction
        }
        this.events.push({ time: this.time, action: f.action, left: Math.cos(f.angle) < 0 })
      } else if (moving) this.travelFish(direction, 155 * dt)
    }
    if (!f.action) return
    const prev = f.age
    f.age += dt
    const form = huntSwordForms[f.action]
    const impact = (time, reach, damage, facing = -2) => {
      if (prev >= time || f.age < time) return
      if (huntDistance(f, this.boss) <= reach && Math.cos(huntAngle(f, this.boss) - f.angle) >= facing)
        this.strike(damage, f.action)
      else this.miss(f.action)
    }
    if (f.action === "stagger") {
      if (f.age < 0.22) this.travelFish(huntAngle(this.boss, f), 240 * dt)
    } else if (form) {
      const stride = (start, end, speed) => Math.max(0, Math.min(f.age, end / 30) - Math.max(prev, start / 30)) * speed
      const travel = f.action === "thrust" ? stride(21, 31, 235) : f.action === "vault" ? stride(15, 43, 91) : 0
      if (travel) this.travelFish(f.angle, travel)
      impact(form.impact / 30, form.reach, form.damage + (f.parried ? 12 : 0), 0)
    } else if (["slip", "retreat", "hide"].includes(f.action)) {
      if (f.age < 0.36)
        this.travelFish(
          f.angle,
          (f.action === "slip" ? 478 : f.action === "hide" ? 620 : 390) * dt,
          f.action === "slip" ? f.flank : 0,
        )
    } else if (f.action === "blade") {
      if (f.age < 0.12) this.travelFish(f.angle, 145 * dt)
      impact(0.16, 104, 11, 0.15)
    } else if (f.action === "counter") {
      if (f.age > 0.16 && f.age < 0.38) this.travelFish(f.angle, 460 * dt, f.flank)
      impact(0.4, 152, 27)
    } else if (f.action === "hammer") {
      impact(0.77, 135, 33)
    } else if (f.action === "rest") {
      f.energy = Math.min(this.endurance, f.energy + dt * 40)
    } else if (f.action === "spray" || f.action === "cannon") {
      const light = f.action === "spray"
      if (light) this.travelFish(f.strafe, 90 * dt)
      const release = light ? 0.21 : 0.65
      if (prev < release && f.age >= release) {
        this.shots.push({ x: f.x, y: f.y, angle: f.angle, life: 0.71, damage: light ? 9 : 24, action: f.action })
        this.events.push({ time: this.time, release: f.action })
      }
    }
    if (f.age >= huntSkills[f.action].duration) f.action = ""
  }

  travelFish(angle, distance, flank = 0) {
    const f = this.fish,
      x = f.x,
      y = f.y
    const step = f.armor > this.time ? distance * 0.7 : distance
    huntMoveBody(f, this.boss, this.species, Math.cos(angle) * step, Math.sin(angle) * step, false, flank)
    if (this.passives.has("flow")) f.energy = Math.min(this.endurance, f.energy + Math.hypot(f.x - x, f.y - y) * 0.035)
  }

  miss(action) {
    this.chain = 0
    this.events.push({ time: this.time, miss: action })
  }

  strike(damage, action) {
    const b = this.boss,
      f = this.fish
    if (this.cores.includes("pierce") && ["counter", "thrust"].includes(action)) damage += 18
    if (action === "counter") {
      if (this.passives.has("rhythm")) damage += Math.min(this.streak, 4) * 4
      if (this.passives.has("reset")) {
        for (const id of ["slip", "retreat", "hide"]) this.swordReady[id] = this.time
      }
    }
    if (this.relic === "thunderhorn" && action === "counter") damage += this.rank * 3
    if (this.relic === "aurora" && huntOpening(b)) damage *= 1 + this.rank * 0.05
    if (this.passives.has("range")) damage *= 1 + Math.min(0.4, huntDistance(f, b) / 900)
    if (this.empowered) damage *= 1.6
    this.empowered = false
    if (++this.chain % 3 === 0 && this.passives.has("chill")) b.slowUntil = this.time + 2
    const opening = huntOpening(b)
    const dealt = Math.round(damage * this.power * (opening ? 1.4 : 1))
    b.hp = Math.max(0, b.hp - dealt)
    b.flash = 0.18
    this.splashes.push({ x: b.x, y: b.y, age: 0, action })
    this.events.push({ time: this.time, hit: action, damage: dealt })
    if (!b.broken) {
      const tail = this.species === 1 || this.species === 3
      const facing = Math.cos(huntAngle(b, f) - b.angle)
      const aligned = this.species === 0 ? facing > 0.35 : tail ? facing < -0.25 : Math.abs(facing) < 0.7
      const heavy = ["hammer", "charge", "vault", "cannon"].includes(action)
      const precise =
        this.species === 0
          ? action === "counter" || (opening && action === "thrust")
          : tail
            ? opening && heavy
            : opening && ["vault", "thrust", "quick", "blade"].includes(action)
      const focus = this.gear.style === "breaker"
      const exposed = opening || aligned || precise
      const scale =
        (this.relic === "lantern" ? 1 + this.rank * 0.15 : 1) *
        (focus ? 1.65 : 1) *
        (heavy && this.passives.has("crusher") ? 1.8 : 1)
      const wear = precise ? Math.max(50, dealt * 1.3) : exposed ? dealt * (aligned ? 0.32 : 0.15) : 0
      b.part = Math.max(0, b.part - Math.round(wear * scale))
      if (!b.part) {
        b.broken = true
        this.events.push({ time: this.time, part: huntSpecies[this.species].id })
        if ((b.move === "surge" && b.stage === "windup") || b.stage === "recharge") this.phase("down", 2.5)
      }
    }
    if (
      (action === "hammer" || action === "cannon") &&
      b.stage === "recover" &&
      ++b.balance >= (action === "hammer" ? 1 : 2)
    ) {
      b.balance = 0
      this.phase("down", 2.5)
    }
  }

  phase(stage, duration) {
    Object.assign(this.boss, { stage, duration, age: 0, hit: false })
  }

  choose() {
    const b = this.boss
    const f = this.fish
    const range = huntDistance(b, f)
    const weights = {
      sweep: range < 165 ? (this.species === 1 ? 20 : 8) : 0,
      breath: range > 110 ? 5 : 1,
      dive: this.species === 2 ? 14 : range < 310 ? (b.enraged ? 6 : 3) : 1,
    }
    if (this.species === 0) Object.assign(weights, { ram: 32, sweep: range < 135 ? 2 : 0, breath: 0, dive: 0 })
    if (this.species === 3) Object.assign(weights, { breath: 22, dive: 2 })
    if (this.species === 4) Object.assign(weights, { dive: 25, breath: 6 })
    if (this.species === 0 && b.charged && !b.broken) {
      b.charged = false
      b.move = "surge"
      // Keep one rush in reserve so a discharge cannot loop straight back into recharge.
      b.charge = 1
      this.phase("windup", huntMoves.surge.windup)
      this.events.push({ time: this.time, phase: "surge" })
      return
    }
    const options = Object.entries(weights).filter(([move, w]) => w && !(b.ready[move] > this.time))
    if (!options.length) {
      this.phase("stalk", 0.35)
      return
    }
    let ticket = this.random() * options.reduce((total, [, w]) => total + w, 0)
    const [move] = options.find(([, w]) => (ticket -= w) < 0)
    b.second = false
    b.move = move
    if (move === "ram" && !b.broken) b.charge--
    b.rushes = move === "ram" ? (b.enraged && !b.broken ? 3 : 2) : 0
    b.angle = huntAngle(b, f)
    b.target = { x: b.x, y: b.y }
    huntTravel(b.target, b.angle, Math.min(range, 255), huntSpecies[this.species].radius)
    b.takeoff = { x: b.x, y: b.y }
    b.ready[move] = this.time + huntMoves[move].cooldown
    this.phase("windup", huntMoves[move].windup)
  }

  updateBoss(dt) {
    const b = this.boss
    if (b.slowUntil > this.time) dt *= 0.72
    b.age += dt
    if (b.stage === "fatigue" || b.stage === "recharge") {
      if (b.age < b.duration) return
      if (b.stage === "fatigue") {
        this.phase("recharge", 2.4)
        this.events.push({ time: this.time, phase: "recharge" })
        return
      }
      b.charge = 2
      b.charged = true
      this.phase("stalk", 0.35)
      return
    }
    if (b.stage === "stalk") {
      if (this.species === 0 && b.charge <= 0 && !b.broken) {
        this.phase("fatigue", 2)
        this.events.push({ time: this.time, phase: "fatigue" })
        return
      }
      if (!b.enraged && b.hp <= huntSpecies[this.species].health * 0.3) {
        b.enraged = true
        this.phase("roar", 1.05)
        return
      }
      b.angle = huntAngle(b, this.fish)
      if (huntDistance(b, this.fish) > 110) {
        const distance = dt * (b.enraged ? 102 : 80)
        huntMoveBody(this.fish, b, this.species, Math.cos(b.angle) * distance, Math.sin(b.angle) * distance, true)
      }
      if (b.age >= b.duration) this.choose()
      return
    }
    if (b.move === "dive" && b.stage === "windup") {
      const t = huntLimit((b.age / b.duration - 0.25) / 0.75, 0, 1)
      const x = b.takeoff.x + (b.target.x - b.takeoff.x) * t
      const y = b.takeoff.y + (b.target.y - b.takeoff.y) * t
      huntMoveBody(this.fish, b, this.species, x - b.x, y - b.y, true)
    }
    const striking =
      b.stage === "active" || (b.stage === "echo" && b.age >= 0.65) || (b.stage === "backswing" && b.age > 0.28)
    const f = this.fish
    if (b.move === "ram" && b.stage === "active") {
      huntMoveBody(f, b, this.species, Math.cos(b.angle) * dt * 460, Math.sin(b.angle) * dt * 460, true)
      const r = huntSpecies[this.species].radius
      if (b.x <= r || b.x >= huntField.width - r || b.y <= 32 || b.y >= huntField.height - 32) {
        this.phase("down", 2.5)
        this.events.push({ time: this.time, phase: "wall" })
        return
      }
    }
    if (striking && !b.hit && f.dodge && (huntDanger(b, f.dodge) || huntDanger(b, f)) && f.invulnerable > 0) {
      const perfect = this.time - f.dodge.time <= 0.2
      if (perfect && this.passives.has("refund")) f.energy = Math.min(this.endurance, f.energy + 16)
      this.events.push({ time: this.time, dodge: ++this.streak, perfect })
      f.dodge = null
    }
    const aboveImpact = f.action === "vault" && b.move === "dive" && f.age >= 15 / 30 && f.age < 43 / 30
    if (striking && !b.hit && f.invulnerable <= 0 && !aboveImpact && huntDanger(b, f)) {
      if (f.action === "parry" && b.move === "sweep" && b.stage === "active" && f.age >= 5 / 30 && f.age <= 25 / 30) {
        f.parried = true
        this.events.push({ time: this.time, guard: "parry" })
      } else {
        const heavy = ["charge", "hammer", "cannon"].includes(f.action)
        const damage =
          huntMoves[b.move].damage *
          (this.species >= 3 ? 1.28 : 1) *
          (b.stage === "backswing" ? 1.7 : 1) *
          (this.passives.has("shell") ? 0.7 : 1) *
          (heavy && this.passives.has("brace") ? 0.55 : 1)
        const absorbed = Math.min(f.shield, Math.round(damage))
        f.shield -= absorbed
        if (absorbed) {
          this.events.push({ time: this.time, guard: "shield" })
          if (!f.shield && this.passives.has("burst")) this.empowered = true
        }
        const hurt = Math.round(damage) - absorbed
        if (hurt > 0) {
          f.hp = Math.max(0, f.hp - hurt)
          f.flash = 0.32
          this.streak = 0
          this.chain = 0
          const form = huntSwordForms[f.action]
          const contact = form
            ? form.impact / 30
            : { counter: 0.4, cannon: 0.65, hammer: 0.77, blade: 0.16, slip: 0.36, retreat: 0.36, spray: 0.21 }[
                f.action
              ]
          const stagger = f.armor <= this.time && !absorbed
          const interrupted = stagger && f.age < contact ? f.action : undefined
          this.events.push({ time: this.time, hit: "hurt", move: b.move, interrupted, stagger })
          if (stagger) {
            f.action = "stagger"
            f.age = 0
            this.followUntil = 0
          }
        }
      }
      b.hit = true
    }
    if (b.age < b.duration) return
    if (b.stage === "windup") return this.phase("active", huntMoves[b.move].active)
    if (b.move === "ram" && b.stage === "active" && --b.rushes > 0) {
      b.angle = huntAngle(b, f)
      return this.phase("windup", 0.55)
    }
    if (b.stage === "active" && !b.broken && this.species === 3 && b.move === "breath") {
      b.move = "sweep"
      b.angle = huntAngle(b, f)
      this.phase("windup", 0.42)
      return
    }
    if (b.stage === "active" && !b.broken && this.species === 4 && b.move === "dive" && !b.second) {
      b.second = true
      b.takeoff = { x: b.x, y: b.y }
      b.angle = huntAngle(b, f)
      b.target = { x: f.x, y: f.y }
      this.phase("windup", 0.66)
      return
    }
    if (b.stage === "active" && b.move === "sweep" && this.species === 1) return this.phase("backswing", 0.58)
    if (b.stage === "active" && b.move === "dive" && b.enraged) return this.phase("echo", 0.86)
    if (b.stage === "active" || b.stage === "echo" || b.stage === "backswing")
      return this.phase("recover", huntMoves[b.move].recovery)
    this.phase("stalk", b.enraged ? 0.62 : 0.86)
  }
}

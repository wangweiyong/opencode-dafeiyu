import { trainingBonus } from "../build/training.js"
import { huntSpecies } from "./catalog.js"
import { pilot } from "./decisions.js"
import { huntDepth } from "./field.js"
import { updateFish } from "./hunter.js"
import { strike, miss, phase } from "./impact.js"
import { updateBoss } from "./monster.js"

export class TidalHunt {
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
    updateFish(this, dt, pilot(this))
    for (const shot of this.shots) {
      shot.x += Math.cos(shot.angle) * dt * 600
      shot.y += Math.sin(shot.angle) * dt * 600
      shot.life -= dt
      if (
        Math.hypot(shot.x - this.boss.x, (shot.y - this.boss.y) / huntDepth) <=
        huntSpecies[this.species].radius + 5
      ) {
        shot.life = 0
        strike(this, shot.damage, shot.action)
      }
    }
    for (const shot of this.shots) if (shot.life < 0) miss(this, shot.action)
    this.shots = this.shots.filter((shot) => shot.life > 0)
    if (this.boss.hp <= 0) {
      phase(this, "down", 0.72)
      fish.action = "cheer"
      fish.age = 0
      return
    }
    updateBoss(this, dt)
    if (fish.hp <= 0 || this.time >= 100) this.result = "lost"
  }
}

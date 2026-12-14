import { huntSkills, huntSwordForms } from "./catalog.js"
import { huntDistance, huntAngle, huntOpening, huntDanger, huntTravel } from "./field.js"

export function pilot(battle) {
  const b = battle.boss,
    f = battle.fish
  const distance = huntDistance(f, b),
    approach = huntAngle(f, b)
  const style = battle.gear.style
  const careful = style === "careful" || style === "patient"
  const opening = huntOpening(b)
  const follow = battle.followUntil > battle.time && !f.dodge
  const risk = ["windup", "active", "echo", "backswing"].includes(b.stage)
  const can = (name) => f.energy >= huntSkills[name].cost && !(battle.swordReady[name] > battle.time)
  const move = (angle, action = "") => ({ x: Math.cos(angle), y: Math.sin(angle), action })
  const use = (action = "") => ({ x: 0, y: 0, action })
  const danger = risk && huntDanger(b, f)
  const remaining = b.duration - b.age
  if (danger && b.stage === "windup") {
    if (
      battle.cores.includes("sword") &&
      b.move === "sweep" &&
      distance <= 124 &&
      remaining >= 0.18 &&
      remaining <= 0.76 &&
      can("parry")
    )
      return use("parry")
    if (
      (battle.cores.includes("sword") || battle.cores.includes("vault")) &&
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
    const defense = battle.defenses.find(
      (id) => !["rest", "armor"].includes(id) && can(id) && (id !== "shield" || !f.shield),
    )
    if (defense === "shield") return use("shield")
    if (f.shield || (f.armor > battle.time && style === "bold")) return use()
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
  if (!risk && f.energy < 32 && battle.defenses.includes("rest") && can("rest")) return use("rest")
  if (!risk && distance < 175 && battle.defenses.includes("armor") && can("armor")) return use("armor")
  if (careful && !follow && !opening && f.energy < 37) return use()
  if (style === "patient" && !opening && !follow && !risk) return distance < 150 ? move(approach + Math.PI) : use()
  if (style === "duelist" && !opening && !follow && distance < 100) return use()
  const ranged = battle.cores.some((id) => id === "cannon" || id === "spray")
  const kiting = style === "kite" && !follow && !opening
  const direction = kiting && distance < (ranged ? 220 : 85) ? approach + 2.35 : approach
  const walk = distance > (ranged ? 198 : 82) || kiting
  if (style === "breaker" && opening && !b.broken && distance < 130 && !follow) {
    const facing = Math.cos(huntAngle(b, f) - b.angle)
    if (
      ([1, 3].includes(battle.species) && facing > 0.1) ||
      ([2, 4].includes(battle.species) && Math.abs(facing) > 0.8)
    )
      return move(approach + 1.15)
  }
  if (follow && distance <= 152 && battle.cores.some((id) => id === "counter" || id === "pierce") && can("counter"))
    return use("counter")
  if (style === "breaker" && !b.broken && opening && distance < 153) {
    if (battle.cores.includes("hammer") && distance < 135 && can("hammer")) return use("hammer")
    if (battle.cores.includes("sword") && distance < 120 && can("charge")) return use("charge")
    if (battle.cores.includes("pierce") && can("thrust")) return use("thrust")
  }
  for (const core of battle.cores) {
    if (core === "sword" || huntSwordForms[core]) {
      const ready = (name) => (core === "sword" || name === core) && can(name)
      const heavy =
        (distance < 125 && (opening || b.stage === "roar")) ||
        (style === "bold" && b.stage === "stalk" && distance < 175)
      if ((heavy || (f.armor > battle.time && distance < 125)) && ready("charge")) return use("charge")
      if (distance < 166 && (distance > 94 || follow || core === "thrust") && ready("thrust")) return use("thrust")
      if (distance < 135 && opening && (b.move === "dive" || core === "vault") && ready("vault")) return use("vault")
      if (distance <= 102 && (!risk || follow) && ready("quick")) return use("quick")
    }
    if (core === "cannon" && distance < 355 && (follow || opening || (!risk && f.energy > 60)) && can("cannon"))
      return use("cannon")
    if (core === "spray" && distance < 330 && can("spray") && !risk) return move(direction, "spray")
    if (core === "pierce" && distance <= 142 && opening && can("thrust")) return use("thrust")
    if (core === "hammer" && distance <= 124 && (opening || f.armor > battle.time) && can("hammer"))
      return use("hammer")
  }
  if (distance < 100 && !risk && f.energy >= 30 && !kiting) return use("blade")
  return walk ? move(direction) : use()
}

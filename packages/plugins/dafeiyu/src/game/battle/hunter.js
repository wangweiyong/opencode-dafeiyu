import { huntSkills, huntSpecies, huntSwordForms } from "./catalog.js"
import { huntFishRadius, huntDepth, huntField, huntAngle, huntDistance, huntMoveBody } from "./field.js"
import { strike, miss } from "./impact.js"

export function updateFish(battle, dt, input) {
  const f = battle.fish
  const direction = Math.atan2(input.y, input.x)
  const moving = !!(input.x || input.y)
  const regen = 1 + (battle.passives.has("feather") ? 0.55 : 0) + (battle.passives.has("gills") ? 0.35 : 0)
  f.energy = Math.min(battle.endurance, f.energy + (f.action ? 6 : 18) * regen * dt)
  if (
    battle.gear.style !== "bold" &&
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
      if (skill.cooldown) battle.swordReady[f.action] = battle.time + skill.cooldown
      f.parried = false
      f.age = 0
      f.energy -= skill.cost
      if (f.action === "slip" || f.action === "counter") {
        const b = battle.boss,
          reach = huntSpecies[battle.species].radius + huntFishRadius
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
        f.invulnerable = (f.action === "hide" ? 0.72 : 0.37) + (battle.passives.has("wind") ? 0.12 : 0)
        battle.swordReady[f.action] = battle.time + (skill.cooldown ?? 1.35)
        battle.followUntil = battle.time + 1.35
        f.dodge = { x: f.x, y: f.y, time: battle.time }
      } else {
        f.angle = huntAngle(f, battle.boss)
        battle.followUntil = 0
        if (f.action === "armor") f.armor = battle.time + 3.5
        if (f.action === "shield") f.shield = battle.passives.has("foam") ? 48 : 28
        if (f.action === "spray") f.strafe = direction
      }
      battle.events.push({ time: battle.time, action: f.action, left: Math.cos(f.angle) < 0 })
    } else if (moving) travelFish(battle, direction, 155 * dt)
  }
  if (!f.action) return
  const prev = f.age
  f.age += dt
  const form = huntSwordForms[f.action]
  const impact = (time, reach, damage, facing = -2) => {
    if (prev >= time || f.age < time) return
    if (huntDistance(f, battle.boss) <= reach && Math.cos(huntAngle(f, battle.boss) - f.angle) >= facing)
      strike(battle, damage, f.action)
    else miss(battle, f.action)
  }
  if (f.action === "stagger") {
    if (f.age < 0.22) travelFish(battle, huntAngle(battle.boss, f), 240 * dt)
  } else if (form) {
    const stride = (start, end, speed) => Math.max(0, Math.min(f.age, end / 30) - Math.max(prev, start / 30)) * speed
    const travel = f.action === "thrust" ? stride(21, 31, 235) : f.action === "vault" ? stride(15, 43, 91) : 0
    if (travel) travelFish(battle, f.angle, travel)
    impact(form.impact / 30, form.reach, form.damage + (f.parried ? 12 : 0), 0)
  } else if (["slip", "retreat", "hide"].includes(f.action)) {
    if (f.age < 0.36)
      travelFish(
        battle,
        f.angle,
        (f.action === "slip" ? 478 : f.action === "hide" ? 620 : 390) * dt,
        f.action === "slip" ? f.flank : 0,
      )
  } else if (f.action === "blade") {
    if (f.age < 0.12) travelFish(battle, f.angle, 145 * dt)
    impact(0.16, 104, 11, 0.15)
  } else if (f.action === "counter") {
    if (f.age > 0.16 && f.age < 0.38) travelFish(battle, f.angle, 460 * dt, f.flank)
    impact(0.4, 152, 27)
  } else if (f.action === "hammer") {
    impact(0.77, 135, 33)
  } else if (f.action === "rest") {
    f.energy = Math.min(battle.endurance, f.energy + dt * 40)
  } else if (f.action === "spray" || f.action === "cannon") {
    const light = f.action === "spray"
    if (light) travelFish(battle, f.strafe, 90 * dt)
    const release = light ? 0.21 : 0.65
    if (prev < release && f.age >= release) {
      battle.shots.push({ x: f.x, y: f.y, angle: f.angle, life: 0.71, damage: light ? 9 : 24, action: f.action })
      battle.events.push({ time: battle.time, release: f.action })
    }
  }
  if (f.age >= huntSkills[f.action].duration) f.action = ""
}

export function travelFish(battle, angle, distance, flank = 0) {
  const f = battle.fish,
    x = f.x,
    y = f.y
  const step = f.armor > battle.time ? distance * 0.7 : distance
  huntMoveBody(f, battle.boss, battle.species, Math.cos(angle) * step, Math.sin(angle) * step, false, flank)
  if (battle.passives.has("flow"))
    f.energy = Math.min(battle.endurance, f.energy + Math.hypot(f.x - x, f.y - y) * 0.035)
}

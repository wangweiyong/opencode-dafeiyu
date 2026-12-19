export function phase(battle, stage, duration) {
  Object.assign(battle.boss, { stage, duration, age: 0, hit: false })
}

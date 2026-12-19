import { attacks, counter, effects, examples, names, skills, triggers } from "./catalog.js"
import { actor, atlases } from "./cels.js"
import { lift } from "./hunter.js"
import { duration, patterns, pose } from "./monster.js"

const common = {
  idle: ["待机", "呼吸循环。切换动作时可叠加这一姿势的首帧，比较体型。"],
  pivot: ["转身", "先转向正面，再以支撑脚为轴转到另一侧。"],
}
const player = {
  ...common,
  guard: ["持刀戒备", "保持中段架势，等待出招机会。"],
  run: ["持刀奔跑", "前进、绕行和退步共用的跑动循环。"],
  hurt: ["受击", "受击后仰，单膝落地，撑起身子回到持刀架势。"],
  lost: ["力尽", "受击后跪倒，停在落败姿势。"],
  win: ["讨伐成功", "落地后放低刀尖，站稳，笑着举起大太刀。"],
  bow: ["收刀行礼", "保留的行礼动作，仅供单独查看。"],
}
const beast = {
  ...common,
  wait: ["低头蓄势", "备用的短待机片段。"],
  paw: ["刨蹄", "双冲起手，前蹄刨地后低头压角。"],
  gallop: ["奔冲", "双冲的四蹄腾空与着地循环。"],
  brake: ["急刹", "前蹄撑地，屈腿刹停。这里以原片段速度播放。"],
  turn: ["折返", "从正面拧回侧身，压角准备第二冲。"],
  land: ["收势", "双冲结束后收拢四蹄，抬头站稳。"],
  twin: [names.twin, "刨蹄、前冲、急刹转身，再反向冲锋。二阶段冲过的地面会留下雷迹，关闭「雷电」可原地看动作。"],
  lift: [names.lift, "压低角尖，前蹄离地，向上掀挑后重重落回石板路。"],
  kick: [names.kick, "重心移向前蹄，后腿同时蹬出，攻击身后。"],
  drill: [names.drill, "角冠合拢为钻，先沿直线突顶，再贴地压角。第二段可用跃潮下劈越过。"],
  arc: [names.arc, "双冲收势后抬角引雷，前后各一次。展示角冠完好时的完整动作，破角后第二次落雷失效。"],
  roar: [names.roar, "两阶段共用一次转场。昂首时角冠裂开，落地时已是第二形态。"],
  topple: [names.topple, "失衡后跪倒、侧卧，再撑地起身。"],
  dead: ["倒下", "四蹄失力，侧卧后不再起身。"],
}
const heroGroups = [
  ["刀法", Object.keys(attacks)],
  ["生存", ["D1", "D2", "D3", "D4"]],
  ["收益", Object.keys(effects)],
  ["触发条件", Object.keys(triggers)],
  ["基础动作", Object.keys(player)],
]
const beastGroups = [
  ["招式", ["twin", "lift", "kick", "drill", "arc"]],
  ["阶段与受击", ["roar", "topple", "dead"]],
  ["双冲分解", ["paw", "gallop", "brake", "turn", "land"]],
  ["基础动作", ["idle", "pivot", "wait"]],
]

// Selected instants for the contact sheet. Damage timing comes from the combat data.
const highlights = {
  A1: [0, 9, 12, 21, 30, 47],
  A2: [0, 7, 13, 24, 36, 47],
  A3: [0, 25, 42, 48, 61, 83],
  A4: [0, 33, 58, 106, 112, 155],
  A5: [0, 16, 24, 28, 42, 53],
  A6: [0, 11, 30, 40, 44, 77],
  D1: [0, 3, 6, 11, 21, 27],
  D2: [0, 5, 12, 19, 25, 35],
  D3: [0, 4, 7, 11, 24, 33],
  E4: [0, 5, 12, 16, 20, 23],
  hurt: [0, 5, 10, 15, 20, 25],
  win: [0, 18, 19, 32, 33, 89],
  bow: [0, 29, 52, 71, 122, 181],
  lost: [0, 5, 18, 26, 37, 63],
  twin: [39, 54, 71, 91, 106, 125],
  lift: [0, 28, 43, 54, 80, 126],
  kick: [0, 15, 23, 30, 45, 89],
  drill: [0, 33, 48, 63, 78, 151],
  arc: [0, 18, 33, 51, 66, 123],
  roar: [0, 16, 27, 28, 40, 59],
  topple: [0, 12, 30, 97, 138, 149],
  dead: [0, 8, 17, 31, 41, 127],
}

export function repertoire(who) {
  const hero = who === "hero"
  const frames = atlases[who].frames
  return (hero ? heroGroups : beastGroups).flatMap(([group, list]) =>
    list
      .filter((id) => hero || id === "twin" || frames[id])
      .map((id) => {
        const clip = examples[id] ?? id
        const skill = skills[id]
        const [name, detail] = skill
          ? [skill.name, skill.detail + (triggers[id] ? "，触发已装备的收益。" : "") + (skill.note ?? "")]
          : (hero ? player : beast)[id]
        const length =
          id === "pivot"
            ? hero
              ? 14
              : 24
            : hero
              ? frames[clip].length
              : (duration(id, who === "storm" ? 2 : 1) ?? frames[id].length)
        const hits = (hero ? (clip === "E4" ? counter : attacks[clip]) : patterns[id])?.hits ?? []
        const points =
          highlights[clip]?.map((t) => Math.min(t, length - 1)) ??
          Array.from({ length: 6 }, (_, i) => Math.round(((length - 1) * i) / 5))
        const example = examples[id] && (skills[clip]?.name ?? player[clip][0])
        return { who, id, group, clip, name, detail, example, duration: length, hits, points }
      }),
  )
}

// Project the combat timeline onto a fixed mark on the floor. Pivot samples
// run out and back around the instant when the facing direction changes.
export function sample(item, t, reference = false) {
  const hero = item.who === "hero"
  const swap = item.id === "roar"
  const who = swap ? (t < 28 ? "bull" : "storm") : item.who
  const pivot = item.id === "pivot"
  const dir = (hero ? 1 : -1) * ((pivot && t >= item.duration / 2) || (item.id === "twin" && t >= 78) ? -1 : 1)
  const [clip, age] = reference
    ? ["idle", 0]
    : pivot
      ? ["pivot", Math.min(t, item.duration - t)]
      : hero
        ? [item.clip, t]
        : pose({ move: item.id, age: t, phase: who === "storm" ? 2 : 1 })
  const y = 694 - (hero ? (lift(clip, age) * 1.34) / 1.045 : 0)
  const model = actor(who, clip, age, dir, hero ? 676 : 720, y, 1.34)
  return { model, clip, age }
}

// Timings use a 60 Hz clock. One frame on the design sheet is two ticks here.
export const firstHunt = 2611249
export const attacks = {
  A1: {
    name: "反手连切",
    kind: "连击",
    cost: 10,
    reach: 32,
    step: 8,
    arc: 100,
    duration: 48,
    hits: [
      [12, 8, 2],
      [30, 12, 3],
    ],
    detail: "斜挑后顺势压回。第一刀后可收手接防御，两段分别累计连中。",
  },
  A2: {
    name: "伏身突刺",
    kind: "追击",
    cost: 12,
    reach: 40,
    step: 80,
    arc: 0,
    duration: 48,
    hits: [[24, 17, 7]],
    detail: "压低身位直进 80，刀尖刺向起手方向。对手横移或迎面冲撞时容易吃亏。",
  },
  A3: {
    name: "沉锋上挑",
    kind: "破势",
    cost: 21,
    reach: 38,
    step: 6,
    arc: 70,
    duration: 84,
    hits: [[48, 33, 34]],
    detail: "从膝外侧斜挑。挑中暴露的角根造成 50 点失衡，累计 100 点可击倒。",
  },
  A4: {
    name: "蓄潮重斩",
    kind: "蓄力",
    cost: 30,
    reach: 46,
    step: 14,
    arc: 65,
    duration: 156,
    hits: [[112, 68, 18]],
    detail: "双手高举，蓄满后纵斩。起手后无法取消，适合长破绽或搭配强韧。",
  },
  A5: {
    name: "错步横斩",
    kind: "绕侧",
    cost: 12,
    reach: 34,
    step: 0,
    arc: 150,
    duration: 54,
    hits: [[28, 16, 6]],
    detail: "沿身侧错步 58，横扫前方。靠换位避开窄角攻击，移动期间仍会受伤。",
  },
  A6: {
    name: "跃潮下劈",
    kind: "跳劈",
    cost: 18,
    reach: 30,
    step: 32,
    arc: 60,
    duration: 78,
    hits: [[44, 27, 21]],
    detail: "提膝跃起，沿下落方向劈斩。第 0.27 至 0.67 秒可越过合冠钻顶的第二段压角。",
  },
}
export const counter = { name: "回切", cost: 5, reach: 32, step: 6, arc: 100, duration: 24, hits: [[12, 8, 2]] }
export const defense = {
  D1: {
    name: "侧闪",
    kind: "闪避",
    cost: 13,
    cd: 81,
    duration: 28,
    detail: "贴地横闪，短暂无敌。避险搭配回转，可以连续应对两次冲撞。",
  },
  D2: {
    name: "后撤",
    kind: "拉开",
    cost: 10,
    cd: 95,
    duration: 36,
    detail: "向身后撤出 124，避开掀挑与合冠。街边空间有限，后撤不能穿过牛角。",
  },
  D3: {
    name: "架挡",
    kind: "坚守",
    cost: 14,
    cd: 108,
    duration: 34,
    detail: "双手架刀，抵消 26 点伤害。站位不变，能在放下刀后立刻反击。",
  },
  D4: {
    name: "强韧",
    kind: "抗打断",
    cost: 5,
    cd: 168,
    duration: 0,
    detail: "进攻起手时一同发动。直到收刀，受伤不会中断攻击，移动速度降低，仍会损失生命。",
  },
}
export const triggers = {
  T1: { name: "避险", detail: "原地会被命中，靠移动、起跳或无敌避开完整一段攻击后" },
  T2: { name: "承击", detail: "每次受击消耗架挡值或生命后" },
  T3: { name: "连中", detail: "每命中三段攻击后", note: "受到生命伤害会清空连中计数。" },
  T4: { name: "重击", detail: "单段基础伤害达到 25 并命中后", note: "上挑、重斩与下劈符合条件。" },
  T5: { name: "换位", detail: "每主动接近或绕行 80 距离后", note: "击退和原地后撤不计入距离。" },
}
export const effects = {
  E1: { name: "回气", detail: "恢复 12 点体力，最多 85 点。" },
  E2: { name: "回转", detail: "所有冷却中的生存动作缩短 0.55 秒。不储存次数。" },
  E3: { name: "裂甲", detail: "下一次击中角部时额外扣除 18 点部位耐久。" },
  E4: { name: "回切", detail: "1.35 秒内可消耗 5 点体力追加一刀，造成 8 点伤害。追击不会再次触发收益。" },
  E5: { name: "蓄势", detail: "下一次主动攻击首个命中伤害提升 35%。挥空也会消耗。" },
}
export const examples = {
  D4: "A4",
  T1: "D1",
  T2: "D3",
  T3: "A1",
  T4: "A3",
  T5: "A2",
  E1: "guard",
  E2: "D1",
  E3: "A3",
  E5: "A4",
}
export const skills = { ...attacks, ...defense, ...triggers, ...effects }
export const names = {
  twin: "叩铃双冲",
  lift: "仰角掀挑",
  kick: "压甲后蹬",
  drill: "合冠钻顶",
  arc: "金络回雷",
  roar: "角冠开裂",
  topple: "失衡倒地",
}
export const presets = [
  { name: "听铃", kit: ["A1", "A3", "D1", "D3", "T1", "E2"] },
  { name: "破势", kit: ["A3", "A4", "D3", "D4", "T4", "E5"] },
  { name: "逐浪", kit: ["A2", "A5", "D1", "D2", "T5", "E3"] },
  { name: "回锋", kit: ["A1", "A6", "D1", "D3", "T3", "E4"] },
]
export function synergy(kit) {
  const t = kit.find((k) => triggers[k])
  const e = kit.find((k) => effects[k])
  if (t === "T4" && !kit.some((k) => attacks[k]?.hits.some((hit) => hit[1] >= 25)))
    return "当前两招均无法触发重击。可换上沉锋上挑、蓄潮重斩或跃潮下劈。"
  return triggers[t].detail + "，" + effects[e].detail
}

import { life } from "../../hunt/monster.js"

export const huntSpecies = [
  {
    id: "thunderhorn",
    name: ["雷角兽", "Thunderhorn"],
    place: ["雷鸣山谷", "Thunder Valley"],
    health: life,
    radius: 52,
    part: ["鸣雷断角", "Resonant horn"],
    outfit: "horn",
    clue: [
      "刨蹄后会连续冲撞。半血后雷电缠身，破角能阻止第二次放电。",
      "Hoof scrapes signal two rushes. At half health it turns electric. Break the horn to stop the second discharge.",
    ],
  },
  {
    id: "mossshell",
    name: ["苔甲异尾龟", "Mossback Curltail"],
    place: ["苇灯湿地", "Reedlight Marsh"],
    health: 460,
    radius: 56,
    part: ["苔纹尾甲", "Moss tail plate"],
    outfit: "moss",
    clue: [
      "卷尾扫过去还会折返。退远一些，等尾甲落地再砸。",
      "Its curled tail sweeps twice. Step back and strike the grounded plates.",
    ],
  },
  {
    id: "cloudwing",
    name: ["涡眼飞魔", "Vortex-Eye Fiend"],
    place: ["云栖山脊", "Cloudrest Ridge"],
    health: 520,
    radius: 48,
    part: ["涡纹翼膜", "Whorled wing membrane"],
    outfit: "plume",
    clue: [
      "它盯住旧脚印才俯冲。让开落点，趁它拢翅攻击翼膜。",
      "Its dive locks onto a footprint. Leave the landing zone and strike the folding wings.",
    ],
  },
]

// Earlier versions reused the same numeric targets for different monsters.
const archived = {
  id: "archived",
  archived: true,
  name: ["旧版狩猎", "Archived hunt"],
  place: ["旧猎场", "Past hunting ground"],
}
export const recordedSpecies = (record) => (record.version >= 4 && huntSpecies[record.target]) || archived

export const huntMoves = {
  surge: { windup: 2.5, active: 0.44, recovery: 1.4, cooldown: 12, damage: 38, reach: 211 },
  ram: { windup: 0.75, active: 0.32, recovery: 1.18, cooldown: 3.7, damage: 25, reach: 110, width: 34 },
  sweep: { windup: 0.83, active: 0.27, recovery: 0.9, cooldown: 2.7, damage: 17, reach: 142 },
  breath: { windup: 1.05, active: 0.65, recovery: 1.15, cooldown: 4.5, damage: 22, reach: 425, width: 31 },
  dive: { windup: 1.15, active: 0.27, recovery: 1.65, cooldown: 5.8, damage: 26, reach: 94 },
}

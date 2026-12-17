// The five v2 Spine clips are baked at 30 fps into eight-column sheets with a shared foot pivot.
export const huntSwordForms = {
  charge: { clip: "a002_000000", frames: 91, impact: 56, cost: 23, damage: 38, reach: 126, cooldown: 6 },
  parry: { clip: "a002_000030", frames: 61, impact: 35, cost: 17, damage: 19, reach: 123, cooldown: 5 },
  thrust: { clip: "a002_000100", frames: 61, impact: 31, cost: 14, damage: 20, reach: 112, cooldown: 3.4 },
  vault: { clip: "a002_004000", frames: 73, impact: 45, cost: 21, damage: 31, reach: 132, cooldown: 6.5 },
  quick: { clip: "a002_019000", frames: 17, impact: 7, cost: 7, damage: 10, reach: 102, cooldown: 0.85 },
}
export const legacySpecies = [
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
export const huntSpecies = [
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
    field: "mossshell",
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
    field: "thunderhorn",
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
    field: "thunderhorn",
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
export const recordedSpecies = (record) => (record.version >= 4 ? huntSpecies : legacySpecies)[record.target]
export const huntSkills = {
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
export const huntMoves = {
  surge: { windup: 2.5, active: 0.44, recovery: 1.4, cooldown: 12, damage: 38, reach: 211 },
  ram: { windup: 0.75, active: 0.32, recovery: 1.18, cooldown: 3.7, damage: 25, reach: 110, width: 34 },
  sweep: { windup: 0.83, active: 0.27, recovery: 0.9, cooldown: 2.7, damage: 17, reach: 142 },
  breath: { windup: 1.05, active: 0.65, recovery: 1.15, cooldown: 4.5, damage: 22, reach: 425, width: 31 },
  dive: { windup: 1.15, active: 0.27, recovery: 1.65, cooldown: 5.8, damage: 26, reach: 94 },
}

import { huntSpecies } from "../game/battle/catalog.js"

export const params = new URLSearchParams(location.hash.slice(1))
export const language = Number(params.get("lang")?.startsWith("en") ?? false)
export const tr = (zh, en) => (language ? en : zh)
const words = {
  notebook: ["相伴小本子", "Our notebook"],
  spectate: ["观看交战", "Watch battle"],
  lab: ["训练场", "Training ground"],
  guide: ["魔物图鉴", "Field guide"],
  presets: ["配装预设", "Saved kits"],
  relics: ["潮印工坊 · 佩戴一枚", "Sigils · equip one"],
  plan: ["远征计划", "Itinerary"],
  schedule: ["加入计划", "Queue trip"],
  depart: ["立即出发", "Leave now"],
  thunderhorn: ["鸣雷印", "Thunder sigil"],
  mossshell: ["苔甲印", "Moss sigil"],
  cloudwing: ["风翎印", "Plume sigil"],
  lantern: ["荧潮印", "Lantern sigil"],
  aurora: ["极光印", "Aurora sigil"],
  foam: ["坚韧泡泡", "Dense foam"],
  wind: ["踏雪", "Snow step"],
  stars: ["浮灯全灭的那一刻，我看见星星落进了水里。", "When the lanterns went out, the stars fell into the water."],
  whale: ["今天遇见一头会在夜空游泳的鲸鱼。", "A whale went swimming across the sky tonight."],
  part: ["看！这是我亲手带回的纪念品。", "Look what I brought back!"],
  summit: ["第一回登顶，风也在为我欢呼。", "First ascent. Even the wind cheered!"],
  rare: ["珍藏", "Rare"],
  brave: ["勇敢", "Brave"],
  curious: ["好奇", "Curious"],
  sleepy: ["爱偷懒", "Sleepy"],
  practice: ["再练一次翻滚！", "One more roll!"],
  exhausted: ["让我趴一会儿…", "Just a little rest…"],
  proud: ["看我的战利品！", "Look what I found!"],
  imitate: ["这招我也会！", "I can do that too!"],
  dizzy: ["还在冒星星…", "Still seeing stars…"],
  dream: ["又梦到冲撞了…", "That rush again…"],
  snack: ["背着你吃了两份烤鱼。", "Snuck off for two helpings of grilled fish."],
  stone: ["捡到一块像月亮的石头。", "Found a pebble shaped like the moon."],
  chase: ["贪吃惹来一群小兽，一路跑回了营地。", "A stolen snack led to a chase all the way home."],
  fishing: ["在河边摸了半小时鱼。", "Spent half an hour fishing by the river."],
  rescue: ["把迷路的小兽送回了巢里。", "Led a lost cub back to its nest."],
  nap: ["靠着行囊打了个盹。", "Napped against the satchel."],
  support: ["核心动作 II", "Core II"],
  reserve: ["生存动作 II", "Defense II"],
  link: ["被动 II", "Passive II"],
  synergy: ["被动 III", "Passive III"],
  none: ["空位", "Empty"],
  shield: ["泡泡护盾", "Bubble guard"],
  hide: ["深海潜行", "Submerge"],
  armor: ["超级大肥鱼", "Giant form"],
  rest: ["摆烂装死", "Play dead"],
  spray: ["游射泡泡", "Bubble volley"],
  refund: ["瞬闪回气", "Second wind"],
  rhythm: ["连闪蓄势", "Dodge rhythm"],
  reset: ["反击回转", "Quick reset"],
  brace: ["蓄力减伤", "Brace"],
  burst: ["碎盾增幅", "Shatter"],
  crusher: ["重击破甲", "Crush"],
  flow: ["游动回气", "Flow"],
  chill: ["寒流三连", "Chill"],
  range: ["远距增伤", "Long shot"],
  patient: ["机会主义者", "Opportunist"],
  breaker: ["破坏专家", "Part breaker"],
  kite: ["灵活游斗", "Skirmisher"],
  duelist: ["极限反击", "Duelist"],
  surge: ["雷电爆发", "Discharge"],
  fatigue: ["疲劳", "Exhausted"],
  recharge: ["蓄电", "Recharging"],
  wall: ["撞墙眩晕", "Wall stun"],
  cottage: ["大肥鱼的小屋", "Dafeiyu’s cottage"],
  roomBond: ["相伴", "Bond"],
  roomEnergy: ["体力", "Stamina"],
  roomTrip: ["远征中", "On expedition"],
  satchel: ["远征行囊", "Satchel"],
  worktable: ["整备台", "Workbench"],
  backToRoom: ["回到小屋", "Back to cottage"],
  tripProgress: ["远征进度", "Expedition progress"],
  home: ["大肥鱼的行囊", "Dafeiyu’s satchel"],
  coins: ["金币", "Coins"],
  style: ["战斗风格", "Temperament"],
  bold: ["果敢", "Bold"],
  careful: ["谨慎", "Cautious"],
  itinerary: ["行程", "Travel time"],
  walk: ["附近探路 · 约 1 分钟", "Local trail · about 1 min"],
  short: ["短程 · 30 分钟", "Short trip · 30 min"],
  long: ["远足 · 1 小时 / 2 场", "1 hr / 2 hunts"],
  roam: ["漫游 · 2 小时 / 3 场", "2 hrs / 3 hunts"],
  wardrobe: ["更衣箱", "Wardrobe"],
  maid: ["旅行裙", "Travel dress"],
  horn: ["金角披肩", "Thunderhorn mantle"],
  moss: ["苔花披风", "Moss cape"],
  plume: ["雾羽领", "Plume collar"],
  pierce: ["角刃追击", "Horn riposte"],
  gather: ["采集袋", "Forager’s pouch"],
  feather: ["风翎护符", "Plume charm"],
  ram: ["连续冲撞", "Chained rush"],
  stagger: ["被撞飞", "Knocked back"],
  broken: ["部位破坏", "Part broken"],
  sword: ["潮刃五式", "Five tide forms"],
  charge: ["蓄潮斩", "Tide cleave"],
  parry: ["架刀反切", "Parry riposte"],
  thrust: ["伏身突刺", "Low thrust"],
  vault: ["跃潮下劈", "Leaping cleave"],
  quick: ["反手快斩", "Backhand cut"],
  journal: ["远征手记", "Field journal"],
  camp: ["小屋", "Cottage"],
  workshop: ["整备", "Prepare"],
  album: ["旅途来信", "Postcards"],
  log: ["狩猎日志", "Hunt log"],
  hunter: ["随行猎手", "HUNTER"],
  dafeiyu: ["大肥鱼", "Dafeiyu"],
  loadout: ["出猎模组", "Hunting kit"],
  modify: ["调整配装", "Change kit"],
  packed: [
    "行囊会自动收好。她下次出门时，会带上这里选好的装备和地图。",
    "Her satchel saves itself. She’ll take this kit and map when she next heads out.",
  ],
  route: ["主线航路", "Expedition route"],
  training: ["数值训练", "Training"],
  forge: ["素材制作", "Crafting"],
  replay: ["战斗回放", "Recorded hunt"],
  back: ["收起", "Close"],
  rewind: ["从头看", "From start"],
  evade: ["生存动作 I", "Defense I"],
  finish: ["核心动作 I", "Core I"],
  charm: ["被动 I", "Passive I"],
  slip: ["短闪步", "Short dodge"],
  retreat: ["退潮步", "Backwash"],
  counter: ["闪后回身斩", "Dodge riposte"],
  cannon: ["蓄泡炮", "Bubble cannon"],
  hammer: ["鲸偶重槌", "Whale hammer"],
  gills: ["潮汐鳃", "Tide gills"],
  shell: ["护心贝", "Shell ward"],
  vitality: ["体力", "Endurance"],
  technique: ["招式威力", "Technique"],
  dew: ["潮露", "Dew"],
  shards: ["鳞片", "Scales"],
  won: ["讨伐成功", "Wyvern subdued"],
  lost: ["撤回营地", "Retreated"],
  blade: ["潮刃", "Tide blade"],
  hurt: ["受击", "Hit taken"],
  encounter: ["初次交锋", "Encounter"],
  sweep: ["翼尾横扫", "Tail sweep"],
  breath: ["吐息", "Breath"],
  dive: ["飞扑", "Dive"],
  cheer: ["欢呼", "Victory"],
  backswing: ["尾镰折返", "Return sweep"],
  echo: ["余震", "Aftershock"],
  recover: ["收招破绽", "Opening"],
  roar: ["龙怒", "Enraged"],
  down: ["失衡倒地", "Toppled"],
  stalk: ["游猎", "Stalking"],
}
export const photoTitles = {
  part: ["破坏", "Break"],
  summit: ["首胜", "First win"],
  stars: ["星雨", "Stars"],
  whale: ["夜鲸", "Whale"],
}
export const hints = {
  charge: ["单独装备蓄潮斩，抓住破绽蓄力重击。", "Commit to a heavy charged cleave in openings."],
  thrust: ["伏身前冲，刺向破绽。", "Close the gap with a low thrust."],
  vault: ["腾空躲避飞扑，落地重击。", "Leap over a dive and strike on landing."],
  quick: ["贴身快斩，收招时可接闪避。", "Fast close cuts can cancel into a dodge."],
  thunderhorn: ["每级反击伤害 +3", "Counter damage +3 per level"],
  mossshell: ["每级生命上限 +8", "Max HP +8 per level"],
  cloudwing: ["每级体力上限 +7", "Max stamina +7 per level"],
  lantern: ["每级部位伤害 +15%", "Part damage +15% per level"],
  aurora: ["每级破绽伤害 +5%", "Opening damage +5% per level"],
  foam: ["护盾吸收量从 28 提升到 48。", "Shields absorb 48 damage instead of 28."],
  wind: ["闪避无敌延长 0.12 秒。", "Extend dodge invulnerability by 0.12 s."],
  none: ["按顺序尝试已装备动作。", "Equipped actions are tried in order."],
  spray: ["边移动边发射小水泡。", "Move and fire a stream of bubbles."],
  shield: ["抵挡 28 点伤害，护盾破碎时抵抗打断。", "Absorb 28 damage and prevent stagger on break."],
  hide: ["潜入深水重新选位，规避 0.72 秒。", "Reposition underwater for 0.72 s."],
  armor: ["近身变大，3.5 秒内抗打断，移动减速 30%。", "Resist interruption for 3.5 s at 30% less speed."],
  rest: ["缺体力时趁安全趴下回气。", "Rest to regain stamina when safe."],
  refund: ["出招前 0.2 秒内闪避成功，恢复 16 体力。", "A perfect dodge within 0.2 s restores 16 stamina."],
  rhythm: ["每次连续闪避使反击伤害 +4，最多 +16。", "Consecutive dodges add 4 counter damage each, up to 16."],
  reset: ["反击命中立即刷新闪避。", "Ripostes reset dodge cooldowns."],
  brace: ["蓄力、举槌和蓄泡时减伤 45%。", "Take 45% less damage during heavy attacks."],
  burst: ["护盾破碎强化下一击 60%。", "A broken shield boosts the next hit by 60%."],
  crusher: ["重击对部位的伤害提高 80%。", "Heavy attacks deal 80% more part damage."],
  flow: ["游动时按移动距离恢复体力。", "Recover stamina as you move."],
  chill: ["连续三击使魔物减速 28%，持续 2 秒。", "Every third hit slows the monster 28% for 2 s."],
  range: ["距离越远伤害越高，最多 +40%。", "Distance adds up to 40% damage."],
  patient: ["退到安全距离，只在破绽和闪后抢攻。", "Keep clear until a recovery or a dodge."],
  breaker: ["优先重击未破坏部位，部位伤害 +65%。", "Favor heavy strikes and deal 65% more part damage."],
  kite: ["侧移游斗，远程优先拉开距离。", "Strafe and maintain distance with ranged moves."],
  duelist: ["近身等到最后一刻闪避，主动争取反击。", "Bait an attack at close range and dodge late."],
  bold: ["看见近身机会就起手蓄力。", "Commit to a close opening immediately."],
  careful: ["多留一步闪避的体力，等魔物收招再出重手。", "Reserve stamina for a dodge and wait for a recovery."],
  pierce: [
    "用断角磨出的刃口，闪后反击和突刺额外造成 18 点基础伤害。",
    "A horn edge adds 18 base damage to ripostes and thrusts.",
  ],
  gather: ["每趟额外装回一枚鳞片。", "Bring home one extra scale per hunt."],
  feather: ["加快体力恢复 55%。", "Recover stamina 55% faster."],
  sword: [
    "中距离突刺接敌，近身快斩；遇尾扫架刀，遇飞扑跃斩，破绽够长时蓄力。",
    "Thrust to close, cut in melee, parry sweeps, leap at dives and charge in openings.",
  ],
  slip: ["压低身形穿过尾扫，绕到怪物身后。", "Slip through the tail sweep and emerge behind the monster."],
  retreat: ["迎着怪物向后滑出一段距离，避开折返尾镰。", "Hop backward, beyond the reach of a returning tail."],
  counter: [
    "闪避后贴身回切，连续命中雷角可折断角尖。",
    "Cut back after a dodge. Repeated counters can break the horn.",
  ],
  cannon: ["抱紧鲸偶蓄泡，向锁定的方向发射。", "Charge the plush and fire down the locked bearing."],
  hammer: ["举起鲸偶砸在落点，击中收招中的魔物可令它倒地。", "Slam the plush into a recovering monster to topple it."],
  gills: ["体力恢复加快 35%，更容易接上追击。", "Recover stamina 35% faster to sustain skill chains."],
  shell: ["受到的伤害降低 30%。", "Take 30% less damage."],
}
export const roadsideNotes = {
  bridge: [
    "风比我还急着把信寄给你。还好，我先按住了它。",
    "The wind wanted to mail this even more than I did. I caught it just in time.",
  ],
  paperboat: [
    "纸船绕过了它的角尖。它一路低着头，看得比我还认真。",
    "My paper boat sailed past its horn. It watched even more closely than I did.",
  ],
  fireflies: [
    "我把手摊开，那点小灯又飞回了它背上的花丛。",
    "I opened my hands and the little light flew back to the flowers on its back.",
  ],
  kerchief: [
    "差一点就要去云底下找手帕了。幸好它叼住了另一头。",
    "I nearly had to look for my kerchief below the clouds. Luckily it caught the other end.",
  ],
}
export const legacyFindings = [
  [
    "她翻过灰棘龙守着的旧灯座，发现两道月牙形割痕一路伸向镜潮暗礁。",
    "Beyond Ashspine’s abandoned tide beacon, twin crescent cuts led out to Mirror Reef.",
  ],
  [
    "礁石上的灯芯还在，铜线上却缠着紫色羽毛。大肥鱼把下一站圈在了鸣雷高崖。",
    "The reef beacon still had its wick. A violet feather on its wire pointed to Thunder Bluff.",
  ],
  [
    "高崖上的雷翼终于平息。三座引潮灯依次亮起，大肥鱼沿着灯光找到了回家的海路。",
    "The storm fell quiet. One by one the three tide beacons lit the sea lane home.",
  ],
]
export const findings = [
  [
    "山口终于安静了。她把通往苇灯湿地的小路描进了地图。",
    "The pass fell quiet. She pencilled in the trail to Reedlight Marsh.",
  ],
  ["晨雾散开，一根蓝羽指向最后的云栖山脊。", "The morning mist lifted. A blue feather pointed to Cloudrest Ridge."],
  ["山脊那边，海面上亮起一排浮灯。", "Lanterns shine on the sea beyond the ridge."],
  ["潮水退去，露出一条通往北方的冰路。", "The ebb reveals an ice road to the north."],
  ["雪隼沿着极光，领我找到了回家的方向。", "The falcon showed me the way home under the northern lights."],
]
export const notes = [
  [
    ["嘘。那块会打雷的石头动了。", "Shh. The thundering rock just moved."],
    ["先别跑！我还抱着你的角呢！", "Wait! I’m still holding your horn!"],
    ["我的新披肩，比山顶的风还威风。", "My new mantle looks grand up here."],
  ],
  [
    ["鱼没咬钩，浮岛倒是眨眼了。", "No bites. The floating island blinked."],
    ["这片尾甲正好装进行囊。", "This tail plate just fits my bag."],
    ["披上苔花，我也能混进湿地了。", "In my moss cape I blend right in."],
  ],
  [
    ["饭团分你，给我留个位子。", "Half my rice ball for a seat?"],
    ["接住了！翎毛比我胳膊还长。", "Caught it! It’s longer than my arm."],
    ["山脊的风把我们俩都梳得很漂亮。", "The ridge wind styled both our feathers."],
  ],
]
export const postcards = {
  ash: [
    {
      file: "ash-embers",
      note: [
        "我剥好了这块，另一块留给生火的家伙。",
        "I peeled this one. The other is for the fellow who lit the fire.",
      ],
    },
    {
      file: "ash-shelter",
      note: ["它的翅膀底下，刚好有一个干位置。", "There was one dry spot under that wing. Just my size."],
    },
  ],
  reef: [
    {
      file: "reef-boat",
      note: ["小船搁浅了，幸好船尾有条尾巴帮忙。", "Our leaf boat ran aground. A tail gave it a little push."],
    },
    {
      file: "reef-tracks",
      note: ["我试了试，一只脚刚好踩进它的爪印。", "I tried it. My whole shoe fits in one of its tracks."],
    },
  ],
  storm: [
    {
      file: "storm-kite",
      note: [
        "我拿线轴，它扶风筝。等风的事归我们俩。",
        "I held the spool and it held the kite. We both waited for the wind.",
      ],
    },
    {
      file: "storm-letter",
      note: ["山顶风大，写信得借一只爪子压纸。", "Letters on this windy ridge need a claw to hold the page."],
    },
  ],
}
export const word = (id) => words[id]?.[language] ?? id
export const secs = (t) =>
  Math.floor(Math.max(0, t) / 60) + ":" + String(Math.max(0, Math.floor(t)) % 60).padStart(2, "0")
export function relicName(id, rank) {
  return word(id) + " Lv." + rank
}
export function momentName(e, target) {
  if (e.phase) return word(e.phase)
  if (e.dodge) return (e.perfect ? tr("完美闪避", "Perfect dodge") : tr("闪避", "Dodge")) + " ×" + e.dodge
  if (e.miss) return word(e.miss) + tr("打空", " missed")
  if (e.guard) return word(e.guard)
  if (e.part) return tr("破坏 · ", "Broke · ") + huntSpecies[target].part[language]
  if (e.fallen) return word(e.move) + tr(" · 倒下", " · Fell")
  if (e.interrupted) return word(e.move) + tr("打断", " interrupted ") + word(e.interrupted)
  if (e.hit === "hurt" && e.damage >= 20) return word(e.move) + tr(" · 重伤", " · Heavy hit")
  if (e.hit === "hurt") return word(e.move) + tr("命中", " connected")
  return word(e.hit)
}

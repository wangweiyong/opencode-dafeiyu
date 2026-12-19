import { names, skills } from "../hunt/catalog.js"
import { huntSpecies } from "../game/battle/catalog.js"

export const params = new URLSearchParams(location.hash.slice(1))
export const language = Number(params.get("lang")?.startsWith("en") ?? false)
export const tr = (zh, en) => (language ? en : zh)
const words = {
  notebook: ["相伴小本子", "Our notebook"],
  spectate: ["观看交战", "Watch battle"],
  loadout: ["战前配装", "Loadout"],
  editKit: ["调整配装", "Edit loadout"],
  nextHunt: ["保存后从下一场狩猎生效。", "Changes apply to the next hunt."],
  fullscreen: ["全屏", "Full screen"],
  hud: ["界面", "HUD"],
  guide: ["魔物图鉴", "Field guide"],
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
  nap: ["靠着树桩打了个盹。", "Napped against a stump."],
  cottage: ["大肥鱼的小屋", "Dafeiyu’s cottage"],
  resting: ["大肥鱼躺在床上", "Dafeiyu is lying in bed"],
  scrolling: ["大肥鱼趴在床上看手机", "Dafeiyu is looking at her phone in bed"],
  computer: ["大肥鱼坐在电脑前打字", "Dafeiyu is typing on her laptop"],
  roomEnergy: ["体力", "Stamina"],
  roomTrip: ["远征中", "On expedition"],
  worktable: ["整备台", "Workshop"],
  backToRoom: ["回到小屋", "Back to cottage"],
  wardrobe: ["更衣箱", "Wardrobe"],
  maid: ["旅行裙", "Travel dress"],
  horn: ["金角披肩", "Thunderhorn mantle"],
  moss: ["苔花披风", "Moss cape"],
  plume: ["雾羽领", "Plume collar"],
  broken: ["部位破坏", "Part broken"],
  journal: ["远征手记", "Field journal"],
  album: ["旅途来信", "Postcards"],
  log: ["狩猎日志", "Hunt log"],
  dafeiyu: ["大肥鱼", "Dafeiyu"],
  replay: ["战斗回放", "Recorded hunt"],
  back: ["收起", "Close"],
  rewind: ["从头看", "From start"],
  shards: ["鳞片", "Scales"],
  won: ["讨伐成功", "Hunt successful"],
  lost: ["撤回营地", "Retreated"],
  encounter: ["初次交锋", "Encounter"],
  roar: ["二阶段 · 雷角觉醒", "Phase II · Awakening"],
}
export const photoTitles = {
  part: ["破坏", "Break"],
  summit: ["首胜", "First win"],
  stars: ["星雨", "Stars"],
  whale: ["夜鲸", "Whale"],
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
export const findings = [
  [
    "山口终于安静了。她把通往苇灯湿地的小路描进了地图。",
    "The pass fell quiet. She pencilled in the trail to Reedlight Marsh.",
  ],
  ["晨雾散开，一根蓝羽指向最后的云栖山脊。", "The morning mist lifted. A blue feather pointed to Cloudrest Ridge."],
  ["越过山脊，海面上的浮灯照亮了回家的路。", "Beyond the ridge, floating lights marked the way home."],
]
export const notes = [
  [
    ["嘘。那块会打雷的石头动了。", "Shh. The thundering rock just moved."],
    ["先别跑！我还抱着你的角呢！", "Wait! I’m still holding your horn!"],
    ["我的新披肩，比山顶的风还威风。", "My new mantle looks grand up here."],
  ],
  [
    ["鱼没咬钩，浮岛倒是眨眼了。", "No bites. The floating island blinked."],
    ["这片尾甲正好带回家。", "This tail plate just fits my bag."],
    ["披上苔花，我也能混进湿地了。", "In my moss cape I blend right in."],
  ],
  [
    ["饭团分你，给我留个位子。", "Half my rice ball for a seat?"],
    ["接住了！翎毛比我胳膊还长。", "Caught it! It’s longer than my arm."],
    ["山脊的风把我们俩都梳得很漂亮。", "The ridge wind styled both our feathers."],
  ],
]
export const word = (id) => words[id]?.[language] ?? skills[id]?.name ?? names[id] ?? id
export const secs = (t) =>
  Math.floor(Math.max(0, t) / 60) + ":" + String(Math.max(0, Math.floor(t)) % 60).padStart(2, "0")
export function momentName(e, target) {
  if (e.type === "dodge") return tr("闪避 · ", "Dodge · ") + word(e.attack)
  if (e.type === "block") return tr("格挡 · ", "Block · ") + word(e.key)
  if (e.type === "proc") return word(e.trigger) + " → " + word(e.key)
  if (e.type === "fizzle") return tr("破角 · 回雷失效", "Broken horn · Discharge failed")
  if (e.launch) return word(e.key) + tr(" · 击飞", " · Launched")
  if (e.type === "phase") return word("roar")
  if (e.type === "break") return tr("破坏 · ", "Broke · ") + huntSpecies[target].part[language]
  if (e.interrupted) return word(e.key) + tr("打断", " interrupted ") + word(e.interrupted)
  if (e.type === "wound") return word(e.key) + tr(" · 重伤", " · Heavy hit")
  return word(e.key)
}

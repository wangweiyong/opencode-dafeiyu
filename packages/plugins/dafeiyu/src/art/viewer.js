import { huntSpecies } from "../game/battle/catalog.js"
import { newCamp } from "../game/expedition/camp.js"
import { recordHunt } from "../game/expedition/departure.js"
import { recordedFrame } from "../game/replay/frames.js"
import { HuntArt } from "./field.js"
import { beastSequence, beastSignatures, drawBeastStudy } from "./study.js"

const el = (id) => document.getElementById(id)
const names = {
  idle: "待机",
  walk: "行走",
  roar: "怒吼",
  ram: "连环冲撞",
  surge: "蓄雷爆发",
  sweep: "扫尾",
  breath: "吐息",
  dive: "俯冲",
  hit: "受击",
  down: "倒地起身",
  defeat: "战败",
  echo: "余震",
  backswing: "折返扫尾",
  fallen: "战败",
  fatigue: "力竭",
  recharge: "蓄电",
  stalk: "接近",
  recover: "收招",
  windup: "前摇",
  active: "出招",
}
const specials = ["连环冲撞", "折返扇扫", "振翅俯冲", "吐息追扫", "二连俯冲"]
const hunts = new Map()
let target,
  art,
  mode,
  sequence,
  playing = true,
  seconds = 0,
  length = 0,
  then = 0
function actionName(k) {
  const [stage, skill] = k.split("-")
  return skill ? names[skill] + " · " + names[stage] : names[stage]
}
function chooseMove(key) {
  mode = key
  const duel = key === "replay"
  if (duel && !hunts.has(target)) {
    const camp = newCamp()
    camp.target = target
    camp.gear.evade = "slip"
    camp.vitality = 12
    camp.technique = 6
    hunts.set(target, recordHunt(camp, Date.now()))
  }
  el("broken").disabled = duel
  el("broken").parentElement.hidden = duel
  sequence = duel ? [] : beastSequence(target, mode, el("broken").checked)
  length = duel ? hunts.get(target).duration : sequence.reduce((v, p) => v + p[1], 0)
  el("bar").max = length
  for (const b of el("moves").children) b.classList.toggle("on", b.dataset.key === key)
  el("replay").classList.toggle("on", duel)
  seconds = 0
  then = performance.now()
  paint()
}
function paint() {
  if (!art) return
  const cv = el("screen")
  if (mode === "replay") {
    const hunt = hunts.get(target),
      f = recordedFrame(hunt, seconds)
    art.draw(cv, f)
    el("stage").textContent =
      seconds === length
        ? hunt.result === "won"
          ? "讨伐成功"
          : "撤回营地"
        : [names[f.boss.stage], ["active", "windup"].includes(f.boss.stage) ? names[f.boss.move] : null]
            .filter(Boolean)
            .join(" · ")
    el("life").textContent =
      "大肥鱼　" +
      f.fish.hp +
      " / " +
      hunt.hp +
      "　　　" +
      huntSpecies[target].name[0] +
      "　" +
      f.boss.hp +
      " / " +
      hunt.bossHp +
      (f.boss.broken ? "　部位已破坏" : "")
  } else {
    el("life").textContent = ""
    el("stage").textContent = actionName(
      drawBeastStudy(cv, art.beast, art.field, target, sequence, seconds, el("broken").checked),
    )
  }
  el("read").textContent = seconds.toFixed(2) + " / " + length.toFixed(2) + " s"
  el("bar").value = seconds
}
async function select(i) {
  target = i
  art = null
  el("stage").textContent = "正在加载"
  el("life").textContent = ""
  el("broken").checked = false
  el("moves").replaceChildren()
  el("replay").disabled = true
  for (const [j, b] of [...el("species").children].entries()) b.classList.toggle("on", i === j)
  const s = huntSpecies[i]
  el("name").textContent = s.name[0]
  el("place").textContent = s.place[0] + "　 /　" + s.name[1]
  el("part").textContent = "可破坏　" + s.part[0]
  el("clue").textContent = s.clue[0]
  const a = new HuntArt(i, true)
  await a.ready
  if (target !== i) return
  art = a
  const signature = beastSignatures[i]
  for (const k of new Set([
    signature,
    "idle",
    "walk",
    "roar",
    "ram",
    "surge",
    "sweep",
    "breath",
    "dive",
    "hit",
    "down",
    "defeat",
  ])) {
    if (!a.beast.clips[k]) continue
    const b = document.createElement("button")
    b.textContent = signature === k ? specials[i] : names[k]
    b.dataset.key = k
    b.onclick = () => {
      chooseMove(k)
      toggle(true)
    }
    el("moves").append(b)
  }
  el("replay").disabled = false
  chooseMove(signature)
}
for (const [i, s] of huntSpecies.entries()) {
  const b = document.createElement("button")
  b.innerHTML = s.name[0] + "<small>0" + (i + 1) + "　" + specials[i] + "</small>"
  b.onclick = () => {
    toggle(true)
    select(i)
  }
  el("species").append(b)
}
function toggle(value) {
  playing = value
  then = performance.now()
  el("play").textContent = playing ? "Ⅱ　暂停" : "▶　播放"
}
function seek(t) {
  toggle(false)
  seconds = Math.min(length, Math.max(0, t))
  paint()
}
el("broken").onchange = () => chooseMove(mode)
el("replay").onclick = () => {
  chooseMove("replay")
  toggle(true)
}
el("bar").oninput = (e) => seek(+e.target.value)
el("play").onclick = () => toggle(!playing)
el("next").onclick = () => seek(seconds + 1 / 30)
el("prev").onclick = () => seek(seconds - 1 / 30)
document.onkeydown = (e) => {
  if (e.target.tagName === "SELECT") return
  const key = { ArrowRight: "next", ArrowLeft: "prev", Space: "play" }[e.code]
  if (key) {
    e.preventDefault()
    el(key).click()
  }
}
function update(now) {
  if (art && playing) {
    seconds = (seconds + (Math.max(0, now - then) * el("speed").value) / 1000) % length
    paint()
  }
  then = now
  requestAnimationFrame(update)
}
select(3)
requestAnimationFrame(update)

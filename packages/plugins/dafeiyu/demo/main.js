import { createDuel } from "../src/art/moonhunt/duel.js"
import { ease, scoreHunt } from "../src/art/moonhunt/score.js"
import { createSound } from "../src/art/moonhunt/sound.js"
import { newCamp } from "../src/game/expedition/camp.js"
import { simulate } from "../src/game/replay/recording.js"

const camp = newCamp()
Object.assign(camp.gear, { evade: "slip", style: "duelist", finish: "pierce", support: "quick", link: "reset" })
const score = scoreHunt(simulate({ ...camp, technique: 2, vitality: 2 }, 9901))
const duration = score.duration
const music = createSound(score)
const canvas = document.querySelector("canvas")
const slider = document.querySelector("input")
const play = document.querySelector("#play")
const sound = document.querySelector("#sound")
const clock = document.querySelector("time")
slider.max = duration
async function start() {
  const draw = await createDuel(
    canvas,
    score,
    sprites,
    0,
    (t) =>
      1.12 * ease((t - 1.96) / 0.6) * ease((5.79 - t) / 1.23) -
      0.89 * ease((t - 9.6) / 1.3) * ease((15.65 - t) / 0.48) +
      0.88 * ease((t - 18.98) / 0.57),
  )
  let playing = false,
    startTime,
    animation,
    position = 0,
    muted = false
  function show(time) {
    position = Math.min(duration, time)
    slider.value = position
    clock.textContent = position.toFixed(1) + " / " + duration.toFixed(1)
    draw(position)
  }
  function pause() {
    cancelAnimationFrame(animation)
    music.stop()
    playing = false
    play.textContent = position === duration ? "再战一次" : "继续"
  }
  function tick() {
    show((performance.now() - startTime) / 1000)
    if (position >= duration) return pause()
    animation = requestAnimationFrame(tick)
  }
  function run() {
    if (position >= duration) position = 0
    if (!muted) music.play(position)
    playing = true
    startTime = performance.now() - position * 1000
    play.textContent = "暂停"
    tick()
  }
  const toggle = () => (playing ? pause() : run())
  play.onclick = canvas.onclick = toggle
  document.querySelector("#restart").onclick = () => {
    pause()
    show(0)
    run()
  }
  slider.oninput = () => {
    show(+slider.value)
    pause()
  }
  document.querySelector("#full").onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.querySelector("main").requestFullscreen()
  sound.onclick = () => {
    muted = !muted
    sound.textContent = muted ? "声音关" : "声音开"
    if (playing) muted ? music.stop() : music.play(position)
  }
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault()
      toggle()
    }
  })
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) pause()
  })
  show(0)
  play.disabled = false
  play.textContent = "开始狩猎"
}
start()

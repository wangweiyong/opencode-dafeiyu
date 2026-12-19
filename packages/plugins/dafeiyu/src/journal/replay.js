import { recordedSpecies } from "../game/battle/catalog.js"
import { highlight } from "../game/expedition/settlement.js"
import { report } from "../game/replay/report.js"
import { loadArt } from "../hunt/assets.js"
import { direct } from "../hunt/director.js"
import { music } from "../hunt/sound.js"
import { stage } from "../hunt/stage.js"
import { byId, button, reduced } from "./dom.js"
import { tr, word, language, secs, momentName } from "./words.js"

export function createPlayer(state, readVisibleMail) {
  const dialog = byId("replay")
  const canvas = dialog.querySelector("canvas")
  const sound = byId("hunt-sound")
  const slider = byId("scrub")
  const progress = byId("battle-load")
  const speeds = [1, 1.5, 2, 4, 0.25, 0.5]
  let controller, run, draw, mix, duration, lastFrame, raf
  let playing = false
  let muted = false
  let hud = true
  let playhead = 0
  let speed = 1
  let fullscreen = false

  async function openReplay(id, start) {
    await playTape(await state.ledger.read("replays", id), start)
  }

  async function playTape(tape, start = 0, watch = false) {
    controller = new AbortController()
    const signal = controller.signal
    duration = tape.duration
    playhead = Math.min(start, duration)
    speed = 1
    hud = true
    slider.max = duration
    slider.value = playhead
    byId("speed").textContent = "1×"
    byId("hud").setAttribute("aria-pressed", "true")
    byId("mode").textContent = watch ? word("spectate") : word("replay")
    byId("replay-name").textContent = recordedSpecies(tape).name[language]
    byId("moments").replaceChildren(
      ...(watch ? [] : tape.events.filter(highlight)).map((event) =>
        button(secs(event.time) + " " + momentName(event, tape.target), () => seek(event.time - 1)),
      ),
    )
    const stats = report(tape)
    const last = stats.lastHit
    const summary = byId("battle-summary")
    summary.hidden = watch
    summary.textContent = [
      word(tape.result),
      stats.actions && tr("出手 ", "Actions ") + stats.actions,
      tr("受伤 ", "Damage taken ") + stats.damage,
      tr("被打断 ", "Interrupted ") + stats.interrupts,
      tr("反击命中 ", "Counters ") + stats.counters,
      last?.key && tr("末次受击 ", "Last hit ") + word(last.key),
      last?.energy != null && tr("当时体力 ", "Stamina ") + last.energy,
    ]
      .filter(Boolean)
      .join(" · ")
    const mistake = stats.mistake
    if (mistake) {
      const label =
        word(mistake.move) +
        tr("在", " interrupted ") +
        word(mistake.action) +
        tr("起手后 ", " after ") +
        (mistake.end - mistake.start).toFixed(2) +
        tr(" 秒打断了她。回看起手 →", " s. Watch the start →")
      summary.append(button(label, () => seek(mistake.start - 0.4), "text-button"))
    }
    dialog.classList.toggle("watching", watch)
    progress.hidden = false
    progress.value = 0
    canvas.hidden = true
    dialog.showModal()
    const art = await loadArt(progress, signal)
    if (signal.aborted) return
    run = direct(tape)
    draw = stage(canvas, art)
    mix = music()
    mix.prepare(run, tape)
    progress.hidden = true
    canvas.hidden = false
    playing = true
    sync()
  }

  function sync() {
    if (!run) return
    lastFrame = undefined
    sound.textContent = muted ? tr("声音关", "Sound off") : tr("声音开", "Sound on")
    if (playing && !muted && playhead < duration) mix.play(playhead, speed)
    else mix.stop()
    drawReplay()
  }

  function seek(seconds, resume = true) {
    playhead = Math.min(duration, Math.max(0, seconds))
    playing = resume
    sync()
  }

  function drawReplay(now) {
    cancelAnimationFrame(raf)
    if (!dialog.open) return
    if (playing && now !== undefined && lastFrame !== undefined)
      playhead = Math.min(duration, playhead + ((now - lastFrame) * speed) / 1000)
    lastFrame = now
    if (playhead >= duration) {
      playing = false
      mix.stop()
    }
    draw(run, Math.round(playhead * 60), hud, reduced.matches)
    byId("clock").textContent = secs(playhead) + " / " + secs(duration)
    slider.value = playhead
    byId("playback").textContent = playing ? tr("暂停", "Pause") : tr("播放", "Play")
    if (playing) raf = requestAnimationFrame(drawReplay)
  }

  byId("playback").onclick = canvas.onclick = () => {
    if (playhead >= duration) playhead = 0
    playing = !playing
    sync()
  }
  sound.onclick = () => {
    muted = !muted
    sync()
  }
  byId("hud").onclick = () => {
    hud = !hud
    byId("hud").setAttribute("aria-pressed", String(hud))
    if (run) drawReplay()
  }
  byId("full").hidden = !document.fullscreenEnabled
  byId("full").onclick = () => {
    if (document.fullscreenElement) return document.exitFullscreen()
    fullscreen = true
    return document.documentElement.requestFullscreen()
  }
  byId("rewind").onclick = () => seek(0)
  byId("speed").onclick = () => {
    speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length]
    byId("speed").textContent = speed + "×"
    sync()
  }
  slider.oninput = () => seek(Number(slider.value), playing)
  dialog.onkeydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !run) return
    const id = { Space: "playback", KeyH: "hud", KeyM: "hunt-sound", KeyF: "full" }[event.code]
    if (id) {
      event.preventDefault()
      if (!event.repeat) byId(id).click()
    }
    if (["ArrowLeft", "ArrowRight"].includes(event.code)) {
      event.preventDefault()
      const step = (event.code === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 60 : 1)
      seek((Math.round(playhead * 60) + step) / 60, false)
    }
  }
  byId("close-replay").onclick = () => dialog.close()
  dialog.onclose = () => {
    controller.abort()
    cancelAnimationFrame(raf)
    playing = false
    mix?.close()
    mix = undefined
    run = undefined
    draw = undefined
    if (fullscreen && document.fullscreenElement) void document.exitFullscreen()
    fullscreen = false
    readVisibleMail()
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dialog.open) {
      playing = false
      sync()
    }
    readVisibleMail()
  })
  return { openReplay, playTape }
}

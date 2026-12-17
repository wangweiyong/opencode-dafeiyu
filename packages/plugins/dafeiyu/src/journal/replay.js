import { recordedSpecies } from "../game/battle/catalog.js"
import { createDuel } from "../art/moonhunt/duel.js"
import { scoreHunt } from "../art/moonhunt/score.js"
import { createSound } from "../art/moonhunt/sound.js"
import { recordedFrame } from "../game/replay/frames.js"
import { report } from "../game/replay/report.js"
import { byId, button } from "./dom.js"
import { artFor } from "./images.js"
import { tr, word, language, secs, momentName } from "./words.js"

export function createPlayer(state, readVisibleMail) {
  const dialog = byId("replay")
  const canvas = dialog.querySelector("canvas")
  const sound = byId("hunt-sound")
  let replay,
    replayArt,
    score,
    music,
    muted = false,
    duration,
    playhead = 0,
    playing = false,
    speed = 1,
    lastFrame,
    raf
  async function openReplay(id, start) {
    await playTape(await state.ledger.read("replays", id), start)
  }
  async function playTape(tape, start, watch = false) {
    replay = tape
    const stats = report(tape)
    const last = stats.lastHit
    const summary = byId("battle-summary")
    summary.hidden = watch
    summary.textContent = [
      stats.actions && tr("出手 ", "Actions ") + stats.actions,
      tr("受伤 ", "Damage taken ") + stats.damage,
      tr("被打断 ", "Interrupted ") + stats.interrupts,
      tr("反击命中 ", "Counters ") + stats.counters,
      last?.move && tr("末次受击 ", "Last hit ") + word(last.move),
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
      summary.append(button(label, () => seek(cue(mistake.start - 0.4)), "text-button"))
    }
    byId("mode").textContent = watch ? word("spectate") : tape.id ? word("replay") : word("lab")
    score = recordedSpecies(tape).id === "thunderhorn" ? scoreHunt(tape) : undefined
    dialog.classList.toggle("moonhunt", !!score)
    dialog.querySelector(".meters").hidden = !!score
    sound.hidden = !score
    if (score) {
      replayArt = await createDuel(canvas, score, { hunter: "./pet-sprites/hunter.webp" }, language)
      music = createSound(score)
    } else {
      const art = artFor(replay.target, replay.version)
      await art.ready
      replayArt = (time) => {
        const frame = recordedFrame(tape, time)
        art.draw(canvas, frame)
        return frame
      }
    }
    duration = score?.duration ?? tape.duration
    playhead = cue(start)
    playing = true
    speed = 1
    lastFrame = undefined
    byId("speed").textContent = "1×"
    byId("scrub").max = duration
    byId("replay-name").textContent = recordedSpecies(replay).name[language]
    const moments = watch
      ? []
      : replay.events.filter(
          (e) =>
            e.interrupted ||
            e.part ||
            e.phase ||
            e.perfect ||
            e.miss ||
            e.fallen ||
            (e.damage >= 20 && e.hit === "hurt") ||
            e.hit === "counter",
        )
    byId("moments").replaceChildren(
      ...moments.map((e) =>
        button(secs(cue(e.time)) + " " + momentName(e, replay.target), () => seek(cue(e.time - 1))),
      ),
    )
    byId("replay").showModal()
    sync()
  }
  function cue(seconds) {
    return score ? score.cueTime(seconds) : seconds
  }
  function sync() {
    lastFrame = undefined
    sound.textContent = muted ? tr("声音关", "Sound off") : tr("声音开", "Sound on")
    if (playing && !muted && playhead < duration) music?.play(playhead, speed)
    else music?.stop()
    drawReplay()
  }
  function seek(seconds) {
    playhead = Math.max(0, seconds)
    playing = true
    sync()
  }
  function drawReplay(now) {
    cancelAnimationFrame(raf)
    if (!byId("replay").open) return
    if (playing && now !== undefined && lastFrame !== undefined)
      playhead = Math.min(duration, playhead + ((now - lastFrame) * speed) / 1000)
    lastFrame = now
    if (playhead >= duration) {
      playing = false
      music?.stop()
    }
    const frame = replayArt(playhead)
    const time = score ? score.battleTime(playhead) : playhead
    byId("fish-life").textContent = word("dafeiyu") + "  " + frame.fish.hp + "/" + replay.hp
    byId("dragon-life").textContent =
      recordedSpecies(replay).name[language] + "  " + frame.boss.hp + "/" + replay.bossHp
    if (frame.boss.part != null) {
      byId("dragon-life").textContent += " · " + tr("部位 ", "Part ") + frame.boss.part + "%"
      if (replay.target === 0 && !frame.boss.broken) byId("dragon-life").textContent += " ⚡" + frame.boss.charge
      byId("fish-life").textContent += " · " + tr("体力 ", "STA ") + frame.fish.energy
    }
    const tell = ["windup", "active"].includes(frame.boss.stage) ? frame.boss.move : frame.boss.stage
    const event = replay.events.findLast((e) => (e.part || e.interrupted) && e.time <= time && e.time + 1.1 > time)
    byId("replay-cue").textContent =
      time >= replay.duration
        ? word(replay.result)
        : event
          ? momentName(event, replay.target)
          : [word(tell), frame.fish.action ? word(frame.fish.action) : ""].filter(Boolean).join(" · ")
    byId("clock").textContent = secs(playhead) + " / " + secs(duration)
    byId("scrub").value = playhead
    byId("playback").textContent = playing ? tr("暂停", "Pause") : tr("播放", "Play")
    if (playing) raf = requestAnimationFrame(drawReplay)
  }
  byId("playback").onclick = () => {
    if (playhead >= duration) playhead = 0
    playing = !playing
    sync()
  }
  sound.onclick = () => {
    muted = !muted
    sync()
  }
  byId("rewind").onclick = () => seek(0)
  byId("speed").onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1
    byId("speed").textContent = speed + "×"
    sync()
  }
  byId("scrub").oninput = () => {
    playhead = Number(byId("scrub").value)
    sync()
  }
  byId("close-replay").onclick = () => byId("replay").close()
  byId("replay").onclose = () => {
    if (byId("replay").open) return
    cancelAnimationFrame(raf)
    playing = false
    music?.close()
    music = undefined
    score = undefined
    replay = undefined
    replayArt = undefined
    readVisibleMail()
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && byId("replay").open) {
      playing = false
      sync()
    }
    readVisibleMail()
  })
  return { openReplay, playTape }
}

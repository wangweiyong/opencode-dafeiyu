import { weather } from "./weather.js"
import { figures } from "./figures.js"
import { effects, cueState } from "./effects.js"
import { hud, numbers } from "./hud.js"
import { fx } from "./paint.js"
import { ease } from "./monster.js"
import { rushTrail, trail } from "./storm.js"

export function stage(canvas, art) {
  const c = canvas.getContext("2d", { alpha: false })
  const sky = weather(art)
  const draw = figures(art)
  return (run, i, showHUD = true, steady = false) => {
    const shot = run.shots[i]
    const info = cueState(run, i)
    const time = i / 60
    c.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0)
    c.save()
    if (!steady && shot.focus) {
      const lens = shot.focus
      c.translate(lens.x, lens.y)
      c.scale(lens.scale, lens.scale)
      c.translate(-lens.x, -lens.y)
    }
    sky.back(c, shot, time)
    c.save()
    c.translate(800, 450)
    c.scale(shot.zoom, shot.zoom)
    c.translate(-shot.cx, -shot.cy)
    for (const { cue } of info.events) {
      const track = rushTrail(run.shots, i, cue)
      if (track) trail(c, track, i)
    }
    draw(c, shot, time, info)
    if (!shot.b.phase || shot.b.phase === 1) {
      const m = shot.beast
      // A faint static charge marks the horn tips even when there is no tell.
      if (!shot.b.warning && shot.b.clip !== "dead" && shot.b.clip !== "topple" && shot.b.part !== 0) {
        const a = 0.16 + 0.095 * Math.sin(time * 4)
        fx(c, art, 10, m.tx + 35 * m.flip, m.ty - 9 + 6 * Math.sin(time * 5), 157, 146, 0.1 * m.flip, a, m.flip)
        fx(c, art, 10, m.tx + 156 * m.flip, m.ty + 14 * Math.cos(time * 4), 198, 171, 0.5 * m.flip, a * 0.86, m.flip)
      }
    }
    effects(c, art, run, i, info)
    if (showHUD) numbers(c, info)
    c.restore()
    c.restore()
    sky.front(c, shot, time)
    const reveal = info.events.find((e) => e.cue.type === "phase")
    if (reveal && reveal.t < 23) {
      c.fillStyle = "rgba(255,244,183," + (1 - ease(reveal.t / 22)) * 0.53 + ")"
      c.fillRect(0, 0, 1600, 900)
    }
    if (showHUD) hud(c, art, shot, info)
  }
}

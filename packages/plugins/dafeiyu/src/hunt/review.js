import template from "./review.html" with { type: "text" }
import { still } from "./figures.js"
import { clamp } from "./monster.js"
import { shadow, surface } from "./paint.js"
import { repertoire, sample } from "./repertoire.js"
import { mantle, trail } from "./storm.js"
import { warning } from "./effects.js"

function previewRush(c, item, t) {
  if (item.id === "gallop") {
    trail(c, { from: 720 + 470, to: 720, ground: 694, age: 0 }, t)
    return
  }
  if (item.id !== "twin") return
  // Pan with the charge on narrow screens, keeping the sprite scale fixed.
  const reach = clamp(c.canvas.width / 2 - 546, 0, 354)
  const passes = item.hits.map(([start, duration], i) => {
    const dir = i ? 1 : -1
    const from = 720 - dir * 354
    const elapsed = t - start + 1
    const to = from + dir * 708 * clamp(elapsed / duration, 0, 1)
    return { from, to, ground: 694, age: Math.max(0, elapsed - duration) }
  })
  const x = (t < item.hits[1][0] ? passes[0] : passes[1]).to - 720
  c.translate(x * (reach / 354 - 1), 0)
  for (const pass of passes) trail(c, pass, t)
  c.translate(x, 0)
}

function thumbnail(art, item, t, small) {
  const c = surface(small ? 148 : 288, small ? 105 : 162)
  const { model } = sample(item, t)
  const scale = small ? (item.who === "hero" ? 0.19 : 0.131) : 0.2
  c.translate(c.canvas.width / 2, c.canvas.height * 0.88)
  c.scale(scale, scale)
  c.translate(-model.x, -694)
  still(c, art, model, 0)
  return c.canvas
}

export function gallery(art, arena, signal) {
  const dialog = document.createElement("dialog")
  dialog.id = "review"
  dialog.setAttribute("aria-label", "动作图鉴")
  dialog.innerHTML = template
  arena.append(dialog)
  const find = (selector) => dialog.querySelector(selector)
  const each = (selector) => Array.from(dialog.querySelectorAll(selector))
  const pressed = (button) => button.getAttribute("aria-pressed") === "true"
  const set = (button, value) => button.setAttribute("aria-pressed", String(value))
  const c = find(".screen canvas").getContext("2d")
  const slider = find("input")
  const play = find(".play")
  const reference = find(".compare")
  const electric = find(".electric")
  const tell = find(".tell")
  const plain = find(".plainBg")
  const list = find(".entries")
  const loop = find(".loop")
  const only = find(".motionOnly")
  const at = find(".at")
  const label = find(".clip")
  const elapsed = find(".elapsed")
  const track = find(".rail")
  let who = "hero"
  let items, selected, item, strip, changes
  let playing = true,
    rate = 1,
    cursor = 0,
    last = -1,
    time = 0

  const screen = find(".screen")
  const street = surface(960, 540)
  street.drawImage(art.street, 0, 0, 960, 540)
  street.canvas.className = "street"
  street.canvas.setAttribute("aria-hidden", "true")
  screen.prepend(street.canvas)
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (!height || !width) return
    // Preserve the same scale for every clip, including the high jump.
    c.canvas.width = Math.round(clamp((800 * width) / height, 1150, 1800))
    if (item) draw()
  })
  observer.observe(screen)
  signal.addEventListener("abort", () => {
    observer.disconnect()
    dialog.close()
  })
  const captions = { paw: "刨蹄", gallop: "奔冲", brake: "急刹", turn: "折返", land: "收势" }
  function draw() {
    const t = Math.floor(cursor)
    const view = sample(item, t)
    const hero = who === "hero"
    c.clearRect(0, 0, c.canvas.width, 800)
    c.save()
    c.translate((c.canvas.width - 1440) / 2, 0)
    const charged = view.model.name === "storm" && pressed(electric)
    if (charged) previewRush(c, item, t)
    shadow(c, view.model.x, 696, hero ? 250 : 526, hero ? 38 : 56, 0.9)
    still(c, art, view.model)
    if (charged) mantle(c, view.model, t, view.clip, view.age)
    if (!hero && pressed(tell)) {
      const next = item.hits.find(([on]) => on > t)
      if (next) warning(c, view.model, next[3], next[0] - t)
    }
    if (pressed(reference)) {
      c.save()
      c.strokeStyle = "#a3eaffb8"
      c.lineWidth = 2
      c.setLineDash([9, 7])
      c.beginPath()
      c.moveTo(32 - c.getTransform().e, 694)
      c.lineTo(c.canvas.width - 32 - c.getTransform().e, 694)
      c.stroke()
      c.globalAlpha = 0.37
      c.globalCompositeOperation = "screen"
      still(c, art, sample(item, t, true).model)
      c.restore()
    }
    c.restore()
    const phase = view.model.name === "storm" ? "二阶段" : "一阶段"
    const title = item.id === "twin" ? captions[view.clip] : (item.example ?? item.name)
    label.textContent = (hero ? "大肥鱼" : "雷角兽 · " + phase) + "　/　" + title
    at.textContent = "第 " + (t + 1) + " / " + item.duration + " 帧"
    elapsed.textContent = (t / 60).toFixed(2) + " / " + (item.duration / 60).toFixed(2) + " s"
    slider.value = t
    track.style.setProperty("--progress", (100 * t) / (item.duration - 1) + "%")
    for (const [i, button] of strip.entries()) {
      button.classList.toggle("current", t >= item.points[i] && (i === strip.length - 1 || t < item.points[i + 1]))
    }
    last = t
  }
  function tick(now) {
    if (!dialog.open) return
    if (playing) {
      cursor += clamp(now - time, 0, 100) * 0.06 * rate
      if (cursor >= item.duration) {
        if (pressed(loop)) cursor %= item.duration
        else seek(item.duration - 1)
      }
    }
    time = now
    if (last !== Math.floor(cursor)) draw()
    requestAnimationFrame(tick)
  }
  function transport(value) {
    playing = value
    time = performance.now()
    play.title = (playing ? "暂停" : "播放") + "　空格"
    play.setAttribute("aria-label", playing ? "暂停" : "播放")
    play.innerHTML = playing
      ? '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3.5"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z" fill="currentColor"/></svg>'
  }
  function seek(frame) {
    transport(false)
    cursor = clamp(frame, 0, item.duration - 1)
    draw()
  }
  function step(direction, byDrawing) {
    const t = Math.floor(cursor)
    if (!byDrawing) return seek(t + direction)
    const i = changes.findLastIndex((start) => start <= t)
    seek(changes[clamp(i + direction, 0, changes.length - 1)])
  }
  function select(i, keep = false) {
    selected = (i + items.length) % items.length
    item = items[selected]
    electric.hidden = who !== "storm" && item.id !== "roar"
    tell.hidden = who === "hero" || !item.hits.length
    const drawings = Array.from({ length: item.duration }, (_, t) => {
      const { model } = sample(item, t)
      return model.name + "/" + model.index
    })
    changes = drawings.flatMap((key, t) => (key === drawings[t - 1] ? [] : [t]))
    find(".drawings").textContent = "原画 " + new Set(drawings).size + " 张"
    const active = each(".entries button")[selected]
    for (const button of each(".entries button")) set(button, button === active)
    active.scrollIntoView({ block: "nearest", inline: "nearest" })
    find(".headline strong").textContent = item.name
    find(".tag").textContent = item.group
    const info = item.hits.map((hit) => "第 " + (hit[0] + 1) + " 帧").join("、")
    const spec = item.example
      ? "示例动作 · " + item.example
      : info
        ? "攻击起点　" + info
        : item.id === "roar"
          ? "第 29 帧切换形态"
          : "原地预览"
    find(".spec").textContent = spec
    find(".caption").textContent = item.detail
    slider.max = item.duration - 1
    find(".marks").replaceChildren(
      ...item.hits.map(([on]) => {
        const mark = document.createElement("i")
        mark.style.left = (on * 100) / (item.duration - 1) + "%"
        return mark
      }),
    )
    strip = item.points.map((t) => {
      const b = document.createElement("button")
      const hit = item.hits.some((h) => h[0] === t)
      b.classList.toggle("contact", hit)
      const text = document.createElement("span")
      text.textContent = (hit ? "出招　" : "") + "F" + String(t + 1).padStart(3, "0")
      b.append(thumbnail(art, item, t, false), text)
      b.onclick = () => seek(t)
      return b
    })
    find(".sheet").replaceChildren(...strip)
    find(".ordinal").textContent = selected + 1 + " / " + items.length
    cursor = keep ? Math.min(cursor, item.duration - 1) : 0
    transport(keep ? playing : true)
    draw()
  }
  function show(next, focus) {
    const hero = next === "hero"
    who = next
    find(".phases").hidden = hero
    only.hidden = !hero
    for (const tab of each("[data-who]")) set(tab, tab.dataset.who === (hero ? "hero" : "bull"))
    for (const tab of each("[data-phase]")) set(tab, tab.dataset.phase === who)
    items = repertoire(who).filter((action) => !pressed(only) || !action.example)
    list.replaceChildren()
    for (const [i, action] of items.entries()) {
      if (items[i - 1]?.group !== action.group) {
        const h = document.createElement("div")
        h.className = "category"
        h.textContent = action.group
        list.append(h)
      }
      const button = document.createElement("button")
      button.dataset.id = action.id
      const point = action.hits[0]?.[0] ?? action.points[2]
      const meta = document.createElement("small")
      meta.textContent = action.example ? "示例" : (action.duration / 60).toFixed(2) + " s"
      const name = document.createElement("span")
      name.textContent = action.name
      button.append(thumbnail(art, action, point, true), name, meta)
      button.onclick = () => select(i)
      list.append(button)
    }
    const target = items.findIndex((action) => action.id === focus)
    select(Math.max(target, 0), target >= 0 && focus === item?.id)
  }
  find(".return").onclick = () => dialog.close()
  for (const tab of each("[data-who]")) {
    tab.onclick = () => {
      if (pressed(tab)) return
      const next = tab.dataset.who
      show(next)
    }
  }
  for (const tab of each("[data-phase]")) tab.onclick = () => show(tab.dataset.phase, item.id)
  only.onclick = () => {
    set(only, !pressed(only))
    show(who, item.id)
  }
  for (const b of [loop, reference, plain, electric, tell])
    b.onclick = () => {
      set(b, !pressed(b))
      screen.classList.toggle("neutral", pressed(plain))
      draw()
    }
  for (const button of each("[data-rate]")) {
    button.onclick = () => {
      rate = Number(button.dataset.rate)
      for (const b of each("[data-rate]")) set(b, b === button)
    }
  }
  find(".prev").onclick = () => select(selected - 1)
  find(".next").onclick = () => select(selected + 1)
  find(".stepBack").onclick = (event) => step(-1, event.shiftKey)
  find(".stepNext").onclick = (event) => step(1, event.shiftKey)
  slider.oninput = () => seek(Number(slider.value))
  play.onclick = c.canvas.onclick = () => {
    if (!playing && cursor >= item.duration - 1) cursor = 0
    transport(!playing)
  }
  dialog.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      e.preventDefault()
      return step(e.code === "ArrowLeft" ? -1 : 1, e.shiftKey)
    }
    const command = {
      Space: ".play",
      ArrowUp: ".prev",
      ArrowDown: ".next",
    }[e.code]
    if (!command) return
    e.preventDefault()
    if (!e.repeat || e.code !== "Space") find(command).click()
  }
  dialog.addEventListener("toggle", () => {
    if (!dialog.open) return
    if (!item) show(who)
    time = performance.now()
    requestAnimationFrame(tick)
  })
  return dialog
}

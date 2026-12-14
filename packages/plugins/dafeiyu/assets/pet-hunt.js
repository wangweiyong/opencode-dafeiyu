;(() => {
  const params = new URLSearchParams(location.hash.slice(1))
  const language = Number(params.get("lang")?.startsWith("en") ?? false)
  const tr = (zh, en) => (language ? en : zh)
  const words = {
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
    ordinary: ["日常", "Snapshot"],
    highlight: ["精彩", "Highlight"],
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
    airborne: ["原来我会飞！就是落地有点疼。", "I can fly! The landing needs work."],
    close: ["只剩一丝力气，比耶还是够的！", "Just enough strength left for a victory pose!"],
    weave: ["一连躲过五次，你数清了吗？", "Five dodges in a row! Were you counting?"],
    missed: ["连着两次都砸中了空气。谁也没看见吧？", "Two big swings at thin air. Nobody saw, right?"],
    defeat: ["第一次撤退。先记下它的招式，明天再来。", "First retreat. I’ll learn those moves and come back."],
    perfect: ["差一点点就被抓住啦。", "Missed me by a whisker!"],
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
  const photoTitles = {
    part: ["破坏", "Break"],
    summit: ["首胜", "First win"],
    airborne: ["撞飞", "Flight"],
    defeat: ["撤退", "Retreat"],
    perfect: ["瞬闪", "Dodge"],
    weave: ["五连闪", "Five dodges"],
    close: ["险胜", "Close win"],
    missed: ["挥空", "Miss"],
    stars: ["星雨", "Stars"],
    whale: ["夜鲸", "Whale"],
  }
  const hints = {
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
    hammer: [
      "举起鲸偶砸在落点，击中收招中的魔物可令它倒地。",
      "Slam the plush into a recovering monster to topple it.",
    ],
    gills: ["体力恢复加快 35%，更容易接上追击。", "Recover stamina 35% faster to sustain skill chains."],
    shell: ["受到的伤害降低 30%。", "Take 30% less damage."],
  }
  const roadsideNotes = {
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
  const legacyFindings = [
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
  const findings = [
    [
      "山口终于安静了。她把通往苇灯湿地的小路描进了地图。",
      "The pass fell quiet. She pencilled in the trail to Reedlight Marsh.",
    ],
    ["晨雾散开，一根蓝羽指向最后的云栖山脊。", "The morning mist lifted. A blue feather pointed to Cloudrest Ridge."],
    ["山脊那边，海面上亮起一排浮灯。", "Lanterns shine on the sea beyond the ridge."],
    ["潮水退去，露出一条通往北方的冰路。", "The ebb reveals an ice road to the north."],
    ["雪隼沿着极光，领我找到了回家的方向。", "The falcon showed me the way home under the northern lights."],
  ]
  const notes = [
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
  const postcards = {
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
  const $ = (id) => document.getElementById(id)
  const word = (id) => words[id]?.[language] ?? id
  const secs = (t) => Math.floor(Math.max(0, t) / 60) + ":" + String(Math.max(0, Math.floor(t)) % 60).padStart(2, "0")
  function element(tag, cls, text) {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text !== undefined) node.textContent = text
    return node
  }
  function button(text, handler, cls) {
    const node = element("button", cls, text)
    node.type = "button"
    node.onclick = handler
    return node
  }
  for (const el of document.querySelectorAll("[data-i]")) el.textContent = word(el.dataset.i)
  for (const el of document.querySelectorAll("[data-label]")) el.setAttribute("aria-label", word(el.dataset.label))
  for (const currency of ["dew", "coins", "shards"]) $(currency).parentElement.title = word(currency)
  document.documentElement.lang = language ? "en" : "zh-Hans"
  document.title = word("dafeiyu") + " · " + word("journal")
  $("scrub").setAttribute("aria-label", tr("回放进度", "Replay position"))
  let art, artKey, replayArt
  function artFor(target, version) {
    const key = target + "/" + (version >= 4)
    if (artKey !== key) {
      art = new HuntArt(target, version >= 4)
      artKey = key
    }
    return art
  }
  let ledger,
    camp,
    active,
    port,
    page = "home",
    settling = false,
    latest,
    diaryDay = "today",
    sentOutfit
  let cursor = 0,
    retryArrival = 0,
    expeditionTimer,
    replay,
    playhead = 0,
    playing = false,
    speed = 1,
    lastFrame,
    raf,
    preview
  let wasWalking = false
  let queue = Promise.resolve()
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  window.addEventListener("message", (event) => {
    if (event.source === window && event.data === "pet-window-port" && event.ports[0]) {
      port = event.ports[0]
      port.onmessage = (message) => {
        if (message.data === "journal-open") task(openJournal)
      }
      sentOutfit = undefined
      syncOutfit()
    }
  })
  function syncOutfit() {
    if (port && camp && sentOutfit !== camp.outfit) {
      port.postMessage({ type: "hunt-outfit", outfit: camp.outfit })
      sentOutfit = camp.outfit
    }
  }
  function battleTime(hunt, now) {
    return (((now - hunt.battleAt) / 1000) * hunt.duration) / (hunt.battleSpan ?? hunt.duration)
  }
  function notify(message) {
    $("notice").textContent = message
    if (message) $("notice").showPopover()
    else $("notice").hidePopover()
  }
  function task(work) {
    queue = queue.then(work).catch((error) => {
      console.error(error)
      notify(
        tr("手记暂时无法读取或保存。请留出磁盘空间，再重新打开。", "Journal unavailable. Check disk space and reopen."),
      )
    })
    return queue
  }
  async function update(operation) {
    const updated = await operation
    const received = updated.camp.latestLetter !== camp?.latestLetter
    camp = updated.camp
    if (updated.result?.mood) {
      const mood = updated.result.mood
      const form = {
        practice: "slip",
        exhausted: "home-dust",
        proud: "cheer",
        imitate: "vault",
        dizzy: "stagger",
        dream: "retreat",
        brave: "quick",
        sleepy: "home-dust",
        curious: "run",
      }[mood]
      port?.postMessage({ type: "hunt-cue", form, row: 0, duration: 1.65, left: false, thought: word(mood) })
    }
    syncOutfit()
    if (camp.active && active?.id !== camp.active.id) {
      wasWalking = false
      active = updated.result?.frames ? updated.result : await ledger.read("replays", camp.active.id)
      const elapsed = battleTime(active, Date.now())
      const next = active.events.findIndex((e) => e.time >= elapsed)
      cursor = next < 0 ? active.events.length : next
    }
    if (active && !expeditionTimer) expeditionTimer = setInterval(pulse, 160)
    if (!camp.active) {
      active = undefined
      clearInterval(expeditionTimer)
      expeditionTimer = undefined
    }
    const returned = camp.latest && camp.latest !== latest?.id
    if (returned) latest = await ledger.read("hunts", camp.latest)
    render()
    if (page === "log" && returned) await showLog()
    if (page === "guide" && returned) await showGuide()
    if (page === "album" && received) await showLetters()
    if (page === "log" && received && !returned) await showLog()
  }
  function navigate(target) {
    if (target === "home") {
      page = "home"
      $("field-panel").close()
      return
    }
    if (target !== "album") albumHunt = undefined
    if (target !== "camp") {
      cancelAnimationFrame(previewFrame)
      previewId = undefined
    }
    page = target
    for (const p of document.querySelectorAll(".page")) p.hidden = p.id !== target
    $("panel-title").textContent = word(
      { camp: "home", workshop: "worktable", album: "album", log: "log", guide: "guide" }[page],
    )
    if (!$("field-panel").open) $("field-panel").showModal()
    $("close-panel").focus({ preventScroll: true })
    document.querySelector(".panel-body").scrollTop = 0
    if (camp) render()
    if (page === "album" && ledger) task(showLetters)
    if (page === "log" && ledger) task(showLog)
    if (page === "guide" && ledger) task(showGuide)
  }
  for (const b of document.querySelectorAll("[data-page]"))
    b.onclick = () => {
      albumHunt = undefined
      navigate(b.dataset.page)
    }
  $("close-panel").onclick = () => navigate("home")
  $("field-panel").onclose = () => {
    if (!$("field-panel").open) {
      page = "home"
      cancelAnimationFrame(previewFrame)
      previewId = undefined
    }
  }
  $("field-panel").onclick = (event) => {
    if (event.target !== $("field-panel")) return
    const rect = $("field-panel").getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      navigate("home")
  }
  let previewId, previewFrame
  async function monsterPreview(index) {
    if (previewId===index) return
    previewId=index
    cancelAnimationFrame(previewFrame)
    const species=huntSpecies[index]
    const beast=new HuntBeast(species.id)
    const field=new Image()
    field.src="./pet-sprites/field-"+(species.field ?? species.id)+".webp"
    const canvas=$("monster")
    const button=$("study-move")
    button.disabled=true
    await Promise.all([field.decode(),beast.ready])
    if(previewId!==index)return
    button.disabled=false
    const attack=beastSequence(index,beastSignatures[index])
    const idle=beastSequence(index,"idle")
    const duration=attack.reduce((time,part)=>time+part[1],0)
    let started=-Infinity
    function paint(now) {
      if(page!=="camp" || previewId!==index){
        if(previewId===index)previewId=undefined
        return
      }
      const time=(now-started)/1000
      const acting=time<duration
      const w=canvas.clientWidth*2,h=canvas.clientHeight*2
      if(w && h && (canvas.width!==w || canvas.height!==h)){
        canvas.width=w
        canvas.height=h
      }
      drawBeastStudy(canvas,beast,field,index,acting?attack:idle,acting?time:(now/1000)%1.7)
      if(acting||!reduced.matches)previewFrame=requestAnimationFrame(paint)
    }
    button.onclick=()=>{
      cancelAnimationFrame(previewFrame)
      started=performance.now()
      paint(started)
    }
    paint(performance.now())
  }
  function render() {
    $("dew").textContent = camp.dew
    $("coins").textContent = camp.coins
    $("companion-level").textContent =
      tr("随行猎手", "Hunter") + " Lv." + (1 + Math.floor(camp.xp / 120)) + " · " + (camp.xp % 120) + "/120 EXP"
    $("shards").textContent = camp.shards
    document.querySelector(".heading-pet").dataset.outfit = camp.outfit
    $("room-pet").dataset.outfit = camp.outfit
    $("room-pet").hidden = !!active
    $("mail-dot").hidden = !camp.unreadMail
    $("mail-dot").textContent = camp.unreadMail || ""
    document
      .querySelector(".prop.letters")
      .setAttribute("aria-label", camp.unreadMail ? tr("旅途来信，有新照片", "Postcards, new mail") : word("album"))
    $("today").textContent = new Date().toLocaleDateString(language ? "en" : "zh-CN", {
      month: "short",
      day: "numeric",
      weekday: "short",
    })
    status()
    if (page === "workshop") {
      const focus = document.activeElement?.id
      renderBench()
      if (focus) $(focus)?.focus({ preventScroll: true })
      return
    }
    if (page !== "camp") return
    const n = camp.target,
      species = huntSpecies[n]
    $("last-hunt").hidden = !latest
    if (latest)
      $("last-hunt").textContent =
        tr("上次归来 · ", "Last return · ") +
        recordedSpecies(latest).name[language] +
        " / " +
        word(latest.result) +
        " →"
    $("itinerary").value = camp.itinerary
    $("start-trip").disabled = !!active
    $("schedule").disabled = camp.plan.length >= 5
    $("plan").replaceChildren(
      element(
        "small",
        "",
        tr(
          "最多排 5 趟，按加入时的配装依次出发。远足和漫游每场多带 1 枚鳞片，漫游有机会遇到隐藏事件。",
          "Queue up to 5 trips with saved kits. Longer trips earn an extra scale per hunt. Two-hour trips can reveal secret scenes.",
        ),
      ),
      ...camp.plan.map((trip, i) => {
        const row = element("div", "row")
        row.append(
          element(
            "span",
            "",
            i +
              1 +
              " · " +
              huntSpecies[trip.target].name[language] +
              " / " +
              word(trip.itinerary) +
              " / " +
              word(trip.gear.finish),
          ),
          button(tr("取消", "Remove"), () => task(() => update(ledger.cancel(i))), "text-button"),
        )
        return row
      }),
    )
    $("poster").dataset.target = n
    $("chapter").textContent = tr("主线调查 0", "SURVEY 0") + (n + 1) + " / 0" + huntSpecies.length
    $("monster").setAttribute("aria-label", species.name[language])
    $("study-move").textContent = tr("▶ 看招式", "▶ Preview move")
    monsterPreview(n).catch(() => notify(tr("魔物预览载入失败", "Could not load monster preview")))
    $("species").textContent = species.name[language]
    $("place").textContent = species.place[language]
    $("clue").textContent = species.clue[language]
    $("kit-list").replaceChildren(
      ...Object.keys(huntSlots)
        .filter((slot) => camp.gear[slot] !== "none")
        .map((slot) => {
          const value = camp.gear[slot]
          const row = element("div", "kit-row")
          row.append(element("span", "", word(slot)), element("strong", "", word(value)))
          return row
        }),
    )
    if (camp.relic !== "none")
      $("kit-list").append(element("small", "", relicName(camp.relic, camp.relics[camp.relic])))
    $("cleared").textContent = camp.cleared.length + " / " + huntSpecies.length + " " + tr("已讨伐", "subdued")
    $("routes").replaceChildren(
      ...huntSpecies.map((s, i) => {
        const locked = i > 0 && !camp.cleared.includes(i - 1)
        const item = button("", () => task(() => update(ledger.target(i))), "route")
        item.disabled = locked
        item.setAttribute("aria-pressed", String(i === n))
        const desc = element("span")
        desc.append(
          element("strong", "", s.name[language]),
          element("small", "", locked ? tr("讨伐前一只后解锁", "Clear previous hunt") : s.place[language]),
        )
        item.append(element("span", "ordinal", "0" + (i + 1)), desc)
        return item
      }),
    )
  }
  function status() {
    if (!camp) return
    const now = Date.now()
    $("trail-status").hidden = !active
    $("travel").hidden = !active
    if (!active) {
      $("progress").textContent = camp.latest
        ? tr("她正在家歇脚，歇够了会再出门。", "She is resting at home until her next outing.")
        : tr("她还在屋里收拾，过一会儿就会自己出门。", "She is getting ready and will head out on her own.")
      return
    }
    const stage =
      now < active.battleAt
        ? tr("沿足迹前进", "Following tracks")
        : now < active.battleAt + (active.battleSpan ?? active.duration) * 1000
          ? tr("正在与魔物交锋", "Engaged with the monster")
          : tr("沿小路回家", "On the way home")
    const message =
      (active.legs > 1 ? active.leg + "/" + active.legs + " · " : "") +
      stage +
      " · " +
      secs(Math.ceil((active.returns - now) / 1000))
    const trail = recordedSpecies(active).place[language] + " · " + message
    if ($("trail-status").textContent !== trail) $("trail-status").textContent = trail
    if ($("progress").textContent !== trail) $("progress").textContent = trail
    $("travel").max = active.returns - active.started
    $("travel").value = now - active.started
  }
  function previewMove(value) {
    const form = value === "sword" ? "parry" : value === "pierce" ? "thrust" : value
    const skill = huntSkills[form]
    if (!skill) return
    preview?.cancel()
    $("preview-label").textContent = word(form)
    preview = animateHuntPose($("skill-preview"), form, skill.row, skill.duration, reduced.matches, "forwards")
  }
  function relicName(id, rank) {
    return word(id) + " Lv." + rank
  }
  function renderCollection() {
    $("presets").replaceChildren(
      ...[0, 1, 2].map((i) => {
        const kit = camp.presets[i]
        const row = element("div", "train-row")
        const info = element("div")
        info.append(element("strong", "", tr("方案 ", "Set ") + (i + 1)))
        if (kit)
          info.append(
            element(
              "small",
              "",
              [kit.gear.finish, kit.gear.style, kit.relic]
                .filter((v) => v !== "none")
                .map(word)
                .join(" · "),
            ),
          )
        const save = button(kit ? tr("覆盖", "Replace") : tr("保存", "Save"), () => task(() => update(ledger.save(i))))
        const use = button(tr("套用", "Load"), () =>
          task(async () => {
            await update(ledger.apply(i))
            previewMove(camp.gear.finish)
          }),
        )
        use.disabled = !kit
        const actions = element("div", "choices")
        actions.append(save, use)
        row.append(info, actions)
        return row
      }),
    )
    const clear = button(tr("卸下潮印", "Unequip"), () => task(() => update(ledger.equip("none"))), "text-button")
    clear.disabled = camp.relic === "none"
    $("relics").replaceChildren(
      ...huntSpecies.flatMap((s, i) => {
        if (i && !camp.cleared.includes(i - 1)) return []
        const recipe = relicRecipe(camp, s.id)
        const item = element("div", "gear-group")
        item.append(element("strong", "", relicName(s.id, recipe.level)), element("p", "hint", hints[s.id][language]))
        const actions = element("div", "choices")
        const wear = button(camp.relic === s.id ? tr("已佩戴", "Equipped") : tr("佩戴", "Equip"), () =>
          task(() => update(ledger.equip(s.id))),
        )
        wear.disabled = !recipe.level || camp.relic === s.id
        actions.append(wear)
        if (recipe.level < 3) {
          const craft = button(
            (recipe.level ? tr("强化", "Upgrade") : tr("制作", "Forge")) +
              " · " +
              s.part[language] +
              " ×" +
              recipe.parts +
              " + " +
              word("shards") +
              " ×" +
              recipe.scales,
            () => task(() => update(ledger.forge(s.id))),
          )
          craft.disabled = !recipe.ready
          actions.append(craft)
        }
        item.append(actions)
        return [item]
      }),
      clear,
    )
  }

  async function showGuide() {
    const entries = await ledger.hunts()
    if (page !== "guide") return
    $("guide-summary").textContent =
      tr("已讨伐 ", "Cleared ") +
      camp.cleared.length +
      " / " +
      huntSpecies.length +
      " · " +
      tr("收藏 ", "Collected ") +
      camp.collected.filter((key) => key.includes("/")).length +
      " / " +
      huntSpecies.length * 9
    $("bestiary").replaceChildren(
      ...huntSpecies.map((s, i) => {
        const card = element("article", "entry")
        if (i > 0 && !camp.cleared.includes(i - 1)) {
          card.append(
            element("h2", "", "0" + (i + 1) + " · ???"),
            element("p", "hint", tr("讨伐前一只后解锁", "Clear the previous hunt")),
          )
          return card
        }
        const hunts = entries.filter((e) => e.version >= 4 && e.target === i)
        const photo = element("img")
        photo.alt = s.place[language]
        photo.src = "./pet-sprites/field-" + (s.field ?? s.id) + ".webp"
        photo.className = "guide-field " + s.id
        card.append(
          photo,
          element("small", "", s.place[language]),
          element("h2", "", s.name[language]),
          element("p", "hint", s.clue[language]),
          element("p", "loot", s.part[language] + " → " + word(s.unlock) + " / " + word(s.id)),
          element(
            "p",
            "hint",
            tr("狩猎 ", "Hunts ") +
              hunts.length +
              " · " +
              word("won") +
              " " +
              hunts.filter((e) => e.result === "won").length +
              " · " +
              word("broken") +
              " " +
              hunts.filter((e) => e.part).length,
          ),
        )
        const collection = element("div", "badges")
        for (const key of [
          "part",
          "summit",
          "airborne",
          "defeat",
          "perfect",
          "weave",
          "close",
          "missed",
          i % 2 ? "stars" : "whale",
        ]) {
          const found = camp.collected.includes(s.id + "/" + key)
          const label = photoTitles[key][language]
          const badge = element("span", found ? "found" : "", (found ? "✓ " : "○ ") + label)
          collection.append(badge)
        }
        card.append(collection)
        if (hunts.length)
          card.append(button(word("replay"), () => task(() => openReplay(hunts[0].id, 0)), "text-button"))
        card.append(
          button(tr("设为目标", "Set target"), () =>
            task(async () => {
              await update(ledger.target(i))
              navigate("camp")
            }),
          ),
        )
        return card
      }),
    )
  }

  function renderBench() {
    renderCollection()
    $("bench-resources").textContent = ["dew", "coins", "shards"].map((id) => word(id) + " " + camp[id]).join("　·　")
    $("income").textContent = tr(
      "相伴每分钟获得潮露、金币、经验各 1；每升一级加赠 5 滴潮露。",
      "Each minute earns 1 dew, coin and XP. Each level adds 5 dew.",
    )
    $("gear").replaceChildren(
      ...Object.entries(huntSlots).map(([slot, values]) => {
        const group = element("div", "gear-group")
        const row = element("label", "row", word(slot))
        const selected = camp.gear[slot]
        const choices = element("select")
        choices.id = "slot-" + slot
        for (const v of values) {
          const source = huntSpecies.find((s) => s.unlock === v)
          const locked =
            source && !camp.skills.includes(v)
              ? source.part[language]
              : v === "hammer" && !camp.crafted
                ? word("forge")
                : ""
          const option = new Option(word(v) + (locked ? " · " + locked : ""), v)
          option.disabled = !canEquip(camp, slot, v)
          choices.add(option)
        }
        choices.value = selected
        choices.onchange = () => {
          const v = choices.value
          task(async () => {
            await update(ledger.configure(slot, v))
            previewMove(v)
            $(choices.id).focus({ preventScroll: true })
          })
        }
        row.append(choices)
        group.append(row, element("p", "hint", hints[selected][language]))
        return group
      }),
    )
    $("training").replaceChildren(
      ...["vitality", "technique"].map((stat) => {
        const row = element("div", "train-row"),
          info = element("div")
        info.append(
          element("strong", "", word(stat) + "  Lv." + camp[stat]),
          element(
            "small",
            "",
            stat === "vitality"
              ? tr("生命 / 体力上限", "HP / stamina") +
                  " " +
                  (85 + Math.round(trainingBonus(camp[stat]) * 12)) +
                  " / " +
                  (85 + Math.round(trainingBonus(camp[stat]) * 6))
              : tr("伤害", "Damage") + " +" + (trainingBonus(camp[stat]) * 9).toFixed(1) + "%",
          ),
        )
        const cost = trainingCost(camp[stat])
        const currency = stat === "vitality" ? "dew" : "coins"
        const train = button(tr("训练", "Train") + " · " + cost + " " + word(currency), () =>
          task(() => update(ledger.train(stat))),
        )
        train.disabled = camp[currency] < cost
        row.append(info, train)
        return row
      }),
    )
    $("craft").textContent = word("hammer") + " · " + (camp.crafted ? tr("已制作", "Crafted") : "2 " + word("shards"))
    $("craft").disabled = camp.crafted || camp.shards < 2
    $("materials").textContent = huntSpecies
      .filter((s) => camp.materials[s.id])
      .map((s) => s.part[language] + " ×" + camp.materials[s.id])
      .join(" · ")
    $("wardrobe").replaceChildren(
      ...camp.clothes.map((v) => {
        const item = button(word(v), () => task(() => update(ledger.dress(v))))
        item.setAttribute("aria-pressed", String(v === camp.outfit))
        return item
      }),
    )
    if (!$("preview-label").textContent) previewMove(camp.gear.finish)
  }
  $("start-trip").onclick = () => task(() => update(ledger.start()))
  $("schedule").onclick = () => task(() => update(ledger.schedule()))
  $("craft").onclick = () =>
    task(async () => {
      await update(ledger.craft())
      previewMove("hammer")
    })
  for (const id of Object.keys(huntLengths)) $("itinerary").add(new Option(word(id), id))
  $("itinerary").onchange = (event) => {
    const itinerary = event.target.value
    task(() => update(ledger.itinerary(itinerary)))
  }
  $("last-hunt").onclick = () => {
    diaryDay = "all"
    navigate("log")
  }
  async function pulse() {
    if (!active) return
    const now = Date.now(),
      t = battleTime(active, now)
    let usedSkill = false
    while (cursor < active.events.length && active.events[cursor].time <= t) {
      const e = active.events[cursor++],
        skill = huntSkills[e.hit === "hurt" && e.stagger !== false ? "stagger" : e.action]
      if (skill && t - e.time < 0.3) {
        usedSkill = true
        port?.postMessage({
          type: "hunt-cue",
          row: skill.row ?? 0,
          form: e.hit === "hurt" ? "stagger" : e.action,
          duration: skill.duration,
          left: e.action === "retreat" ? !e.left : !!e.left,
        })
      }
    }
    if (port && t >= 0 && t < active.duration) {
      const fish = recordedFrame(active, t).fish
      if (!usedSkill && fish.walking && !wasWalking && !fish.action)
        port.postMessage({ type: "hunt-cue", row: 0, form: "run", duration: 0.72, left: Math.cos(fish.angle) < 0 })
      wasWalking = fish.walking && !fish.action
    }
    status()
    if (now < active.returns || now < retryArrival || settling) return
    settling = true
    retryArrival = now + 15000
    const trip = active
    task(async () => {
      try {
        await update(ledger.arrive(trip))
        retryArrival = 0
        if (!active)
          port?.postMessage({
            type: "hunt-cue",
            row: 0,
            duration: 1.7,
            left: false,
            form: trip.result === "won" ? "home-win" : "home-dust",
          })
      } finally {
        settling = false
      }
    })
  }
  function momentName(e, target) {
    if (e.phase) return word(e.phase)
    if (e.dodge) return (e.perfect ? tr("完美闪避", "Perfect dodge") : tr("闪避", "Dodge")) + " ×" + e.dodge
    if (e.miss) return word(e.miss) + tr("打空", " missed")
    if (e.guard) return word(e.guard)
    if (e.part) return tr("破坏 · ", "Broke · ") + huntSpecies[target].part[language]
    if (e.interrupted) return word(e.move) + tr("打断", " interrupted ") + word(e.interrupted)
    if (e.hit === "hurt") return word(e.move) + tr("命中", " connected")
    return word(e.hit)
  }
  let albumHunt
  const previews = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      previews.unobserve(entry.target)
      entry.target.drawPrint().catch(() => notify(tr("照片暂时无法显影", "Could not develop this print")))
    }
  })
  async function battlePrint(letter, canvas) {
    if (letter.scene === "whale" || letter.scene === "stars") return drawNightCard(canvas, letter.scene, letter.date)
    const hunt = await ledger.read("replays", letter.hunt)
    const painter = artFor(letter.target, letter.version)
    await painter.ready
    const frame = hunt.frames.find((f) => f.time >= letter.at)
    painter.draw(canvas, recordedFrame(hunt, frame?.time ?? letter.at))
  }
  function canReadMail() {
    return (
      page === "album" &&
      !albumHunt &&
      document.hasFocus() &&
      !document.hidden &&
      !$("print").open &&
      !$("replay").open
    )
  }
  async function showLetters() {
    if (page !== "album") return
    const inbox = await ledger.inbox(canReadMail())
    const letters = (await inbox.result)
      .filter((p) => !albumHunt || p.hunt === albumHunt)
      .sort((a, b) => b.date - a.date)
    await update(inbox)
    if (page !== "album") return
    $("mail-count").textContent = letters.length
      ? tr("共 " + letters.length + " 张照片", letters.length + " postcards")
      : ""
    if (albumHunt)
      $("mail-count").prepend(
        button(
          tr("全部照片", "All photos"),
          () => {
            albumHunt = undefined
            task(showLetters)
          },
          "text-button",
        ),
      )
    previews.disconnect()
    $("letters").replaceChildren(
      ...letters.map((letter) => {
        const species = recordedSpecies(letter)
        const file = letter.file
        const scene = letter.scene ?? file.slice(species.id.length + 1)
        const note = !file
          ? word(scene)
          : species.post
            ? postcards[file.split("-")[0]].find((item) => item.file === file).note[language]
            : (roadsideNotes[scene]?.[language] ??
              notes[letter.target]?.[["encounter", "part", "summit"].indexOf(scene)]?.[language] ??
              postcards[species.id]?.find((p) => p.file === file)?.note[language] ??
              "")
        const picture = file ? new Image() : element("canvas")
        if (file) {
          picture.loading = "lazy"
          picture.alt = note
          picture.src = "./pet-postcards/" + file + ".webp"
        } else {
          picture.width = 450
          picture.height = 230
          picture.setAttribute("aria-label", note)
          picture.drawPrint = () => battlePrint(letter, picture)
          previews.observe(picture)
        }
        const rank = letter.rank ? word(letter.rank) + " · " : ""
        const print = button(
          "",
          () => {
            $("print-image").hidden = !file
            $("print-frame").hidden = !!file
            if (file) {
              $("print-image").src = picture.src
              $("print-image").alt = note
            } else task(() => battlePrint(letter, $("print-frame")))
            $("print-place").textContent = rank + species.place[language]
            $("print-note").textContent = note
            $("print-date").textContent =
              new Date(letter.taken ?? letter.date).toLocaleString(language ? "en" : "zh-CN") +
              "　·　" +
              word("dafeiyu")
            $("print-gear").textContent = letter.gear
              ? [letter.outfit, ...Object.values(letter.gear)]
                  .filter((v) => v && v !== "none")
                  .map(word)
                  .join(" / ")
              : ""
            if (letter.level) $("print-gear").textContent += " / " + relicName(letter.relic, letter.level)
            $("print-play").hidden = !letter.hunt || letter.at == null
            if (letter.at != null && letter.hunt) {
              $("print-play").textContent = tr("回到这一刻", "Replay moment") + " · " + secs(letter.at)
              $("print-play").onclick = () => task(() => openReplay(letter.hunt, Math.max(0, letter.at - 1.5)))
            }
            $("print").showModal()
          },
          "letter-print",
        )
        print.append(
          picture,
          element(
            "small",
            "",
            rank +
              species.place[language] +
              "　·　" +
              new Date(letter.date).toLocaleDateString(language ? "en" : "zh-CN"),
          ),
          element("span", "photo-note", note),
        )
        return print
      }),
    )
    if (!letters.length)
      $("letters").append(
        element(
          "p",
          "empty",
          tr(
            "信匣还是空的。等她在路上遇到有趣的事，就会寄照片回来。",
            "The letter box is empty. She’ll send a picture when something catches her eye.",
          ),
        ),
      )
  }
  $("close-print").onclick = () => $("print").close()
  // The desktop window stays loaded while hidden. Only an explicit open should bring up the album.
  async function openJournal() {
    await update(ledger.tick())
    await pulse()
    // pulse queues the return of any overdue expedition, including its photos.
    task(showNewMail)
  }
  function showNewMail() {
    if (!camp.unreadMail || $("print").open || $("replay").open) return
    albumHunt = undefined
    navigate("album")
  }
  function readVisibleMail() {
    if (camp?.unreadMail && canReadMail()) task(showLetters)
  }
  $("print").onclose = readVisibleMail
  window.addEventListener("focus", readVisibleMail)

  async function showLog() {
    const all = await ledger.hunts()
    const photos = await ledger.photos()
    if (page !== "log") return
    const today = new Date(),
      yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    const date = diaryDay === "today" ? today : yesterday
    const entries = all.filter((e) => diaryDay === "all" || new Date(e.date).toDateString() === date.toDateString())
    $("days").replaceChildren(
      ...[
        ["today", tr("今天", "Today")],
        ["yesterday", tr("昨天", "Yesterday")],
        ["all", tr("全部狩猎", "All hunts")],
      ].map(([id, label]) => {
        const b = button(label, () => {
          diaryDay = id
          task(showLog)
        })
        b.setAttribute("aria-pressed", String(diaryDay === id))
        return b
      }),
    )
    const victories = new Set(entries.filter((e) => e.result === "won").map((e) => recordedSpecies(e).id)).size
    const moves = entries.reduce((n, e) => n + (e.unlocked?.length ?? 0), 0)
    $("day-summary").textContent = tr(
      "讨伐 " + victories + " 种魔物　·　习得 " + moves + " 个模组",
      victories + " species subdued　·　" + moves + " new modules",
    )
    const photoCount = photos.filter(
      (p) => diaryDay === "all" || new Date(p.date).toDateString() === date.toDateString(),
    ).length
    const parts = entries.filter((e) => e.part).length
    const wins = entries.filter((e) => e.result === "won").length
    const scales = entries.reduce((n, e) => n + e.reward, 0)
    const fishing = entries.filter((e) => e.anecdote === "fishing").length * 30
    $("day-summary").textContent +=
      " · " +
      tr(
        "胜利 " + wins + " 场 · 部位破坏 " + parts + " 次 · 照片 " + photoCount + " 张 · 鳞片 " + scales + " 枚",
        wins + " wins · " + parts + " breaks · " + photoCount + " photos · " + scales + " scales",
      ) +
      (fishing ? tr(" · 摸鱼 " + fishing + " 分钟", " · Fishing " + fishing + " min") : "")
    $("hunt-count").textContent = entries.length + tr(" 场狩猎", " hunts")
    $("entries").replaceChildren(...entries.map(huntEntry))
    if (!entries.length)
      $("entries").append(
        element(
          "p",
          "empty",
          tr(
            "这一天还没有狩猎记录。大肥鱼归来后，就能在这里回看交手的经过。",
            "No hunts recorded for this day. Her battle log will be here when she returns.",
          ),
        ),
      )
  }
  function huntEntry(entry) {
    const species = recordedSpecies(entry)
    const card = element("article", "entry")
    card.append(
      element("small", "", new Date(entry.date).toLocaleString(language ? "en" : "zh-CN")),
      element("h2", "", species.name[language] + " · " + word(entry.result)),
      element(
        "p",
        "entry-info",
        Object.values(entry.gear)
          .filter((id) => id !== "none")
          .map(word)
          .join(" / ") +
          " · +" +
          entry.reward +
          " " +
          word("shards"),
      ),
      button(
        tr("观看完整回放", "Watch full replay") + " · " + secs(entry.duration),
        () => task(() => openReplay(entry.id, 0)),
        "text-button",
      ),
    )
    if (entry.legs > 1) card.append(element("small", "", word(entry.itinerary) + " · " + entry.leg + "/" + entry.legs))
    if (entry.rank) card.append(element("p", "hint", relicName(entry.relic, entry.rank)))
    if (entry.prints)
      card.append(
        button(
          tr("查看本场照片", "Photos from this hunt") + " · " + entry.prints,
          () => {
            albumHunt = entry.id
            navigate("album")
          },
          "text-button",
        ),
      )
    if (entry.trait) card.append(element("p", "aside-note", word(entry.trait) + " · " + word(entry.mood)))
    if (entry.anecdote) card.append(element("p", "aside-note", word(entry.anecdote)))
    if (entry.part)
      card.append(
        element(
          "p",
          "loot",
          species.part[language] +
            " ×1" +
            (entry.unlocked?.length ? " · " + tr("习得", "Learned ") + entry.unlocked.map(word).join(" / ") : ""),
        ),
      )
    if (entry.discovery)
      card.append(
        element(
          "p",
          "discovery",
          (entry.version >= 4 ? findings : legacyFindings)[entry.target][language] +
            (entry.version >= 4 && species.outfit ? " · " + word(species.outfit) : ""),
        ),
      )
    if (entry.moments?.length) {
      const timeline = element("details", "hunt-events")
      timeline.append(element("summary", "", tr("交战经过", "Battle events") + " · " + entry.moments.length))
      for (const e of entry.moments)
        timeline.append(
          button(
            secs(e.time) + "　" + momentName(e, entry.target),
            () => task(() => openReplay(entry.id, Math.max(0, e.time - 1))),
            "text-button",
          ),
        )
      card.append(timeline)
    }
    return card
  }
  async function openReplay(id, start) {
    replay = await ledger.read("replays", id)
    replayArt = artFor(replay.target, replay.version)
    await replayArt.ready
    playhead = start
    playing = true
    speed = 1
    lastFrame = undefined
    $("speed").textContent = "1×"
    $("scrub").max = replay.duration
    $("replay-name").textContent = recordedSpecies(replay).name[language]
    const moments = replay.events.filter(
      (e) => e.interrupted || e.part || e.phase || e.perfect || e.miss || e.hit === "counter",
    )
    $("moments").replaceChildren(
      ...moments.map((e) =>
        button(secs(e.time) + " " + momentName(e, replay.target), () => {
          playhead = Math.max(0, e.time - 1)
          lastFrame = undefined
          playing = true
          drawReplay()
        }),
      ),
    )
    $("replay").showModal()
    drawReplay()
  }
  function drawReplay(now) {
    cancelAnimationFrame(raf)
    if (!$("replay").open) return
    if (playing && now !== undefined && lastFrame !== undefined)
      playhead = Math.min(replay.duration, playhead + ((now - lastFrame) * speed) / 1000)
    lastFrame = now
    if (playhead >= replay.duration) playing = false
    const frame = recordedFrame(replay, playhead)
    replayArt.draw($("replay").querySelector("canvas"), frame)
    $("fish-life").textContent = word("dafeiyu") + "  " + frame.fish.hp + "/" + replay.hp
    $("dragon-life").textContent = recordedSpecies(replay).name[language] + "  " + frame.boss.hp + "/" + replay.bossHp
    if (frame.boss.part != null) {
      $("dragon-life").textContent += " · " + tr("部位 ", "Part ") + frame.boss.part + "%"
      if (replay.target === 0 && !frame.boss.broken) $("dragon-life").textContent += " ⚡" + frame.boss.charge
      $("fish-life").textContent += " · " + tr("体力 ", "STA ") + frame.fish.energy
    }
    const tell = ["windup", "active"].includes(frame.boss.stage) ? frame.boss.move : frame.boss.stage
    const event = replay.events.findLast(
      (e) => (e.part || e.interrupted) && e.time <= playhead && e.time + 1.1 > playhead,
    )
    $("replay-cue").textContent =
      playhead >= replay.duration
        ? word(replay.result)
        : event
          ? momentName(event, replay.target)
          : [word(tell), frame.fish.action ? word(frame.fish.action) : ""].filter(Boolean).join(" · ")
    $("clock").textContent = secs(playhead) + " / " + secs(replay.duration)
    $("scrub").value = playhead
    $("playback").textContent = playing ? tr("暂停", "Pause") : tr("播放", "Play")
    if (playing) raf = requestAnimationFrame(drawReplay)
  }
  $("playback").onclick = () => {
    if (playhead >= replay.duration) playhead = 0
    playing = !playing
    drawReplay()
  }
  $("rewind").onclick = () => {
    playhead = 0
    playing = true
    drawReplay()
  }
  $("speed").onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1
    $("speed").textContent = speed + "×"
  }
  $("scrub").oninput = () => {
    playhead = Number($("scrub").value)
    drawReplay()
  }
  $("close-replay").onclick = () => $("replay").close()
  $("replay").onclose = () => {
    if ($("replay").open) return
    cancelAnimationFrame(raf)
    playing = false
    replay = undefined
    replayArt = undefined
    readVisibleMail()
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && $("replay").open) {
      playing = false
      drawReplay()
    }
    readVisibleMail()
  })
  task(async () => {
    ledger = await openHuntLedger()
    await update(ledger.tick())
    if (!camp.latest) latest = (await ledger.hunts())[0]
    render()
    if (page === "album") await showLetters()
    if (page === "log") await showLog()
    if (page === "guide") await showGuide()
    await pulse()
    if (!params.has("desktop")) task(showNewMail)
    setInterval(() => task(() => update(ledger.tick())), 15000)
  })
})()

class HuntArt {
  constructor(target, modern) {
    const image = path => {
      const resource=new Image()
      resource.src="./pet-sprites/"+path+".webp"
      return resource
    }
    this.swords=Object.fromEntries(Object.keys(huntSwordForms).map(name=>[name,image("sword-"+name)]))
    this.motion=image("battle-motion")
    const loads=[this.motion,...Object.values(this.swords)].map(i=>i.decode())
    if (modern) {
      const id=huntSpecies[target].id
      this.beast=new HuntBeast(id)
      this.field=image("field-"+(huntSpecies[target].field ?? id))
      loads.push(this.beast.ready,this.field.decode())
    } else {
      this.legacy=image("hunt-monsters")
      this.terrain=document.createElement("canvas")
      this.terrain.width=huntField.width
      this.terrain.height=huntField.height
      this.drawBasin(this.terrain.getContext("2d"))
      loads.push(this.legacy.decode())
    }
    this.ready=Promise.all(loads)
  }
  polygon(c, color, points, stroke) {
    c.beginPath()
    c.moveTo(...points[0])
    for (const p of points.slice(1)) c.lineTo(...p)
    c.closePath()
    c.fillStyle = color
    c.fill()
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke() }
  }

  drawBasin(c) {
    for (const [x, y, rx, ry] of [[130, -57, 137, 105], [870, 410, 181, 89], [545, 440, 75, 32], [781, 15, 80, 36], [31, 321, 63, 51]]) {
      for (let i = 0; i < 9; i++) {
        c.beginPath()
        for (let j = 0; j <= 120; j++) {
          const a = j * Math.PI / 60
          const k = 1 + 0.13 * Math.sin(3 * a + x) + 0.08 * Math.cos(7 * a + y)
          const px = x + (rx + i * 13) * Math.cos(a) * k
          const py = y + (ry + i * 8) * Math.sin(a) * k
          if (!j) c.moveTo(px, py)
          else c.lineTo(px, py)
        }
        c.strokeStyle = i % 3 ? "#889a751d" : "#899a7633"
        c.stroke()
      }
    }
    let seed = 671
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 225; i++) {
      const x = random() * 900, y = random() * 460
      c.fillStyle = i % 7 ? "#9bb7a22b" : "#db9a5a7a"
      c.fillRect(x, y, random() * 3 + 0.6, 1)
    }
    for (const [ox, oy, spread, count] of [[5, 230, 60, 23], [843, 435, 105, 43], [666, -10, 124, 48], [330, 476, 100, 22]]) {
      for (let i = 0; i < count; i++) {
        const x = ox + (random() - 0.5) * spread * 2, y = oy + (random() - 0.5) * spread * 0.6
        const r = random() * 20 + 3
        this.polygon(c, "#172a26", [[x-r,y+4],[x-r*.5,y-r*.66],[x+r*.25,y-r],[x+r,y-2],[x+r*.65,y+r*.32]])
        this.polygon(c, i % 8 ? "#46544a" : "#976448", [[x-r,y+4],[x-r*.5,y-r*.66],[x+r*.25,y-r],[x,y-2]])
        this.polygon(c, i % 8 ? "#34483f" : "#c38250", [[x,y-2],[x+r*.25,y-r],[x+r,y-2],[x+r*.65,y+r*.32]])
      }
    }
    // Small ticks anchor the scale and stay clear of the combat silhouettes.
    c.strokeStyle = "#b8c5aa60"
    for (const [x, y] of [[22,22],[878,22],[22,438],[878,438]]) {
      c.beginPath(); c.moveTo(x-5,y); c.lineTo(x+5,y); c.moveTo(x,y-5); c.lineTo(x,y+5); c.stroke()
    }
  }

  footprint(c, b) {
    if (!["windup","active","echo","backswing"].includes(b.stage)) return
    const active = (b.stage === "backswing" && b.age > .28) || b.stage === "active" || (b.stage === "echo" && b.age >= .65)
    const t = Math.min(1,b.age/b.duration)
    c.save()
    const center = b.move === "dive" ? b.target : b
    c.translate(center.x,center.y); c.rotate(b.angle)
    c.strokeStyle = active ? "#ffe1a4" : "#fac286"
    c.fillStyle = active ? "#f5a04e99" : "#dc8b5333"
    c.lineWidth = active ? 3 : 2
    if (!active) c.setLineDash([7,5])
    c.beginPath()
    if (b.move==="surge") c.arc(0,0,huntMoves.surge.reach,0,Math.PI*2)
    else if (b.stage === "backswing") c.arc(0,0,168,0,Math.PI*2)
    else if (b.stage === "echo") {
      c.arc(0,0,171,0,Math.PI*2)
      c.moveTo(119,0); c.arc(0,0,119,0,Math.PI*2,true)
    } else if (b.move === "dive") c.arc(0,0,huntMoves.dive.reach,0,Math.PI*2)
    else if (b.move === "breath" || b.move === "ram") {
      const m = huntMoves[b.move]
      c.rect(0,-m.width,m.reach,2*m.width)
    } else {
      c.moveTo(0,0); c.arc(0,0,huntMoves.sweep.reach,-Math.PI*.8,Math.PI*.8); c.closePath()
    }
    c.fill(); c.stroke()
    c.setLineDash([])
    if (b.move === "breath" || b.move === "ram") {
      const length = huntMoves[b.move].reach * (active ? 1 : t)
      this.polygon(c, active ? "#ffe29d" : "#e5a56caa", [[0,-3],[length*.6,-5],[length,0],[length*.62,6],[0,3]])
    } else {
      c.beginPath()
      const r = b.stage === "echo" ? 119+26*Math.min(1,b.age/.65) : huntMoves[b.move].reach * (active ? 1 : t)
      c.arc(0,0,r,b.move === "sweep" ? -Math.PI*.8 : 0,b.move === "sweep" ? Math.PI*.8 : Math.PI*2)
      c.strokeStyle="#fec58499"; c.stroke()
    }
    c.restore()
  }


  drawHunter(c,fish,time) {
    const clip=huntPose[fish.action] || fish.action || (fish.walking ? "run" : "ready")
    const sword=huntSwordForms[clip]
    const texture=sword ? this.swords[clip] : this.motion
    const frame=sword ? Math.min(sword.frames-1,Math.floor(fish.age*30+.001))
      : clip==="run" ? Math.floor(fish.stride/53*16)%16
      : clip==="ready" ? Math.floor(time/1.5*16)%16
      : Math.min(15,Math.floor(fish.age/(huntSkills[clip]?.duration ?? .72)*16))
    const columns=sword ? 8 : 16
    const row=sword ? Math.floor(frame/columns) : Math.max(0,huntTravelClips.indexOf(clip))
    const size=140, flip=clip==="retreat" ? Math.cos(fish.angle)>0 : Math.cos(fish.angle)<0
    c.save()
    c.translate(fish.x,fish.y)
    if (flip) c.scale(-1,1)
    if (fish.flash>0) c.globalAlpha=.83
    c.drawImage(texture,(frame%columns)*192,row*192,192,192,-size*.45,-size*.88,size,size)
    c.restore()
  }
  draw(canvas, state) {
    const c = canvas.getContext("2d")
    const w = canvas.width, h = canvas.height, f = state.fish, b = state.boss
    c.setTransform(1,0,0,1,0,0)
    c.imageSmoothingQuality="high"
    const modern = state.version >= 4
    c.fillStyle = (modern ? ["#a7ad88","#91b6a1","#a5afc1"] : ["#273e38","#264451","#393846"])[state.species]
    c.fillRect(0,0,w,h)
    const view=state.view ?? huntView
    const z = Math.min(w/view.width,h/view.height)
    const midX = (f.x+b.x)/2, midY = (f.y+b.y)/2-44
    if (modern) {
      const field=this.field
      const viewWidth=Math.min(field.naturalWidth,field.naturalHeight*w/h)
      c.drawImage(field,(field.naturalWidth-viewWidth)*huntLimit(midX/huntField.width,0,1),0,viewWidth,field.naturalHeight,0,0,w,h)
    }
    if (state.species>=3) {
      const snow=state.species===4
      const sky=c.createLinearGradient(0,0,0,h)
      sky.addColorStop(0,snow ? "#302659dd" : "#104f61dc")
      sky.addColorStop(1,snow ? "#d5faff98" : "#0b607775")
      c.fillStyle=sky
      c.fillRect(0,0,w,h)
      c.fillStyle=snow ? "#f2f7ffdd" : "#adffcd"
      for (let i=1;i<=65;i++) {
        const x=(i*137.37+state.time*8)%w
        const y=(h*3+i*47+state.time*(snow ? 19 : -7))%h
        c.beginPath()
        c.arc(x,y,(1+i%3)*w/1000,0,Math.PI*2)
        c.fill()
      }
    }
    c.setTransform(z,0,0,z,w/2-midX*z,h/2-midY*z)
    if (!modern) c.drawImage(this.terrain,0,0)
    this.footprint(c,b)
    const radius = (modern ? huntSpecies : legacySpecies)[state.species].radius
    c.fillStyle=modern ? "#4f523843" : "#0a211e70"
    for (const [actor, r] of [[b,radius],[f,huntFishRadius]]) {
      c.beginPath(); c.ellipse(actor.x,actor.y,r,r*huntDepth*(modern ? .32 : .72),0,0,Math.PI*2); c.fill()
    }
    const bossInFront = (!modern || b.hp>0) && b.y + (radius-huntFishRadius)*huntDepth*.5 >= f.y
    const drawBoss = () => {
      if (modern) {
        c.save()
        c.translate(b.x,b.y)
        if (bossInFront && Math.abs(f.x-b.x)<66 && Math.abs(f.y-b.y)<55) c.globalAlpha=.72
        this.beast.draw(c,b,state.species,state.time)
        c.restore()
        return
      }
      const col = ["recover","down"].includes(b.stage) ? 3 : b.stage === "windup" || b.stage === "roar" ? 1 :
        ["active","echo","backswing"].includes(b.stage) ? 2 : 0
      const leap = b.move === "dive" && b.stage === "windup" ? Math.sin(Math.PI*b.age/b.duration)*34 : 0
      const sw=this.legacy.naturalWidth/4, sh=this.legacy.naturalHeight/3
      c.save()
      c.translate(b.x,b.y+13-leap)
      if (Math.cos(b.angle)>0) c.scale(-1,1)
      c.drawImage(this.legacy,col*sw,state.species*sh,sw,sh,-96,-134*.86,192,134)
      c.restore()
    }
    if (!bossInFront) drawBoss()
    this.drawHunter(c,f,state.time)
    if (f.protected || f.armored || f.action==="hide") {
      c.beginPath()
      c.ellipse(f.x,f.y-44,50,60,0,0,Math.PI*2)
      c.fillStyle=f.armored ? "#ffd86840" : "#71e5ff55"
      c.fill()
      c.strokeStyle=f.armored ? "#ffe48e" : "#b8f8ff"
      c.stroke()
    }
    if (b.stage==="recharge" || b.slowed) {
      c.beginPath()
      c.ellipse(b.x,b.y,radius+14,radius*.5,0,0,Math.PI*2)
      c.strokeStyle=b.slowed ? "#adfaff" : "#fff68a"
      c.lineWidth=4
      c.stroke()
    }
    if (bossInFront) drawBoss()
    for (const s of state.shots) {
      c.save(); c.translate(s.x,s.y); c.rotate(s.angle)
      this.polygon(c,"#87def2",[[12,0],[0,-8],[-36,-1],[-6,7]])
      this.polygon(c,"#e7fffa",[[8,0],[1,-4],[-24,0],[1,3]]); c.restore()
    }
    for (const s of state.splashes) {
      c.save(); c.translate(s.x,s.y-23); c.globalAlpha=Math.max(0,1-s.age/.4)
      if (s.action === "counter") {
        c.rotate(-.55)
        this.polygon(c,"#96eeff",[[-75,3],[-8,-3],[80,-4],[8,3]])
        this.polygon(c,"#f3fffa",[[-50,2],[0,-1],[60,-3],[10,1]])
      } else {
        c.beginPath(); c.ellipse(0,0,8+s.age*80,5+s.age*35,0,0,Math.PI*2)
        c.strokeStyle="#c9f8ed"; c.lineWidth=2; c.stroke()
      }
      c.restore()
    }
  }

}

// Use the original date as the star seed so each print keeps its composition at both sizes.
function drawNightCard(canvas,scene,date) {
  const c=canvas.getContext("2d")
  c.setTransform(canvas.width/900,0,0,canvas.height/460,0,0)
  const whale=scene==="whale"
  const sky=c.createLinearGradient(0,0,0,460)
  sky.addColorStop(0,whale ? "#121949" : "#321d4b")
  sky.addColorStop(.68,whale ? "#49aabf" : "#faab97")
  sky.addColorStop(.69,"#365079")
  sky.addColorStop(1,"#111838")
  c.fillStyle=sky
  c.fillRect(0,0,900,460)
  const moon=whale ? 615 : 240
  c.fillStyle="#fff7cf"
  c.beginPath()
  c.arc(moon,135,79,0,Math.PI*2)
  c.fill()
  for (let i=0;i<105;i++) {
    const x=(date%900+i*653)%900,y=(i*i*47+date%300)%300
    c.fillRect(x,y,1+i%3,1+i%3)
    if (!whale && i%14===0) {
      c.strokeStyle="#ffe7bdad"
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+85,y-54)
      c.stroke()
    }
  }
  for (let i=0;i<5;i++) {
    c.fillStyle=["#4e6684","#404e75","#314468","#23365a","#19264d"][i]
    c.beginPath()
    c.moveTo(0,330)
    for (let x=0;x<=900;x+=15) c.lineTo(x,248+i*13+Math.sin(i*12+x/93)*26+Math.cos(x/34+i)*9)
    c.lineTo(900,330)
    c.fill()
  }
  c.fillStyle="#ffebb296"
  for (let i=0;i<26;i++) c.fillRect(moon+Math.sin(i*93)*i*1.8-18,333+i*5,26+i,2)
  if (whale) {
    c.fillStyle="#152951"
    c.fill(new Path2D("M190 165 Q248 62 434 137 Q550 189 666 166 Q688 109 770 111 Q735 136 720 166 Q752 175 776 213 Q715 223 667 184 Q530 248 408 237 Q363 283 302 267 L351 224 Q211 229 190 165Z"))
    c.fillStyle="#fee8a8"
    c.beginPath()
    c.arc(243,171,5,0,Math.PI*2)
    c.fill()
    c.strokeStyle="#62c6d5"
    c.lineWidth=3
    c.stroke(new Path2D("M191 165 Q244 208 311 196 M403 155 Q487 190 557 185"))
  }
  c.fillStyle="#0e1832"
  c.fill(new Path2D("M0 370 Q100 360 182 400 L392 422 L450 460 H0Z M900 380 Q830 410 689 429 L637 460 H900Z"))
  c.fillStyle="#ffe39a"
  for (let i=0;i<16;i++) c.fillRect(20+i*56,345+Math.sin(i*7)*12,6,6)
}

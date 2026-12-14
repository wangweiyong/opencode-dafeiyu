// A Canvas player for the region attachments and linear bone tracks used by the five Spine 4.2 rigs.
class HuntBeast {
  constructor(id) {
    const {data,regions}=huntBeastData[id]
    this.image=new Image()
    this.image.src="./monster-rig/"+id+".png"
    this.id=id
    this.clips=data.animations
    this.brokenScale=id==="thunderhorn" ? .37 : .62
    const bones=new Map()
    this.bones=data.bones.map(setup=>{
      const bone={setup,parent:bones.get(setup.parent),world:new DOMMatrix()}
      bones.set(setup.name,bone)
      return bone
    })
    this.slots=data.slots.map(slot=>{
      const region=data.skins[0].attachments[slot.name][slot.attachment]
      return {bone:bones.get(slot.bone),region,rect:regions[region.path ?? slot.attachment],color:slot.color,image:this.image}
    })
    this.ready=this.image.decode().then(()=>{
      for (const slot of this.slots.filter(s=>s.color)) {
        const [,,w,h]=slot.rect
        const canvas=document.createElement("canvas")
        canvas.width=w;canvas.height=h
        const c=canvas.getContext("2d")
        c.drawImage(this.image,...slot.rect,0,0,w,h)
        c.globalCompositeOperation="multiply"
        c.fillStyle="#"+slot.color.slice(0,6)
        c.fillRect(0,0,w,h)
        c.globalCompositeOperation="destination-in"
        c.drawImage(this.image,...slot.rect,0,0,w,h)
        slot.image=canvas;slot.rect=[0,0,w,h]
      }
    })
  }

  pose(name,time,broken,flash) {
    const clip=this.clips[name].bones
    for (const bone of this.bones) {
      const b=bone.setup, tracks=clip[b.name], m=bone.world
      const impact=flash>0 ? this.clips.hit.bones[b.name] : null
      const t=1-flash/.18
      const angle=((b.rotation ?? 0)+huntTrack(tracks?.rotate,time,"value")+huntTrack(impact?.rotate,t,"value"))*Math.PI/180
      const x=(b.x ?? 0)+huntTrack(tracks?.translate,time,"x")+huntTrack(impact?.translate,t,"x")
      const y=(b.y ?? 0)+huntTrack(tracks?.translate,time,"y")+huntTrack(impact?.translate,t,"y")
      const shrink=broken && b.name==="trophy" ? this.brokenScale : 1
      const ca=Math.cos(angle), sa=Math.sin(angle)
      const sx=(b.scaleX ?? 1)*shrink, sy=(b.scaleY ?? 1)*shrink
      const p=bone.parent?.world
      if (p) {
        m.a=(p.a*ca+p.c*sa)*sx; m.b=(p.b*ca+p.d*sa)*sx
        m.c=(p.c*ca-p.a*sa)*sy; m.d=(p.d*ca-p.b*sa)*sy
        m.e=p.a*x+p.c*y+p.e; m.f=p.b*x+p.d*y+p.f
      } else {
        m.a=ca*sx; m.b=sa*sx; m.c=-sa*sy; m.d=ca*sy; m.e=x; m.f=y
      }
    }
  }

  draw(c,boss,species,time) {
    let clip=boss.stage, phase=Math.min(1,boss.age/boss.duration)
    if (clip==="stalk") {
      clip=boss.walking ? "walk" : "idle"
      phase=boss.walking ? (boss.stride/[77,62,70,62,70][species])%1 : (time/1.7)%1
    } else if (clip==="windup") clip="windup-"+boss.move
    else if (clip==="active") clip=boss.move
    if (clip==="recover" && this.clips["recover-"+boss.move]) clip="recover-"+boss.move
    if (clip==="down" && boss.hp===0) clip="defeat"
    this.pose(clip,phase,boss.broken,boss.hp===0 ? 0 : boss.flash)
    c.save()
    c.scale(Math.cos(boss.angle)>0 ? -1.12 : 1.12,-1.12)
    for (const slot of this.slots) {
      const m=slot.bone.world, r=slot.region
      c.save()
      c.transform(m.a,m.b,m.c,m.d,m.e,m.f)
      c.translate(r.x ?? 0,r.y ?? 0)
      if (r.rotation) c.rotate(r.rotation*Math.PI/180)
      c.scale(r.scaleX ?? 1,-(r.scaleY ?? 1))
      c.drawImage(slot.image,...slot.rect,-r.width/2,-r.height/2,r.width,r.height)
      c.restore()
    }
    c.restore()
    this.effect(c,boss,clip,phase)
  }

  effect(c,boss,clip,t) {
    const arc=clip==="sweep" || clip==="backswing"
    const storm=["recharge","windup-surge","surge"].includes(clip)
    if (!arc && !storm && clip!=="breath" && clip!=="windup-breath" && clip!=="dive" && clip!=="ram") return
    const left=Math.cos(boss.angle)<0
    const color={thunderhorn:"#ffdc65",mossshell:"#c5f292",cloudwing:"#c3dcff",lantern:"#56fff0",aurora:"#d6aeff"}[this.id]
    c.save()
    c.lineCap="round"
    c.lineJoin="round"
    c.strokeStyle=color
    c.fillStyle=color
    if (arc) {
      const progress=clip==="sweep" ? t : Math.max(0,(t-.45)/.55)
      c.scale((clip==="sweep")===left?1:-1,.39)
      c.globalAlpha*=Math.sin(progress*Math.PI)
      for(let j=0;j<3;j++){
        c.beginPath()
        c.lineWidth=6-j*2
        c.ellipse(0,-38,133-j*9,117-j*7,0,progress*3-2.5,progress*3+.48)
        c.stroke()
      }
    } else if(clip==="dive" || clip==="ram") {
      const impact=clip==="dive" ? Math.max(0,(t-.08)/.92) : t
      c.globalAlpha*=Math.sin(Math.PI*impact)
      c.lineWidth=3
      c.beginPath()
      c.ellipse(0,-3,18+76*impact,5+24*impact,0,0,Math.PI*2)
      c.stroke()
    } else {
      const joint=this.bones.find(b=>b.setup.name===(storm?"trophy":"neck")).world
      const x=storm?-10:this.id==="lantern"?-55:-38, y=storm?24:4
      const sx=(joint.e+joint.a*x+joint.c*y)*(left?1.12:-1.12)
      const sy=-(joint.f+joint.b*x+joint.d*y)*1.12
      c.translate(sx,sy)
      const r=clip==="surge"?38:8+19*t
      const glow=c.createRadialGradient(0,0,0,0,0,r)
      glow.addColorStop(0,"#fffdeb")
      glow.addColorStop(.3,color+"d0")
      glow.addColorStop(1,color+"00")
      c.fillStyle=glow
      c.fillRect(-r,-r,r*2,r*2)
      if(storm){
        c.globalAlpha*=clip==="surge"?1-t:.28+.6*t
        for(let j=0;j<7;j++){
          c.rotate(Math.PI*2/7)
          c.beginPath()
          c.moveTo(0,0)
          const length=clip==="surge"?125+65*t:13+26*t
          for(let k=1;k<=6;k++)c.lineTo(length*k/6,Math.sin(k*13+j*37+Math.floor(t*18))*length*.11)
          c.lineWidth=clip==="surge"?3:1.6
          c.stroke()
        }
      } else if(clip==="breath"){
        const dx=Math.cos(boss.angle)*huntMoves.breath.reach-sx
        const dy=Math.sin(boss.angle)*huntMoves.breath.reach-sy
        c.globalAlpha*=Math.min(1,t*12,(1-t)*9)
        for(const [width,ink] of [[32,color+"70"],[17,color],[6,"#fffce2"]]){
          c.lineWidth=width
          c.strokeStyle=ink
          c.beginPath();c.moveTo(0,0)
          for(let i=1;i<=28;i++) c.lineTo(dx*i/28,dy*i/28+Math.sin(i*.68-t*17)*i*.27)
          c.stroke()
        }
      }
    }
    c.restore()
  }
}

function huntTrack(keys,time,axis) {
  if (!keys?.length || time<(keys[0].time ?? 0)) return 0
  const next=keys.findIndex(k=>k.time>time)
  if (next<0) return keys.at(-1)[axis] ?? 0
  const a=keys[next-1],b=keys[next]
  const from=a[axis] ?? 0, to=b[axis] ?? 0
  return from+(to-from)*(time-(a.time ?? 0))/(b.time-(a.time ?? 0))
}

// Miniatures sample the same stage names, durations and poses as recorded hunts.
function beastSequence(index, move, broken = false) {
  if (move === "idle") return [["idle", 1.7]]
  if (move === "walk") return [["walk", 1]]
  if (move === "hit") return [["hit", .18], ["idle", .7]]
  if (move === "down") return [["down", 2.5]]
  if (move === "defeat") return [["defeat", .72], ["fallen", .85]]
  if (move === "roar") return [["roar", 1.05]]
  const timing = huntMoves[move]
  const parts = []
  if (move === "surge") parts.push(["fatigue", 2], ["recharge", 2.4])
  parts.push(["windup-"+move, timing.windup], [move, timing.active])
  if (move === "ram") parts.push(["windup-ram", .55], ["ram", timing.active])
  if (move === "sweep" && index === 1) parts.push(["backswing", .58])
  if (move === "breath" && index === 3 && !broken) {
    parts.push(["windup-sweep", .42], ["sweep", huntMoves.sweep.active])
    move = "sweep"
  }
  if (move === "dive" && index === 4 && !broken) parts.push(["windup-dive", .66], ["dive", timing.active])
  if (move === "dive") parts.push(["echo", .86])
  parts.push(["recover-"+move, huntMoves[move].recovery])
  return parts
}

const beastSignatures = ["ram", "sweep", "dive", "breath", "dive"]

function drawBeastStudy(canvas, beast, field, index, sequence, seconds, broken = false) {
  const c=canvas.getContext("2d")
  const w=canvas.width,h=canvas.height
  const horizon=field.naturalHeight*.58
  const crop=Math.min(field.naturalHeight,field.naturalWidth*h/w)
  const width=crop*w/h
  c.drawImage(field,(field.naturalWidth-width)/2,Math.min(field.naturalHeight-crop,Math.max(0,horizon-crop/2)),width,crop,0,0,w,h)
  if(index>=3){
    c.fillStyle=index===3?"#0b586080":"#47417583"
    c.fillRect(0,0,w,h)
  }
  let age=seconds
  let [stage,duration]=sequence[0]
  for(const part of sequence){
    stage=part[0]
    duration=part[1]
    if(age<duration||part===sequence.at(-1))break
    age-=duration
  }
  const height=index===2||index===4?289:index===3?207:180
  const zoom=Math.min(w/320,h/height)
  c.save()
  c.translate(w*.47,h*.89)
  c.scale(zoom,zoom)
  c.fillStyle="#2037374f"
  c.beginPath();c.ellipse(0,0,65,11,0,0,Math.PI*2);c.fill()
  const boss={angle:Math.PI,duration,age,stage,broken,hp:1,move:""}
  if(stage==="walk"||stage==="idle"||stage==="hit"){
    boss.stage="stalk"
    boss.stride=age*[77,62,70,62,70][index]
    boss.walking=stage==="walk"
    if(stage==="hit")boss.flash=.18-age
  }
  if(stage==="fallen"){boss.stage="defeat";boss.age=duration}
  beast.draw(c,boss,index,seconds)
  c.restore()
  return stage
}

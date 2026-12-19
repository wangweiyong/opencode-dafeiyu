// Pose library for the field bosses. Run with node art/animate-beasts.cjs.
const fs = require("node:fs")
const path = require("node:path")
const root = path.resolve(__dirname, "../assets/monster-rig")
const ids = ["thunderhorn","mossshell","cloudwing"]
const read = id => JSON.parse(fs.readFileSync(path.join(root,id+".json"),"utf8"))
const rad = Math.PI/180
const round = n => Math.round(n*10000)/10000

function animate(id){
  const rig=read(id)
  rig.animations={}
  const wing=id==="cloudwing", stag=id==="thunderhorn", moss=id==="mossshell"
  const bone = name=>rig.bones.find(b=>b.name===name)
  const chestY=bone("chest").y
  const clips=rig.animations
  // [time, chest x, height change, pitch, neck, tail, horn/wing/crest, front leg, rear leg, lift]
  function clip(name,poses) {
    const bones={}
    const put=(key,kind,frame)=>((bones[key]??={})[kind]??=[]).push(frame)
    for(const [time,x,y,pitch,neck,tail,crest,fore,hind,lift=0,farFore=fore*.67,farHind=hind*.7] of poses) {
      const rotate=(key,value)=>put(key,"rotate",{time,value:round(value)})
      const move=(key,dx,dy)=>put(key,"translate",{time,x:round(dx),y:round(dy)})
      move("root",0,lift)
      move("chest",x,y)
      rotate("chest",pitch)
      rotate("neck",neck)
      // The curled tail points back over the shell. Uncoil it away from the body.
      rotate("tail",moss ? -tail*.67 : tail)
      rotate("trophy",moss ? -crest*.28 : crest)
      if(wing)rotate("farWing",crest*.83+17)
      // Move the shoulder socket in chest space so planted toes do not bob through the ground.
      const legs=[["fore",fore],["hind",hind],["farFore",farFore],["farHind",farHind]]
      if(id==="cloudwing") legs.push(["middle",hind*.7],["farMiddle",fore*.7])
      for(const [leg,angle] of legs){
        const b=bone(leg)
        const slot=rig.slots.find(s=>s.bone===leg)
        const r=rig.skins[0].attachments[slot.name][slot.attachment]
        const far=leg.startsWith("far")
        const toeX=r.x,toeY=r.y-r.height*.49
        const a=angle*rad
        const q=pitch*rad
        const toeHeight=chestY+y+b.x*Math.sin(q)+b.y*Math.cos(q)+toeX*Math.sin(a)+toeY*Math.cos(a)
        const footLift=lift>0 ? 0 : ((far?5:1)-toeHeight)*Math.max(0,1-Math.abs(angle)/65)
        rotate(leg,angle-pitch)
        move(leg,footLift*Math.sin(q),footLift*Math.cos(q))
      }
    }
    clips[name]={bones}
  }
  const fold=wing?-9:0
  const rest=[0,0,0,0,0,0,fold,0,0]
  const end=[1,...rest.slice(1)]
  const cycle=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n,j/n*2*Math.PI))
  clip("idle",cycle(20,(t,a)=>[t,0,(1-Math.cos(a))*(moss?1:1.6),Math.sin(a)*1.8,-Math.sin(a+.25)*4,Math.sin(a)*9,fold+Math.sin(a)*(stag?1:6),0,0]))
  const step=moss?21:28
  clip("walk",cycle(24,(t,a)=>{
    const s=Math.sin(a)*step,h=Math.sin(a+.65)*step
    return [t,0,2*Math.sin(2*a),3*Math.sin(a),-5*Math.sin(2*a),12*Math.sin(a+.8),fold+Math.sin(a-.3)*(wing?9:3),s,-h,0,-s,h]
  }))
  clip("roar",[rest,[.22,3,-8,8,16,-7,fold,8,10],[.42,-5,6,-12,-29,26,wing?18:-13,-26,5],
    [.66,-4,4,-8,-18,9,wing?9:9,-9,0],[.78,-4,5,-10,-24,12,wing?13:-4,-13,0],end])
  const collapsed=[.26,4,-(moss?11:18),7,15,-11,wing?-54:5,-41,43]
  clip("down",[rest,[.1,6,3,-5,-7,21,fold,-14,27],collapsed,
    [.52,4,collapsed[2]+2,5,11,-4,wing?-51:0,-42,40],[.8,...collapsed.slice(1)],end])
  clip("defeat",[rest,[.16,6,4,-7,-11,21,fold,-14,27],collapsed,[.44,4,collapsed[2]+3,5,14,1,fold,-41,42],
    [.64,...collapsed.slice(1)],[1,...collapsed.slice(1)]])
  clip("hit",[[0,0,0,0,0,0,0,0,0],[.22,5,-2,-4,-12,12,wing?14:5,0,0],[.62,1,1,2,5,-4,-3,0,0],[1,0,0,0,0,0,0,0,0]])
  const coil=[1,7,-6,-7,-13,moss?51:35,wing?-18:18,14,-13]
  const swept=[1,-6,-6,9,8,-27,wing?-48:-23,-23,28]
  clip("windup-sweep",[rest,[.35,-3,1,4,7,-18,fold,0,6],[.85,6,-6,-6,-10,coil[5]-6,coil[6],12,-14],coil])
  clip("sweep",[[0,...coil.slice(1)],[.33,1,1,6,16,68,wing?-1:40,7,-33],
    [.67,-7,-2,13,-13,-13,wing?-44:-26,-31,16],swept])
  if(moss)clip("backswing",[[0,...swept.slice(1)],[.46,-5,-8,9,12,-33,-33,-24,25],
    [.72,7,0,-13,-11,72,25,15,-33],[1,-6,-6,9,8,-27,-23,-23,28]])
  const openings={sweep:swept}
  if(stag){
    const brace=[1,4,-9,12,22,21,-9,8,15]
    clip("windup-ram",[rest,[.18,4,-4,8,12,8,-5,-29,9],[.32,1,-6,10,18,16,-6,23,8],
      [.52,5,-5,8,15,13,-4,-31,6],[.69,2,-8,12,21,19,-9,26,11],brace])
    clip("ram",cycle(16,(t,a)=>[t,-5*Math.sin(Math.PI*t),-6-3*Math.cos(a),10+2*Math.cos(a),19+3*Math.cos(a),22-6*Math.sin(a),-8,
      8-44*Math.sin(a),15+37*Math.sin(a),0,8+34*Math.sin(a),15-37*Math.sin(a)]))
    const tired=[1,0,-10,9,15,-13,1,-13,18]
    clip("fatigue",[rest,[.2,...tired.slice(1)],[.4,0,-6,7,10,-9,0,-13,17],[.6,...tired.slice(1)],[.8,0,-5,7,8,-7,0,-13,17],tired])
    clip("recharge",[[0,...tired.slice(1)],[.32,4,-11,12,22,15,-3,5,9],[.6,1,3,-6,-12,12,5,-4,0],[.88,0,6,-10,-20,7,9,-10,7],end])
    const charge=[1,6,9,-19,-24,19,-5,-41,14]
    clip("windup-surge",[rest,[.18,-2,-9,10,21,20,9,-8,9],[.42,3,3,-8,-12,10,-2,-11,7],
      [.6,0,-5,7,15,8,6,-9,6],[.85,5,6,-16,-19,22,-4,-29,13],charge])
    clip("surge",[[0,...charge.slice(1)],[.24,-7,-12,17,23,33,-15,-19,19],[.52,-5,-5,10,8,18,-5,-9,12],brace])
    openings.ram=brace
    openings.surge=brace
  }else{
    const inhale=[1,5,4,-7,-19,18,wing?11:8,-12,8]
    const exhale=[1,-6,-4,4,4,-6,wing?-23:-12,-9,11]
    clip("windup-breath",[rest,[.32,-3,-4,6,9,-6,fold,12,7],[.75,4,3,-5,-15,19,wing?7:5,-7,8],inhale])
    clip("breath",[[0,...inhale.slice(1)],[.13,-9,-7,7,9,1,fold,-20,19],
      [.35,-3,-2,4,3,-14,wing?-18:-18,-6,12],[.57,-6,-5,5,7,0,fold,-12,16],[.76,-4,-4,5,4,-5,fold,-9,12],exhale])
    openings.breath=exhale
    const height=wing?34:26
    const apex=[1,0,0,19,15,24,wing?-17:11,-35,31,height*.18]
    const land=[1,-4,-5,5,12,6,wing?-22:3,-12,18]
    clip("windup-dive",[rest,[.19,3,-9,4,7,17,wing?27:4,14,-13],
      [.42,4,0,-12,-12,-16,wing?-53:0,18,35,height*.55],
      [.63,2,0,-14,-6,-19,wing?32:9,26,30,height*.9],
      [.78,1,0,-1,9,6,wing?-34:7,6,30,height],[.88,2,0,10,9,8,wing?20:5,-24,26,height*.84],apex])
    clip("dive",[[0,...apex.slice(1)],[.09,-5,-4,15,11,25,wing?-29:0,-34,40,0],
      [.22,-7,-12,7,12,31,wing?-57:-4,-32,32],[.7,-6,-3,3,7,19,wing?0:8,-9,16],land])
    clip("echo",[[0,...land.slice(1)],[.5,-2,-9,8,13,17,fold,2,10],
      [.76,0,5,-9,-19,-9,wing?27:12,-12,5],[1,...land.slice(1)]])
    openings.dive=land
  }
  const recovery=[.52,2,-3,4,7,-9,fold,-7,5]
  clip("recover",[rest,recovery,end])
  for(const [move,start] of Object.entries(openings))clip("recover-"+move,[[0,...start.slice(1)],recovery,end])
  fs.writeFileSync(path.join(root,id+".json"),JSON.stringify(rig)+"\n")
}
ids.forEach(animate)
console.log("Run bun run build to refresh the journal and the beast viewer.")

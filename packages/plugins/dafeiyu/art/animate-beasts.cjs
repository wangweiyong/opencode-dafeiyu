// Pose library for the five field bosses. Run with node art/animate-beasts.cjs.
// Keep editable region attachments in the first three rigs, author the new atlases here.
const fs = require("node:fs")
const path = require("node:path")
const root = path.resolve(__dirname, "../assets/monster-rig")
const ids = ["thunderhorn","mossshell","cloudwing","lantern","aurora"]
const regions = ["torso","head","tail","fore","hind","trophy"]
const sheets = {
  lantern:[[32,89,463,321],[523,72,484,360],[1031,159,483,192],[45,527,354,467],[568,524,336,477],[1063,525,448,447]],
  aurora:[[12,133,472,232],[523,10,419,437],[981,97,548,277],[39,480,312,471],[492,480,328,494],[889,447,635,525]]
}
const read = id => JSON.parse(fs.readFileSync(path.join(root,id+".json"),"utf8"))
const rad = Math.PI/180
const round = n => Math.round(n*10000)/10000

function rigFor(id) {
  const bird = id==="aurora"
  const rig=read(sheets[id] ? bird ? "cloudwing" : "mossshell" : id)
  rig.animations={}
  const bones=rig.bones
  const bone = name => bones.find(b=>b.name===name)
  const skin=rig.skins[0].attachments
  if (sheets[id]) {
    const cells=sheets[id]
    fs.writeFileSync(path.join(root,id+".atlas"),id+".png\nsize:1536,1024\nfilter:Linear,Linear\n"+regions.map((n,i)=>n+"\nbounds:"+cells[i].join(",")+"\n").join(""))
    const layout=bird ? {
      torso:[104,0,0], head:[62,-13,7],tail:[84,35,1],fore:[31,-5,-18],hind:[32,2,-17],trophy:[105,38,28]
    } : {
      torso:[96,0,0],head:[78,-21,6],tail:[80,34,2],fore:[32,-5,-16],hind:[31,0,-16],trophy:[48,16,13]
    }
    bone("chest").y=bird?51:47
    Object.assign(bone("neck"),{x:-29,y:bird?13:7})
    if(!bird)Object.assign(bone("trophy"),{x:65,y:0})
    for(const b of bones) if(/fore|hind/i.test(b.name)) b.y=-7
    for(const slot of rig.slots){
      const name=slot.attachment
      const [width,x,y]=layout[name]
      const [, ,w,h]=cells[regions.indexOf(name)]
      const size=slot.name.startsWith("far-") ? .94 : 1
      Object.assign(skin[slot.name][name],{width:width*size,height:width*size*h/w,x,y})
    }
  }
  if ((id==="cloudwing"||bird)&&!bone("farWing")){
    bones.push({name:"farWing",parent:"chest",x:-9,y:12})
    rig.slots.unshift({name:"far-wing",bone:"farWing",attachment:"trophy",color:"a2adcaff"})
    const wing=skin.crest.trophy
    skin["far-wing"]={trophy:{...wing,width:wing.width*.93,height:wing.height*.93}}
  }
  bone("farFore").x = -14
  bone("farHind").x = 16
  return rig
}

function animate(id){
  const rig=rigFor(id)
  const wing=id==="cloudwing"||id==="aurora", ice=id==="aurora", stag=id==="thunderhorn"
  const moss=id==="mossshell", fin=id==="lantern"
  const bone = name=>rig.bones.find(b=>b.name===name)
  const chestY=bone("chest").y
  const clips=rig.animations
  // [time, chest x, height change, pitch, neck, tail, horn/wing/fin, front leg, rear leg, lift]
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
      rotate("tail",tail)
      rotate("trophy",crest)
      if(wing)rotate("farWing",crest*.83+17)
      // Move the shoulder socket in chest space so planted toes do not bob through the ground.
      for(const [leg,angle] of [["fore",fore],["hind",hind],["farFore",farFore],["farHind",farHind]]){
        const b=bone(leg)
        const slot=rig.slots.find(s=>s.bone===leg)
        const r=rig.skins[0].attachments[slot.name][slot.attachment]
        const far=leg.startsWith("far")
        const toeX=r.x-(ice||fin?5:0),toeY=r.y-r.height*.49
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
  const fold=wing?(ice?-25:-35):0
  const rest=[0,0,0,0,0,0,fold,0,0]
  const end=[1,...rest.slice(1)]
  const cycle=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n,j/n*2*Math.PI))
  clip("idle",cycle(20,(t,a)=>[t,0,(1-Math.cos(a))*(moss?1:1.6),Math.sin(a)*1.8,-Math.sin(a+.25)*4,Math.sin(a)*(fin?16:9),fold+Math.sin(a)*(stag?1:6),0,0]))
  const step=moss?21:ice?32:28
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
  const coil=[1,7,-6,-7,-13,fin?67:moss?51:35,wing?-18:fin?36:18,14,-13]
  const swept=[1,-6,-6,9,8,-27,wing?-48:-23,-23,28]
  clip("windup-sweep",[rest,[.35,-3,1,4,7,-18,fold,0,6],[.85,6,-6,-6,-10,coil[5]-6,coil[6],12,-14],coil])
  clip("sweep",[[0,...coil.slice(1)],[.33,1,1,6,16,fin?92:68,wing?-1:40,7,-33],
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
    const inhale=[1,5,4,-7,-19,fin?37:18,wing?11:8,-12,8]
    const exhale=[1,-6,-4,4,4,-6,wing?-23:-12,-9,11]
    clip("windup-breath",[rest,[.32,-3,-4,6,9,-6,fold,12,7],[.75,4,3,-5,-15,19,wing?7:5,-7,8],inhale])
    clip("breath",[[0,...inhale.slice(1)],[.13,-9,-7,7,9,1,fold,-20,19],
      [.35,-3,-2,4,3,-14,wing?-18:-18,-6,12],[.57,-6,-5,5,7,0,fold,-12,16],[.76,-4,-4,5,4,-5,fold,-9,12],exhale])
    openings.breath=exhale
    const height=ice?52:wing?46:26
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

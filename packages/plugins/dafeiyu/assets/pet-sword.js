// The five v2 Spine clips are baked at 30 fps into eight-column sheets with a shared foot pivot.
const huntSwordForms = {
  charge: { clip:"a002_000000", frames: 91, impact: 56, cost: 23, damage: 38, reach: 126, cooldown: 6 },
  parry:  { clip:"a002_000030", frames: 61, impact: 35, cost: 17, damage: 19, reach: 123, cooldown: 5 },
  thrust: { clip:"a002_000100", frames: 61, impact: 31, cost: 14, damage: 20, reach: 112, cooldown: 3.4 },
  vault:  { clip:"a002_004000", frames: 73, impact: 45, cost: 21, damage: 31, reach: 132, cooldown: 6.5 },
  quick:  { clip:"a002_019000", frames: 17, impact: 7,  cost: 7,  damage: 10, reach: 102, cooldown: .85 },
}
const huntTravelClips = ["ready","run","slip","retreat","counter","blade","stagger","cheer","cannon","hammer"]

const huntPose = {shield:"ready",hide:"slip",armor:"cheer",rest:"ready",spray:"cannon"}
function animateHuntPose(node, action, row, duration, still, fill) {
  if (action === "home-win" || action === "home-dust") {
    node.style.backgroundImage='url("./pet-sprites/dafeiyu.webp")'
    node.style.backgroundSize="400% 800%"
    const y=(action === "home-win" ? 7 : 6)*100/7
    return node.animate([0,1,2,3].map(i=>({backgroundPosition:(still ? 2 : i)*100/3+"% "+y+"%",easing:"steps(1,end)"})),{duration:duration*1000,fill})
  }
  action = huntPose[action] ?? action
  const form = huntSwordForms[action]
  const count = form?.frames ?? 16
  const columns = form ? 8 : 16
  const rows = form ? Math.ceil(count/columns) : huntTravelClips.length
  const clipRow = huntTravelClips.indexOf(action ?? ["counter","retreat","cannon","hammer"][row])
  node.style.backgroundImage = 'url("./pet-sprites/'+(form ? "sword-"+action : "battle-motion")+'.webp")'
  node.style.backgroundSize = columns*100+"% "+rows*100+"%"
  const keys = Array.from({length:still ? 2 : count+1}, (_,i) => {
    const frame = still ? (form?.impact ?? 7) : Math.min(i,count-1)
    const y = form ? Math.floor(frame/columns) : Math.max(0,clipRow)
    return {backgroundPosition:(frame%columns)*100/(columns-1)+"% "+y*100/(rows-1)+"%", easing:"steps(1,end)"}
  })
  const cycles=action==="run" ? 2 : 1
  return node.animate(keys,{duration:duration*1000/cycles,iterations:cycles,fill})
}

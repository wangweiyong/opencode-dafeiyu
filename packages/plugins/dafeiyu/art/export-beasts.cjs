function exportBeastViewer(output) {
  const fs = require("node:fs")
  const path = require("node:path")
  const assets = path.resolve(__dirname,"../assets")
  for(const dir of ["pet-sprites","monster-rig"])fs.mkdirSync(path.join(output,dir),{recursive:true})
  for(const name of ["pet-sword","pet-hunt-rules","pet-memories","pet-expedition","pet-beast-data","pet-beast","pet-hunt-art"]){
    fs.copyFileSync(path.join(assets,name+".js"),path.join(output,name+".js"))
  }
  for(const name of fs.readdirSync(path.join(assets,"pet-sprites"))){
    if(/^(field-|battle-motion\.|sword-)/.test(name))fs.copyFileSync(path.join(assets,"pet-sprites",name),path.join(output,"pet-sprites",name))
  }
  for(const name of fs.readdirSync(path.join(assets,"monster-rig"))){
    if(name.endsWith(".png"))fs.copyFileSync(path.join(assets,"monster-rig",name),path.join(output,"monster-rig",name))
  }
  fs.copyFileSync(path.join(__dirname,"beasts.html"),path.join(output,"beasts.html"))
}
exportBeastViewer(process.argv[2])

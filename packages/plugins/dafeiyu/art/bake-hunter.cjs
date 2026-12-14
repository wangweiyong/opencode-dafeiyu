// Render all hunter clips with one camera and one foot pivot using Spine Canvas 4.2.
// node art/bake-hunter.cjs <spine-canvas.min.js> <sharp module> <Playwright module>
const fs = require("node:fs/promises")
const path = require("node:path")
const vm = require("node:vm")
const [runtime, sharpPath, playwrightPath] = process.argv.slice(2)
const sharp = require(path.resolve(sharpPath))
const { chromium } = require(path.resolve(playwrightPath))
const assets = path.resolve(__dirname, "../assets")

async function bake() {
  const forms = vm.runInNewContext(await fs.readFile(path.join(assets, "pet-sword.js"), "utf8") + "\n;({huntSwordForms,huntTravelClips})")
  const root = path.join(assets, "hunt-rig/dafeiyu")
  const [skeleton, atlas, texture] = await Promise.all([
    fs.readFile(root+".json","utf8"),fs.readFile(root+".atlas","utf8"),fs.readFile(root+".png"),
  ])
  const browser = await chromium.launch({channel:"msedge",headless:true})
  try {
    const page = await browser.newPage()
    await page.setContent('<canvas width="192" height="192"></canvas>')
    await page.addScriptTag({path:path.resolve(runtime)})
    await page.evaluate(async ({skeleton,atlas,texture})=>{
      const image=new Image()
      image.src="data:image/png;base64,"+texture
      await image.decode()
      const pack=new spine.TextureAtlas(atlas)
      pack.pages[0].setTexture(new spine.CanvasTexture(image))
      const parser=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(pack))
      const data=parser.readSkeletonData(JSON.parse(skeleton))
      const rig=new spine.Skeleton(data), canvas=document.querySelector("canvas"), c=canvas.getContext("2d")
      const renderer=new spine.SkeletonRenderer(c)
      renderer.triangleRendering=true
      window.paint=(clip,time)=>{
        rig.setToSetupPose()
        data.findAnimation(clip).apply(rig,0,time,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn)
        rig.updateWorldTransform(spine.Physics.update)
        c.setTransform(1,0,0,1,0,0)
        c.clearRect(0,0,192,192)
        c.translate(192*.45,192*.88)
        c.scale(1.32*192/336,-1.32*192/336)
        renderer.draw(rig)
        return canvas.toDataURL().split(",")[1]
      }
    },{skeleton,atlas,texture:texture.toString("base64")})
    const sheet=async (name,cols,rows,cells)=>{
      await sharp({create:{width:cols*192,height:rows*192,channels:4,background:"#00000000"}}).composite(cells)
        .webp({quality:89,alphaQuality:100}).toFile(path.join(assets,"pet-sprites",name+".webp"))
    }
    const cells=[]
    for (const [row,clip] of forms.huntTravelClips.entries()) {
      const frames=await page.evaluate(clip=>Array.from({length:16},(_,i)=>window.paint(clip,i/(["run","ready"].includes(clip)?16:15))),clip)
      frames.forEach((frame,i)=>cells.push({input:Buffer.from(frame,"base64"),left:i*192,top:row*192}))
    }
    await sheet("battle-motion",16,forms.huntTravelClips.length,cells)
    for (const [name,form] of Object.entries(forms.huntSwordForms)) {
      const frames=await page.evaluate(({clip,count})=>Array.from({length:count},(_,i)=>window.paint(clip,i/30)),{clip:form.clip,count:form.frames})
      await sheet("sword-"+name,8,Math.ceil(form.frames/8),frames.map((frame,i)=>({input:Buffer.from(frame,"base64"),left:(i%8)*192,top:Math.floor(i/8)*192})))
    }
  } finally {await browser.close()}
}
bake().catch(error=>{console.error(error);process.exitCode=1})

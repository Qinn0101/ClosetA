const {chromium}=require('C:/Users/YOGA/AppData/Local/Temp/root008tools/node_modules/playwright-core')
const assert=require('assert')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 for(const width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:850},hasTouch:true,isMobile:width<500})
 p.setDefaultTimeout(5000)
 p.on('pageerror',console.error)
 await p.goto('file:///D:/ClosetA/ClosetA.html')
 await p.getByText('搭配室',{exact:true}).filter({visible:true}).click()
 await p.locator('.picker button').first().click()
 const session=await p.context().newCDPSession(p)
 const box=()=>p.locator('.stage.edit').boundingBox()
 const initial=await box()
 console.log(initial)
 const x=initial.x+initial.width/2,y=initial.y+initial.height/2
 const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 async function pinch(){
 await touch('touchStart',[[x-30,y],[x+30,y]])
 for(let i=1;i<=6;i++)await touch('touchMove',[[x-30-i*5,y],[x+30+i*5,y]])
 await touch('touchEnd',[])
 }
 const data=()=>p.evaluate(()=>({...draft.layers[0]}))
 const layer=await data()
 await pinch()
 console.log('zoom',await box())
 assert(Math.abs((await box()).width/initial.width-2)<.03)
 assert.deepEqual(await data(),layer)
 await p.click('[data-action=fit]')
 await p.click('[data-action=mode]')
 await pinch()
 console.log('item',(await data()).w)
 assert(Math.abs((await data()).w/layer.w-2)<.03)
 await p.keyboard.press('Control+z')
 let a=await p.locator('.chosen').boundingBox()
 const center=a.y+a.height/2
 await touch('touchStart',[[x,center]])
 await touch('touchMove',[[x,initial.y+initial.height*.88]])
 await touch('touchEnd',[])
 assert((await data()).y>600)
 await p.screenshot({path:'zoom'+width+'.jpg'})
 const [download]=await Promise.all([p.waitForEvent('download'),p.getByText('导出图片',{exact:true}).click()])
 const png=require('fs').readFileSync(await download.path())
 assert.equal(png.readUInt32BE(20),2880)
 console.log('ok',width)
 }
}finally{await browser.close()}
})()

const {chromium}=require('C:/Users/YOGA/AppData/Local/Temp/root008tools/node_modules/playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1080,height:520}})
 p.on('pageerror',console.error)
 await p.goto('file:///D:/ClosetA/ClosetA.html')
 await p.waitForSelector('article')
 await p.evaluate(()=>{
 document.body.innerHTML=''
 for(let n=0;n<6;n++){
 const d=fresh()
 d.hose={kind:'丝袜',length:90,color:'#352838',opacity:72}
 d.feet=[[-12,-2],[2,3]]
 d.shoes=n?{kind:['','靴子','靴子','玛丽珍','高跟鞋','高跟鞋'][n],height:n===1?15:60,toe:['','圆头','方头','方头','尖头','圆头'][n],color:'#702437'}:null
 const el=document.createElement('div')
 el.innerHTML=layers(d)
 el.style.cssText='position:absolute;overflow:hidden;left:'+180*n+'px;top:0;width:180px;height:520px'
 for(let svg of el.querySelectorAll('svg')){
 svg.setAttribute('viewBox','128 293 144 416');svg.style.cssText='width:180px;height:520px'
 }
 document.body.append(el)
 }
 })
 await p.screenshot({path:'shoes.png'})
}finally{await browser.close()}
})()

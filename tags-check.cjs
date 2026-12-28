const {chromium}=require('C:/Users/YOGA/AppData/Local/Temp/root008tools/node_modules/playwright-core')
const assert=require('assert')
;(async()=>{
const b=await chromium.launch({channel:'msedge'})
try{for(const width of [390,1366]){
 const p=await b.newPage({viewport:{width,height:850}})
 await p.goto('file:///D:/ClosetA/ClosetA.html')
 await p.waitForSelector('article')
 await p.evaluate(()=>{
 const i=state.items[0]
 Object.assign(i,{name:'卡其外套',size:'S',brand:'H＆M',tags:'通勤'})
 state.looks=['商务套装1','通勤套装2'].map((name,j)=>({...state.looks[0],layers:[placed(i)],name,id:'test'+j}))
 go(1)
 })
 const c=p.locator('#cards article').first()
 assert.equal(await c.locator('.itemSize').innerText(),'S')
 assert.deepEqual(await c.locator('.itemTags>*').allTextContents(),['#H＆M','#商务套装1','#通勤套装2','#通勤'])
 assert(await c.evaluate(e=>e.scrollWidth<=e.clientWidth))
 await c.locator('.outfitTag').last().click()
 assert.equal(await p.locator('dialog h2').textContent(),'通勤套装2')
 await p.evaluate(()=>{modal.close();state.looks.pop();cards()})
 assert.equal(await c.locator('.outfitTag').count(),1)
 console.log('passed',width)
}}finally{await b.close()}
})()

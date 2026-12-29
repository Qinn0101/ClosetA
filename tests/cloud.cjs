const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER||'msedge'})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.setDefaultTimeout(5000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 let configured=false
 await p.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.origin==='https://mock.supabase.co'){
   const user={email:'test@example.org',id:'tester'}
   const session={user,access_token:'test-token',refresh_token:'test-refresh',expires_in:3600,token_type:'bearer'}
   const reply={'/auth/v1/token':session,'/auth/v1/recover':{},'/auth/v1/user':user,'/auth/v1/logout':{}}
   if(!reply[u.pathname])return route.abort()
   return route.fulfill({headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, PUT, OPTIONS'},json:reply[u.pathname]})
  }
  if(u.origin!=='https://closeta.test')return route.abort()
  if(!configured&&u.pathname==='/cloudconfig.js')return route.fulfill({contentType:'application/javascript',body:"const cloudConfig={url:'',publishableKey:''}"})
  if(configured&&u.pathname==='/cloudconfig.js')return route.fulfill({contentType:'application/javascript',body:"const cloudConfig={url:'https://mock.supabase.co',publishableKey:'sb_publishable_test'}"})
  return route.fulfill({path:path.join(process.cwd(),u.pathname)})
 })
 await p.goto('https://closeta.test/index.html')
 await p.waitForSelector('#cloudBadge')
 await p.click('#cloudBadge')
 await p.getByText(/尚未连接 Supabase/).waitFor()
 configured=true
 await p.reload()
 await p.waitForSelector('#cloudBadge')
 await p.evaluate(()=>{
  if(typeof supabase.createClient!=='function')throw Error('SDK')
  window.mock={row:null,images:new Map(),offline:false}
  closetTransport=()=>({
    listen:()=>()=>{},read:async()=>{if(mock.offline)throw Error();return mock.row},
    write:async(r,rev)=>{if((mock.row?.revision||0)!==rev)return false;mock.row=r;return true},
    put:async(id,bytes)=>mock.images.set(id,bytes),get:async id=>mock.images.get(id),remove:async()=>{}
   })
  Cloud.show()
 })
 const fill=(name,val)=>p.fill('dialog [name="'+name+'"]',val)
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 const login='example password 123'
 await p.getByText(/仅限受邀账号/).waitFor()
 assert.equal(await p.getByText('注册账号').count(),0)
 await click('忘记密码');await fill('mail','test@example.org');await click('发送重置邮件')
 await p.getByText(/如果该邮箱已注册/).waitFor()
 await fill('password',login);await click('登录')
 const pass='correct horse test'
 await fill('secret',pass);await fill('again',pass)
 await p.selectOption('[name=source]','local');await click('生成恢复码')
 const recovery=await p.innerText('.recovery')
 await p.check('dialog input[type=checkbox]');await click('启用加密同步')
 await p.waitForFunction(()=>mock.row?.revision===1)
 assert.equal(await p.evaluate(async({pass,recovery})=>{
  const owner='https://mock.supabase.co/tester',v=ClosetVault,r=mock.row
  const key=await v.unlock(owner,r.envelope,recovery,true)
  const m=await v.open(key,r.ciphertext,owner+'/v/1')
  const d=await v.unpack(key,owner,m,id=>mock.images.get(id))
  if(!d.items.length||d.items[0].pic!==state.items[0].pic)throw Error('restore')
  for(const result of await Promise.allSettled([v.unlock(owner,r.envelope,'wrong'),v.unlock(owner+'b',r.envelope,recovery,true),v.open(key,r.ciphertext,owner+'/v/2')])){
   if(result.status==='fulfilled')throw Error('authentication')
  }
  await v.unlock(owner,r.envelope,pass)
  mock.offline=true
  state.items[0].name='private-test'
  validateWardrobe(state);persist()
  return !JSON.stringify(r).includes(pass)
 },{pass,recovery}),true)
 await p.waitForFunction(async()=>!!await queueRecord('pending/https://mock.supabase.co/tester'))
 await p.evaluate(async()=>{
  const record=await queueRecord('pending/https://mock.supabase.co/tester')
  if(JSON.stringify(record).includes('private-test'))throw Error('plaintext')
  if((await queueRecord('data'))?.items[0]?.name==='private-test')throw Error('guest')
  mock.offline=false
  mock.row={...mock.row,revision:2,ciphertext:await ClosetVault.seal(
   await ClosetVault.unlock('https://mock.supabase.co/tester',record.envelope,'correct horse test'),
   {doc:{items:[],looks:[],cats:[],body:copy(defaults)},index:{}},'https://mock.supabase.co/tester/v/2')}
  await Cloud.sync()
 })
 await p.getByText('存在版本冲突',{exact:true}).first().waitFor()
 p.once('dialog',d=>d.accept())
 await click('采用云端版本')
 await p.waitForFunction(()=>state.items.length===0)
 assert.equal(await p.evaluate(()=>queueRecord('pending/https://mock.supabase.co/tester')),undefined)
 const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
 const token=[encode({alg:'HS256'}),encode({sub:'tester',exp:Math.floor(Date.now()/1000)+3600}),'dGVzdA'].join('.')
 await p.goto('https://closeta.test/index.html?test=1#type=recovery&access_token='+token+'&refresh_token=refresh')
 await fill('password',login);await fill('repeat',login);await click('保存新密码')
 await p.getByText(/密码已更新/).waitFor()
 await p.waitForSelector('#cloudBadge')
 assert.equal(new URL(p.url()).hash,'')
 assert.deepEqual(errors,[])
 console.log('Cloud UI, recovery, image round-trip, isolation, queue and conflict passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

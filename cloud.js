// Auth sessions and unlocked vault keys live only for the lifetime of this tab.
const Cloud=(()=>{
 const {url,publishableKey}=cloudConfig
 const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(publishableKey)
 let client,user,session,release,unsubscribe,poll,email='',owner='',creating
 let busy=false
 function status(message){
  const badge=$('#cloudBadge')
  if(badge){badge.textContent=message;badge.title=message}
  if($('#cloudState'))$('#cloudState').textContent=message
 }
 function menu(){
  return btn('<span id="cloudBadge">'+esc(session?.status||'云同步')+'</span>','Cloud.show()','cloudBadge','管理云同步')
 }
 function error(text){
  const el=$('#cloudError')
  if(el)el.textContent=text
  else alert(text)
 }
 const warning='<p class="muted">登录仅用于验证身份。加密口令不会发送给 Supabase。请在可信设备上使用，离开共享设备前退出。</p>'
 function view(title,html,submit){
  pop(title,html+'<p class="danger" id="cloudError" role="alert"></p>')
  const f=modal.querySelector('form')
  if(f&&submit)f.onsubmit=e=>{e.preventDefault();run(()=>submit(f.elements))}
 }
 async function run(task){
  if(busy)return
  busy=true
  const controls=Array.from(modal.querySelectorAll('button')).filter(b=>!b.disabled)
  const block=e=>e.preventDefault()
  modal.addEventListener('cancel',block)
  controls.forEach(b=>b.disabled=true)
  if($('#cloudError'))$('#cloudError').textContent=''
  try{await task()}catch(e){
   error(e.friendly||'操作失败。请检查网络、项目配置和访问权限。原衣橱已保留。')
  }finally{
   controls.forEach(b=>b.disabled=false);modal.removeEventListener('cancel',block);busy=false
  }
 }
 function fail(text){throw Object.assign(Error(text),{friendly:text})}
 const action=(text,fn,cls='outline')=>btn(text,'Cloud.'+fn,cls)
 const emailField=()=>field('邮箱','mail',email,'email','autocomplete="email" required')
 const secretField=(title='衣橱加密口令')=>field(title,'secret','','password','autocomplete="off" required')
 const submitButton=text=>'<button class="primary">'+text+'</button>'
 function show(){
  if(!configured)return view('云端同步','<p>此版本尚未连接 Supabase。你的衣橱继续保存在当前浏览器，未上传任何数据。</p>'+btn('本地备份与恢复','settings()','outline'))
  if(!window.isSecureContext||!crypto.subtle||!navigator.locks)return view('云端同步','请通过 HTTPS 或本机 localhost，用支持 Web Crypto 和 Web Locks 的新版浏览器访问。')
  if(session)return dashboard()
  if(creating)return recoveryView()
  if(user)return run(prepare)
  account('login')
 }
 const redirectTo=location.origin+location.pathname.replace(/index\.html$/,'')
 function auth(){
  client??=supabase.createClient(url,publishableKey,{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:true}})
  return client.auth
 }
 function account(mode,message=''){
  const forgot=mode==='forgot',reset=mode==='reset',newPass=reset
  const title={login:'连接云衣橱',forgot:'忘记登录密码',reset:'重设登录密码'}[mode]
  const label={login:'登录',forgot:'发送重置邮件',reset:'保存新密码'}[mode]
  const password=field(newPass?'新登录密码（至少 12 个字符）':'登录密码','password','','password',
   newPass?'required minlength="12" autocomplete="new-password"':'required autocomplete="current-password"')
  const again=field('确认登录密码','repeat','','password','required autocomplete="new-password"')
  const links=mode==='login'?action('忘记密码',"account('forgot')"):
   reset?action('取消并退出','logout()'):action('返回登录','show()')
  view(title,'<p role="status">'+esc(message||(forgot?'收不到重置邮件时，请联系管理员。':reset?'':'云同步仅限受邀账号。没有账号也可继续使用本地衣橱。'))+'</p><form class="cloudForm">'+
   (reset?'':emailField())+(forgot?'':password)+(newPass?again:'')+submitButton(label)+
   '</form><div class="wrap">'+links+'</div><p class="muted">'+
   (forgot||reset?'重设登录密码不会重置衣橱加密口令。':'登录密码和衣橱加密口令请分别设置。刷新后需重新登录。')+'</p>'+warning,async f=>{
   if(!reset)email=f.mail.value.trim()
   if(forgot){
    const result=await auth().resetPasswordForEmail(email,{redirectTo})
    if(result.error)fail('发送失败，请检查邮件配置或稍后重试。')
    return account('login','如果该邮箱已注册，请查收重置邮件并点击邮件中的链接。')
   }
   const password=f.password.value
   if(newPass&&password!==f.repeat.value)fail('两次输入的登录密码不一致。')
   if(reset){
    const result=await auth().updateUser({password})
    if(result.error)fail('重设失败，请换一个强密码或重新申请链接。')
    await auth().signOut({scope:'local'}).catch(()=>{})
    return account('login','密码已更新，请重新登录。')
   }
   const {data,error}=await auth().signInWithPassword({email,password})
   if(error){
    if(error.status===429)fail('请求过于频繁，请稍后再试。')
    fail('邮箱或密码错误，或邮箱尚未确认。')
   }
   if(!data.session||!data.user)fail('未能建立登录会话，请重试。')
   user=data.user;owner=url+'/'+user.id
   await prepare()
  })
 }
 // Consume email fragments before rendering. Never auto-open a vault from a link.
 function emailReturn(){
  const hash=new URLSearchParams(location.hash.slice(1))
  if(!hash.has('access_token')&&!hash.has('error'))return
  history.replaceState(null,'',location.pathname+location.search)
  if(!configured)return
  return ()=>{
   if(hash.has('error'))return account('login','邮件链接已失效，请重新申请。')
   if(hash.get('type')!=='recovery')return account('login','邮箱确认已返回，请使用登录密码登录。')
   view('验证重置链接','请稍候…')
   run(async()=>{
    const {data,error}=await auth().setSession({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token')})
    if(error||!data.session)return account('forgot','链接已失效，请重新申请。')
    email=data.session.user.email
    account('reset','正在为 '+email+' 修改登录密码。')
   })
  }
 }
 function acquire(){
  if(release)return
  return new Promise((resolve,reject)=>{
   navigator.locks.request('closeta/'+owner,{ifAvailable:true},lock=>{
    if(!lock)return reject({friendly:'同一账号已在另一个标签页打开，请先关闭该页面。'})
    return new Promise(done=>{release=done;resolve()})
   }).catch(reject)
  })
 }
 async function prepare(){
  view('读取云衣橱',action('重试','show()')+' '+action('退出登录','logout()'))
  const transport=closetTransport(client,user.id)
  const [row,pending]=await Promise.all([transport.read(),queueRecord('pending/'+owner)])
  if(row||pending)return unlockView(transport,row,pending,false)
  view('创建加密衣橱',`<p>${esc(user.email)} · 本机 ${state.items.length} 件单品，${state.looks.length} 套搭配</p>
  <form class="cloudForm">${secretField('设置独立加密口令（至少 12 个字符）')}${field('再次输入口令','again','','password','required autocomplete="off"')}
  <label>初始内容<select name="source"><option value="empty">从空衣橱开始</option><option value="local">复制本地全部数据（含示例、身材和照片）</option></select></label>
  ${submitButton('生成恢复码')}</form>${action('退出登录','logout()')}${warning}`,async f=>{
   if(f.secret.value.length<12||f.secret.value!==f.again.value)fail('请使用至少 12 个字符，并确保两次输入相同。')
   creating={...await ClosetVault.create(owner,f.secret.value),source:f.source.value}
   recoveryView()
  })
 }
 function recoveryView(){
  view('保存恢复码',`<p>请把恢复码保存到密码管理器。丢失口令和恢复码将无法解密。不要发给任何人。</p><code class="recovery">${esc(creating.recovery)}</code>
  <form class="cloudForm"><label><input type="checkbox" required> 我已安全保存恢复码，确认${creating.source==='local'?'复制并上传当前本地衣橱':'创建空的云衣橱'}。</label>${submitButton('启用加密同步')}</form>${action('取消并退出','logout()')}`,async()=>{
   await acquire()
   const transport=closetTransport(client,user.id)
   if(await transport.read('revision')||await queueRecord('pending/'+owner)){creating=null;await prepare();return}
   const doc=creating.source==='local'?structuredClone(state):{items:[],looks:[],body:copy(defaults),cats:[...cats],demoDetails:true}
   const s=makeSession(transport,creating.key,creating.envelope,0)
   creating=null
   start(s,doc,transport,true)
  })
 }
 function unlockView(transport,row,pending,recover){
  view('解锁云衣橱',`<p>${esc(user.email)} · ${pending?'本机有待上传的加密记录':'打开已有云端数据'}</p>
  <form class="cloudForm">${secretField(recover?'恢复码':'衣橱加密口令')}${submitButton('解锁')}</form><div class="wrap">${action(recover?'使用口令':'使用恢复码','other()')}${action('退出登录','logout()')}</div>
  <p class="muted">本地访客衣橱独立保留，不自动合并。未保存的搭配草稿会关闭。</p>`,async f=>{
   await acquire()
   const envelope=pending?.envelope||row.envelope
   let key
   try{key=await ClosetVault.unlock(owner,envelope,f.secret.value,recover)}
   catch{fail('解锁失败，请确认账号、口令或恢复码。')}
   const s=makeSession(transport,key,envelope,row?.revision||0)
   let doc
   if(pending)doc=await s.resume(pending)
   else{
    const incoming=await s.fetchData(row)
    doc=incoming.doc;s.setIndex(incoming.index)
   }
   start(s,doc,transport,false)
  })
  api.other=()=>unlockView(transport,row,pending,!recover)
 }
 function makeSession(transport,key,envelope,revision){
  return wardrobeSession({owner,key,envelope,transport,revision,notify:status,accept:activate,
   canPull:()=>!document.querySelector('dialog[open]')&&page!==2&&!draft.layers.length&&!single,
   validate:async doc=>{validateWardrobe(doc);await prepareItems(doc)}
  })
 }
 function activate(doc){
  state=doc;defaultHose=state.hose||null;defaultHair=state.hair||null;defaultShirt=state.shirt||null
  previous=null;single='';draft=fresh();sel=-1;undo=[];redo=[];category='全部';filter={}
  window.cut=window.tracePic=window.frontPic=window.restorePic=undefined
  go(page===2?1:page)
 }
 function start(s,doc,transport,create){
  session=s;activate(doc)
  if(create)s.save(doc)
  unsubscribe=transport.listen(()=>s.sync())
  poll=setInterval(()=>{if(!document.hidden)s.sync()},60000)
  s.sync()
 }
 function dashboard(){
  const s=session
  view('加密云衣橱',`<p>${esc(user.email)}</p><div class="panel"><b id="cloudState">${esc(s.status)}</b> · 本机第 ${s.revision} 版</div>
  <div class="wrap">${action('立即同步','sync()','primary')}${btn('导出明文备份','backup()')}</div>
  ${(s.conflict||s.status==='有云端更新')?`<hr><p>请先备份需要保留的内容。切换版本会关闭未保存的草稿。</p><div class="wrap">${action('采用云端版本','resolve(false)')}${s.conflict&&s.dirty?action('保留本机版本','resolve(true)'):''}</div>`:''}
  <p class="muted">仅自动同步已保存的修改。离线更改加密暂存在本机。退出后需重新联网登录并解锁。JSON 备份未加密。</p>
  ${action('退出并返回本地衣橱','logout()')}`)
 }
 async function logout(){
  if(session&&!session.stored)return error('正在暂存或暂存失败。请先同步或导出备份。')
  if(session?.dirty&&!confirm('还有未上传数据。退出后保留加密队列，下次使用同一账号登录时继续。'))return
  clearInterval(poll);unsubscribe?.()
  if(session)await session.stop()
  if(client&&navigator.onLine){
   await Promise.race([client.auth.signOut({scope:'local'}).catch(()=>{}),new Promise(done=>setTimeout(done,2500))])
  }
  release?.()
  location.reload()
 }
 const api={
  show,menu,account,onReady:emailReturn(),logout:()=>run(logout),get active(){return !!session},
  save:doc=>session.save(doc),
  sync:()=>run(async()=>{await session.sync();dashboard()}),
  resolve:local=>run(async()=>{
   if(!local&&!confirm('采用云端衣橱并放弃本机未同步修改和草稿？'))return
   await session.resolve(local);dashboard()
  })
 }
 window.addEventListener('online',()=>session?.sync())
 window.addEventListener('focus',()=>session?.sync())
 window.addEventListener('beforeunload',e=>{if(session&&!session.stored){e.preventDefault();e.returnValue=''}})
 return api
})()

const $=q=>document.querySelector(q),main=$('main'),modal=$('dialog'),copy=o=>JSON.parse(JSON.stringify(o)),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const money=n=>n===''?'未记录':'¥'+(+n).toLocaleString('zh-CN',{maximumFractionDigits:2}),sum=(a,k='paid')=>a.reduce((s,i)=>s+(+i[k]||0),0)
const paths={search:'M16 16l6 6 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',heart:'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',user:'M4 22a8 8 0 0 1 16 0 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',plus:'M12 3v18M3 12h18',close:'M4 4l16 16M20 4 4 20',home:'M2 11 12 2l10 9M5 9v12h14V9',closet:'M10 6a2 2 0 1 1 2 2v3L2 17v2h20v-2l-10-6',book:'M3 3h18v18H3ZM9 3v18',chart:'M4 20V9m8 11V3m8 17v-7',studio:'M3 3h7v7H3ZM14 14h7v7h-7ZM17 3v7m-3-3h7M3 17h7m-3-3v7',right:'M1 12h22m-6-5 6 5-6 5',left:'M23 12H1m6-5-6 5 6 5'}
const icon=(k,on=false)=>`<svg viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const btn=(txt,fn,c='',title='')=>`<button type="button" class="${c}" onclick="${esc(fn)}" title="${esc(title)}">${txt}</button>`
const options=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
const field=(label,key,v='',type='text',attrs='')=>`<label>${label}<input name="${key}" type="${type}" value="${esc(v)}" ${attrs} ${type==='number'?'min="0" step="0.01"':''}></label>`
const select=(label,key,list,v)=>`<label>${label}<select name="${key}">${options(list,v)}</select></label>`
const head=(en,cn)=>`<div class="heading"><small>PERSONAL COLLECTION</small><h2>${en}</h2><p>${cn}</p></div>`
function pop(title,html){modal.innerHTML=btn(icon('close'),'modal.close()','close','关闭')+'<h2>'+esc(title)+'</h2>'+html;modal.showModal();modal.scrollTop=0}
let timer
function note(t){$('output').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('output').textContent='',2600)}
const cats=['上装','下装','连衣裙','外套','鞋履','包袋','配饰'],names=['首页','我的衣橱','搭配室','套装集','衣橱洞察'],defaults=[165,95,38,26,35,24,0.75]
let db,state,page=0,slide=0,filter={},category='全部'
const item=id=>state.items.find(i=>i.id===id)
function persist(){if(Cloud.active){Cloud.save(state);return}let tx=db.transaction('store','readwrite');tx.objectStore('store').put(state,'data');tx.onabort=()=>alert('保存失败，请检查设备可用空间并导出备份')}
function go(n,keep=false){
if(single&&n!==2)leavePosition();modal.close();page=n;if(!keep){filter={};category='全部';window.scrollTo(0,0)}
let nav=mobile=>names.map((x,i)=>btn((mobile?icon(['home','closet','studio','book','chart'][i]):'')+x,'go('+i+')',i===page?'active':'')).join('')
$('header').innerHTML=btn('CLOSET<i>A</i>','go(0)','logo')+'<nav>'+nav(false)+'</nav><div class="actions">'+btn(icon('search'),'go(1);$("#search").focus()','','搜索')+btn(icon('heart'),'go(1);filter.fav=true;wardrobe()','','我的收藏')+Cloud.menu()+btn(icon('user'),'settings()','','身材与设置')+'</div>'
$('#mobile').innerHTML=nav(true);[home,wardrobe,studio,looks,insights][n]()
}
function home(){
let s=[['MY PERSONAL COLLECTION','My Own<br>Wardrobe.','进入衣橱',1],['STYLE STUDIO','Create<br>Your Style.','开始搭配',2],['THE LOOKBOOK','Everyday<br>Looks.','我的套装',3]][slide]
main.innerHTML=`<div class="hero"><img class="cover" src="${state.cover||'cover.png'}" style="object-position:${[36,8,72][slide]}% center;filter:${['none','grayscale(1)','sepia(.28)'][slide]}" alt="衣橱封面"><div class="rail">CLOSET A　 —　 STYLE JOURNAL</div><div class="copy"><div class="eyebrow">${s[0]}</div><h1>${s[1]}</h1>${btn(s[2]+icon('right'),'go('+s[3]+')','primary')}</div><div class="count">0${slide+1}<span> / 03</span></div><div class="row pager">${btn(icon('left'),'slide=(slide+2)%3;home()','','上一页')+btn(icon('right'),'slide=(slide+1)%3;home()','','下一页')}</div></div>
<div class="section">${head('Recently Added','最近新增')}<div class="between homebar">${tabs()}${addBtn()}</div><div class="grid" id="cards"></div><div class="center">${btn('查看全部衣物 →','go(1)','outline')}</div>
<div class="summary">${stats([[state.items.length,'衣橱单品'],[state.looks.length,'保存套装'],[state.items.filter(i=>i.fav).length,'收藏单品'],[money(sum(eligible())),'累计消费']])}</div>
${state.looks.length?head('The Lookbook','我的套装')+lookGrid(state.looks.slice(0,4)):''}${demoText()}</div>`;cards()
}
const demoText=()=>state.items.some(i=>i.demo)?'<div class="center muted">示例品牌、穿搭及消费记录为虚构演示　'+btn('管理示例数据','settings()')+'</div>':''
const addBtn=()=>btn(icon('plus')+'添加衣物','edit()','primary')
function tabs(){return '<div class="tabs">'+['全部',...state.cats].map((x,i)=>btn(esc(x),`category=${i?'state.cats['+(i-1)+']':"'全部'"};document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b===this));cards()`,category===x?'active':'')).join('')+'</div>'}
function wardrobe(){main.innerHTML=`<div class="section">${head('My Wardrobe','我的衣橱')}<div class="between"><input type="search" id="search" style="width:42%" placeholder="搜索名称、品牌或标签" value="${esc(filter.q)}" oninput="filter.q=this.value;cards()"><div class="row">${btn(filter.fav?'已收藏 ♥':'收藏','filter.fav=!filter.fav;wardrobe()')+btn('筛选与排序','filters()')+addBtn()}</div></div><br>${tabs()}<div id="cards" class="grid"></div>${demoText()}</div>`;cards()}
function filters(){pop('筛选与排序',`<form class="fields">${field('最低实付','min',filter.min,'number')+field('最高实付','max',filter.max,'number')+field('季节','season',filter.season)+select('排序','sort',['最近添加','实付从高到低','实付从低到高','最近购买'],filter.sort)}${btn('重置','go(1)','outline')}<button class="primary">应用筛选</button></form>`);$('dialog form').onsubmit=e=>{e.preventDefault();Object.assign(filter,Object.fromEntries(new FormData(e.target)));modal.close();cards()}}
function match(i,q){return [i.name,i.brand,i.tags,i.color,...(i.accents||[]),i.sub].join(' ').toLowerCase().includes((q||'').toLowerCase())}
function cardTags(i,looks){
 const clean=t=>String(t??'').trim().replace(/^[#＃]+/,'').trim()
 const tags=[],brand=clean(i.brand)
 if(brand)tags.push('<span class="brandTag">#'+esc(brand)+'</span>')
 const names=new Set([brand])
 for(const look of looks){
  const name=clean(look.name)
  if(!name)continue
  names.add(name)
  tags.push(btn('#'+esc(name),"event.stopPropagation();openLook('"+look.id+"')",'outfitTag','查看套装 · '+name))
 }
 for(const name of splitTags(i.tags).map(clean)){
  if(!name||names.has(name))continue
  names.add(name)
  tags.push('<span>#'+esc(name)+'</span>')
 }
 return tags.length?'<div class="itemTags">'+tags.join(' ')+'</div>':''
}
function cards(){
const byItem=new Map()
for(const look of state.looks){
 for(const id of new Set(look.layers.map(x=>x.id))){
  if(!byItem.has(id))byItem.set(id,[])
  byItem.get(id).push(look)
 }
}
let f=filter,a=state.items.filter(i=>(category==='全部'||i.cat===category)&&match(i,f.q)&&(!f.fav||i.fav)&&(!f.min||+i.paid>=+f.min)&&(!f.max||+i.paid<=+f.max)&&(i.season||'').includes(f.season||''))
if(f.sort==='最近购买')a.sort((x,y)=>y.date.localeCompare(x.date));else if(f.sort?.includes('实付'))a.sort((x,y)=>(x.paid-y.paid)*(f.sort.endsWith('低')?1:-1))
$('#cards').innerHTML=a.slice(0,page?Infinity:8).map(i=>{
let tag=i.role==='赠品'||i.deal?.includes('他人赠礼')?'GIFT':i.paid!==''&&+i.orig>+i.paid?'SALE':i.order?'SET':'NEW'
return `<article onclick="detail('${i.id}')"><div class="photo"><img src="${i.pic}" alt="${esc(i.name)}"><span class="badge ${tag==='SALE'?'sale':''}">${tag}</span>${btn(icon('heart',i.fav),`event.stopPropagation();item('${i.id}').fav=!item('${i.id}').fav;persist();cards()`,'heart','收藏')}</div><p class="itemName"><span>${esc(i.name)}</span> ${i.size?'<span class="itemSize">'+esc(i.size)+'</span>':''}${colorDots(i)}</p>${cardTags(i,byItem.get(i.id)||[])}${price(i)}</article>`}).join('')||'<div class="empty">没有符合条件的单品　'+btn('添加衣物','edit()','outline')+'</div>'
}
const price=i=>money(i.paid)+(i.orig&&+i.orig!==+i.paid?'<del>'+money(i.orig)+'</del>':'')
function detail(id){
let i=item(id),links=state.looks.filter(l=>l.layers.some(x=>x.id===id))
pop(i.name,`<img class="preview" src="${i.pic}">${i.pos?'<p class="muted">单品档案 · 宽高比 '+(i.pos.w/i.pos.h).toFixed(3)+' · 中心在腰线'+(i.pos.dy<0?'上':'下')+Math.abs(i.pos.dy/3).toFixed(1)+' cm</p>':''}${colorDots(i,true)}<h3>${price(i)}　${discount(i)}</h3><div class="muted">${[i.demo?'示例':'',i.cat,i.sub,i.brand,i.size,i.season,i.tags,i.status].filter(Boolean).map(esc).join(' · ')}</div><p>${[i.date,i.channel,i.shop,i.deal,i.order,i.role,i.memo].filter(Boolean).map(esc).join('　')}</p><div class="wrap">${btn('加入搭配',`go(2);addLayer('${id}')`,'primary')+btn('调整上身位置',`positionItem('${id}')`,'outline')+btn('编辑',`edit('${id}')`)+btn('删除',`removeItem('${id}')`,'danger')}</div>${links.length?'<hr>关联套装　'+links.map(l=>btn(esc(l.name),`openLook('${l.id}')`,'chip')).join(' '):''}`)
}
function removeItem(id){if(state.looks.some(l=>l.layers.some(x=>x.id===id)))return alert('请先从关联套装中移除此单品，或将状态改为已淘汰。');if(confirm('删除这件衣物及购买记录？')){state.items=state.items.filter(i=>i.id!==id);draft.layers=draft.layers.filter(x=>x.id!==id);sel=-1;undo=[];redo=[];persist();go(page,true)}}
const discount=i=>+i.orig>0&&i.paid!==''&&+i.paid<+i.orig?`${(10*i.paid/i.orig).toFixed(1)} 折 · 省 ${money(i.orig-i.paid)}`:''
const deals=['原价购买','直接折扣','满减','优惠券','买赠','多件优惠','组合购买','会员优惠','积分抵扣','清仓特卖','他人赠礼']
function edit(id){
let i=item(id)||{date:today()},pic=i.pic,raw=i.raw||pic,closed=i.closed||pic,opening=i.opening
pop(id?'编辑衣物':'添加衣物',`<form><div class="fields"><img class="preview" id="prev" ${pic?'src="'+pic+'"':''} alt="请上传单品图片"><div><label>单品图片 *<input id="upload" type="file" accept="image/*"></label><p class="muted">处理会逐步叠加，恢复原图可清除全部处理。</p>${btn('去除浅色背景','cut()','chip')} ${btn('描点抠图','tracePic()','chip')+' '+btn('中间挡板','frontPic()','chip')+' '+btn('恢复原图','restorePic()','chip')}</div>
${field('名称 *','name',i.name,'text','required')+select('分类','cat',state.cats,i.cat)+[['品牌','brand'],['二级分类','sub'],['尺码','size'],['适用季节','season']].map(([t,k])=>field(t,k,i[k])).join('')}
<div id="colorEditor" class="wide"></div>${tagBox(i.tags,"自定义标签")}<h3 class="wide">购买信息</h3>${field('原价 ¥','orig',i.orig,'number')+field('实付 ¥','paid',i.paid,'number')}<div class="wide">常用折扣<div id="rates" class="tools"></div></div><div class="wide" id="saving">${discount(i)}</div>
${field('购买日期','date',i.date,'date')+select('状态','status',['正常使用','闲置','已转卖','已赠送','已淘汰','已退货'],i.status)}
<div class="wide">折扣类型 · 可多选<div class="wrap">${deals.map(d=>`<label><input type="checkbox" value="${d}" ${i.deal?.split('、').includes(d)?'checked':''}>${d}</label>`).join('')}</div></div>
${field('其他优惠','extra',i.extra)+field('渠道','channel',i.channel)+field('店铺','shop',i.shop)+field('关联订单号','order',i.order)+select('购买角色','role',['普通单品','主商品','赠品'],i.role)+field('备注','memo',i.memo)}
<p class="wide muted">同一订单填写相同订单号，按件填写分摊实付。赠品实付为 0。可在设置中重新分摊。</p><button class="wide primary">保存衣物</button></div></form>`)
let form=$('dialog form'),show=p=>{closed=p;opening=null;$('#prev').src=pic=p}
window.frontPic=()=>closed?frontEditor(closed,opening,(v,out)=>{opening=v;$('#prev').src=pic=out}):alert('请先上传图片')
const saveColors=editColors(i);setupTags();setupRates(form);window.tracePic=()=>closed?tracePhoto(closed,show):alert('请先上传图片')
window.cut=async()=>{
 if(!closed)return alert('请先上传图片')
 const controls=[...form.querySelectorAll('button')];controls.forEach(b=>b.disabled=true)
 try{show(process(await loadImage(closed),true))}finally{controls.forEach(b=>b.disabled=false)}
}
window.restorePic=()=>{if(raw)show(raw)}
$('#upload').onchange=async e=>{if(e.target.files[0]){form.querySelector('.primary').disabled=true;try{show(raw=await readPic(e.target.files[0]))}catch{alert('无法读取图片，请选择 JPG 或 PNG')}finally{form.querySelector('.primary').disabled=false}}}
form.oninput=e=>{if(e.target.type==='checkbox'&&e.target.checked)form.querySelectorAll('[type=checkbox]').forEach(c=>{if(c!==e.target&&(c.value===deals[0]||e.target.value===deals[0]))c.checked=false});$('#saving').textContent=discount(Object.fromEntries(new FormData(form)))}
form.onsubmit=async e=>{e.preventDefault();if(!pic)return alert('请先上传图片');let data=Object.fromEntries(new FormData(form));if(!data.name.trim())return alert('请填写名称');data.deal=[...form.querySelectorAll(':checked[type=checkbox]')].map(c=>c.value).concat(data.extra).filter(Boolean).join('、');const img=await loadImage(closed||pic),ratio=img.naturalWidth/img.naturalHeight
if(i.pos){
 if(i.ratio!==ratio&&!i.pos.free)fitRatio(i.pos,ratio)
 if(JSON.stringify(i.opening)!==JSON.stringify(opening))i.pos.opening=opening
}
Object.assign(i,data,saveColors(),{ratio,pic,raw,closed:opening?closed:null,opening,id:id||uid(),demo:false});if(!id)state.items.unshift(i);persist();go(1);note('衣物已保存')}
}
function splitTags(value){
 return String(value||'').split(/[,，、;；#\n]+/).map(s=>s.trim()).filter(Boolean)
}
function tagBox(value,title){
 return `<div class="wide" id="tagBox"><label>${title}<input type="hidden" name="tags" value="${esc(value)}"><div class="row"><input id="tagText" placeholder="输入标签，回车或逗号分隔"><button type="button" class="outline">添加</button></div></label><div class="tools chosenTags"></div><div class="tools suggestions"></div></div>`
}
function setupTags(){
 const box=$('#tagBox'),input=$('#tagText'),hidden=box.querySelector('[name=tags]')
 const chosen=new Set(splitTags(hidden.value))
 const brand=input.form.elements.brand
 if(brand)brand.addEventListener('input',render)
 const choices=new Set([...state.items,...state.looks].flatMap(i=>splitTags(i.tags)))
 function render(){
  hidden.value=[...chosen].join('、')
  for(const [selector,values,active] of [['.chosenTags',[...chosen],true],['.suggestions',[...choices].filter(t=>!chosen.has(t)).slice(0,12),false]]){
   const group=box.querySelector(selector)
   group.replaceChildren()
   const auto=brand?.value.trim().replace(/^[#＃]+/,'')
   if(auto&&active){
    const tag=document.createElement('span')
    tag.className='autoBrand';tag.textContent='#'+auto;tag.title='自动关联品牌'
    group.append(tag)
   }
   for(const tag of values){
    if(tag===auto)continue
    const b=document.createElement('button')
    b.type='button';b.textContent=active?tag+' ×':'+ '+tag
    b.classList.toggle('active',active)
    b.onclick=()=>{active?chosen.delete(tag):chosen.add(tag);render()}
    group.append(b)
   }
  }
 }
 function add(){for(const t of splitTags(input.value)){chosen.add(t);choices.add(t)}input.value='';render()}
 box.querySelector('button').onclick=add
 input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();add()}}
 input.oninput=e=>{if(!e.isComposing&&/[,，、;；]$/.test(input.value))add()}
 input.form.addEventListener('submit',add,true)
 render()
}
function setupRates(form){
 const {orig,paid,role}=form.elements,buttons=$('#rates')
 const [full,direct]=form.querySelectorAll('[type=checkbox]')
 let rate=null
 function highlight(){for(const b of buttons.children)b.classList.toggle('active',+b.dataset.rate===rate)}
 function calculate(){
  if(rate===null)return
  paid.value=orig.value===''?'':(Math.round(Math.round(Number(orig.value)*100)*rate/100)/100).toFixed(2)
 }
 for(const n of [100,95,90,85,80,75,70,65,60,50,40,30,20,10]){
  const b=document.createElement('button')
  b.type='button';b.dataset.rate=n;b.textContent=n===100?'原价':n/10+' 折'
  b.onclick=()=>{
   if(role.value==='赠品')return alert('赠品实付为零，请先更改购买角色')
   rate=n;highlight();calculate()
   const check=n===100?full:direct
   check.checked=true;check.dispatchEvent(new Event('input',{bubbles:true}))
   if(!orig.value)orig.focus()
  }
  buttons.append(b)
 }
 form.addEventListener('input',e=>{
  if(e.target===orig)calculate()
  if(e.target===paid||e.target===role||((e.target===full||e.target===direct)&&!e.target.checked)){
   rate=null;highlight()
  }
  if(role.value==='赠品'){paid.value=0;paid.readOnly=true}
  else paid.readOnly=false
 },true)
 paid.readOnly=role.value==='赠品'
}
async function tracePhoto(raw,apply,mask=false,saved=null){
 const img=await loadImage(raw),dlg=document.createElement('dialog')
 dlg.className='trace'
 dlg.innerHTML='<div class="between"><h2>描点抠图</h2><button>取消</button></div><p>沿边缘点选，拖动调整。点选已有圆点可切换尖角，适合衣领和袖口。</p><div class="row"><label>自动曲线<input type="checkbox" checked></label><label style="flex:1">平滑度<input type="range" min="0" max="100" value="65"></label></div><canvas></canvas><div class="between"><button>撤销</button><button>重新描点</button><button class="primary">应用抠图</button></div>'
 if(mask){
  dlg.querySelector('h2').textContent='挡板描点'
  dlg.querySelector('p').textContent='沿要露出内搭的区域描点，红色部分将变透明。拖动微调，点按切换尖角。'
  dlg.querySelector('.primary').textContent='确认轮廓'
 }
 document.body.append(dlg);dlg.showModal()
 const [cancel,back,clear,done]=dlg.querySelectorAll('button')
 dlg.onclose=()=>dlg.remove();cancel.onclick=()=>dlg.close()
 const c=dlg.querySelector('canvas'),g=c.getContext('2d'),points=[],steps=[]
 c.width=img.width;c.height=img.height
 const future=[],forward=document.createElement('button')
 forward.textContent='重做';back.after(forward)
 dlg.step=next=>{if(drag<0&&strokeStart<0)(next?forward:back).click()}
 const [smooth,tension]=dlg.querySelectorAll('input')
 if(saved?.nodes){
  points.push(...saved.nodes.map(([x,y,k])=>[x*c.width/100,y*c.height/100,k]))
  smooth.checked=saved.smooth;tension.value=saved.tension;tension.disabled=!smooth.checked
 }
 const bar=document.createElement('div')
 bar.className='tools'
 bar.innerHTML='<button class="active">逐点描边</button><button>自由绘画</button><span class="muted">轻微防抖</span>'
 dlg.querySelector('p').before(bar)
 const hint=dlg.querySelector('p'),originalHint=hint.textContent
 let free=false,strokeStart=-1
 Array.from(bar.querySelectorAll('button')).forEach((b,n)=>b.onclick=()=>{
  free=!!n
  for(const button of bar.querySelectorAll('button'))button.classList.toggle('active',button===b)
  hint.textContent=free?'按住拖画，可分段接着画。自动闭合，切回逐点描边可微调。':originalHint
  paint()
 })
 smooth.onchange=()=>{tension.disabled=!smooth.checked;paint()}
 tension.oninput=paint
 function outline(ctx){
  ctx.beginPath()
  const n=points.length
  if(!n)return
  ctx.moveTo(points[0][0],points[0][1])
  for(let j=0;j<n;j++){
   const a=points[(j+n-1)%n],b=points[j],d=points[(j+1)%n],e=points[(j+2)%n]
   if(!smooth.checked||n<3){ctx.lineTo(d[0],d[1]);continue}
   // Keep a short segment from overshooting its neighbours.
   const dist=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1])
   function control(p,left,right,sign){
    const len=Math.min(dist(p,left),dist(p,right))*Number(tension.value)/200
    const k=p[2]?0:sign*len/(dist(left,right)||1)
    return [p[0]+(right[0]-left[0])*k,p[1]+(right[1]-left[1])*k]
   }
   ctx.bezierCurveTo(...control(b,a,d,1),...control(d,b,e,-1),d[0],d[1])
  }
  ctx.closePath()
 }
 function paint(){
  const scale=c.width/c.getBoundingClientRect().width
  g.clearRect(0,0,c.width,c.height);g.drawImage(img,0,0)
  if(points.length>=3){
   g.fillStyle=mask?'#da352566':'#0007';outline(g);if(!mask)g.rect(0,0,c.width,c.height);g.fill('evenodd')
  }
  outline(g);g.lineWidth=3*scale;g.strokeStyle='#111';g.stroke()
  g.lineWidth=1.5*scale;g.strokeStyle='white';g.stroke()
  if(!free)points.forEach(([x,y],i)=>{g.beginPath();if(points[i][2])g.rect(x-4*scale,y-4*scale,8*scale,8*scale);else g.arc(x,y,4*scale,0,Math.PI*2);g.fillStyle=i?'#181818':'#c64032';g.fill();g.stroke()})
  forward.disabled=!future.length;back.disabled=!steps.length;clear.disabled=!points.length;done.disabled=points.length<3
 }
 let drag=-1,existing=false,start
 function pos(e){
  const r=c.getBoundingClientRect()
  return [Math.max(0,Math.min(c.width,(e.clientX-r.left)*c.width/r.width)),Math.max(0,Math.min(c.height,(e.clientY-r.top)*c.height/r.height))]
 }
 c.onpointerdown=e=>{
  if(!e.isPrimary)return
  c.setPointerCapture(e.pointerId)
  const p=pos(e)
  future.length=0;steps.push(copy(points))
  if(free){
   strokeStart=points.length;points.push(p);paint();return
  }
  drag=points.findIndex(([x,y])=>Math.hypot(x-p[0],y-p[1])<9*c.width/c.getBoundingClientRect().width)
  existing=drag>=0;start=p
  if(drag<0)drag=points.push(p)-1
  paint()
 }
 function sample(e,last=false){
  const p=pos(e),a=points.at(-1),scale=c.width/c.getBoundingClientRect().width
  if(Math.hypot(p[0]-a[0],p[1]-a[1])<(last?1:4)*scale)return
  points.push(last?p:steadyPoint(a,p))
 }
 c.onpointermove=e=>{
 if(e.isPrimary&&strokeStart>=0){sample(e);paint();return}
 if(e.isPrimary&&drag>=0){const p=pos(e)
 if(Math.hypot(p[0]-start[0],p[1]-start[1])>3*c.width/c.getBoundingClientRect().width)existing=false
 if(!existing){points[drag]=[...p,points[drag][2]];paint()}}}
 c.onpointerup=e=>{if(!e.isPrimary)return;
 if(strokeStart>=0){
  sample(e,true)
  const startIndex=strokeStart
  strokeStart=-1
  const run=points.splice(startIndex)
  points.push(...simplifyStroke(run,c.width/c.getBoundingClientRect().width*1.4))
  paint();return
 }if(existing&&drag>=0){points[drag][2]=!points[drag][2];paint()}drag=-1}
 c.onpointercancel=()=>{drag=-1;strokeStart=-1;back.onclick()}
 forward.onclick=()=>{steps.push(copy(points));points.splice(0,points.length,...future.pop());paint()}
 back.onclick=()=>{future.push(copy(points));points.splice(0,points.length,...steps.pop());paint()}
 clear.onclick=()=>{future.length=0;steps.push(copy(points));points.length=0;paint()}
 done.onclick=()=>{
  if(mask){
   // Sample the same Béziers for CSS clipping and canvas export.
   const path=[],pct=(x,y)=>[100*x/c.width,100*y/c.height]
   let last
   const add=(x,y)=>{path.push(pct(x,y));last=[x,y]}
   outline({beginPath(){},closePath(){},moveTo:add,lineTo:add,bezierCurveTo(a,b,d,e,x,y){
    const [u,v]=last
    for(let j=1;j<=16;j++){
     const t=j/16,s=1-t
     add(s**3*u+3*s*s*t*a+3*s*t*t*d+t**3*x,s**3*v+3*s*s*t*b+3*s*t*t*e+t**3*y)
    }
   }})
   apply({nodes:points.map(([x,y,k])=>[...pct(x,y),!!k]),smooth:smooth.checked,tension:+tension.value,path})
   dlg.close();return
  }
  const out=document.createElement('canvas'),ctx=out.getContext('2d')
  out.width=c.width;out.height=c.height
  ctx.save();outline(ctx);ctx.clip('evenodd');ctx.drawImage(img,0,0);ctx.restore()
  const pixels=ctx.getImageData(0,0,c.width,c.height).data
  let l=c.width,r=-1,t=c.height,b=-1
  for(let j=3;j<pixels.length;j+=4){
   if(!pixels[j])continue
   const n=(j-3)/4,x=n%c.width,y=Math.floor(n/c.width)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  if(r<=l||b<=t)return alert('请圈出完整的衣物轮廓')
  const cropped=ctx.getImageData(l,t,r-l+1,b-t+1)
  out.width=cropped.width;out.height=cropped.height;ctx.putImageData(cropped,0,0)
  apply(out.toDataURL('image/png'));dlg.close()
 }
 paint()
}
// Normalized front opening shared by preview, styling and PNG export.
function frontShape(v){
 if(Array.isArray(v?.path)&&v.path.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return v.path
 if(!Array.isArray(v)||v.length!==5||!v.every(Number.isFinite))return []
 const [center,neck,waist,hem,depth]=v
 const left=[],right=[]
 for(let j=0;j<=40;j++){
  const y=j/40
  const width=y<.5?neck+(waist-neck)*Math.sin(y*Math.PI):waist+(hem-waist)*(1-Math.sin(y*Math.PI))
  left.push([center-width/2,y*depth])
  right.unshift([center+width/2,y*depth])
 }
 return left.concat(right)
}
function frontClip(v){
 const points=frontShape(v)
 if(!points.length)return 'none'
 const p=points.map(([x,y])=>x+'% '+y+'%')
 return 'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+p.join(',')+','+p[0]+',0 0)'
}
function frontPath(g,v,w,h){
 g.beginPath()
 frontShape(v).forEach(([x,y],n)=>n?g.lineTo(x*w/100,y*h/100):g.moveTo(x*w/100,y*h/100))
 g.closePath()
}
async function frontEditor(src,initial,apply){
 const img=await loadImage(src),dlg=document.createElement('dialog')
 const presets=[null,[50,24,0,0,65],[50,18,9,17,100],[50,28,19,34,100]]
 let v=initial?copy(initial):copy(presets[2])
 dlg.className='front'
 dlg.innerHTML='<div class="between"><h2>中间挡板</h2><button>取消</button></div><p class="muted">棋盘格区域将露出内搭。建议先完成外轮廓抠图。</p><div class="frontLayout"><canvas></canvas><div><div class="tools"></div><div class="frontParams"></div></div></div><button class="primary">应用挡板</button>'
 document.body.append(dlg);dlg.showModal()
 dlg.onclose=()=>dlg.remove()
 dlg.querySelector('button').onclick=()=>dlg.close()
 const c=dlg.querySelector('canvas'),g=c.getContext('2d')
 c.width=img.width;c.height=img.height
 function paint(){
  g.clearRect(0,0,c.width,c.height);g.drawImage(img,0,0)
  if(v){g.save();g.globalCompositeOperation='destination-out';frontPath(g,v,c.width,c.height);g.fill();g.restore()}
 }
 const before=[],after=[]
 function remember(){before.push(copy(v));after.length=0}
 dlg.step=next=>{
  const from=next?after:before,to=next?before:after
  if(from.length){to.push(copy(v));v=from.pop();controls()}
 }
 function controls(){
  const params=dlg.querySelector('.frontParams')
  params.innerHTML=v?.nodes?'自定义开口 · '+v.nodes.length+' 个描点':v?['中心位置','领口宽度','中段宽度','下摆宽度','开口长度'].map((label,n)=>'<label>'+label+' <span>'+v[n]+'%</span><input type="range" min="'+[30,0,0,0,10][n]+'" max="'+[70,60,60,60,100][n]+'" value="'+v[n]+'"></label>').join(''):'已闭合，保留原有衣物图案。'
  params.querySelectorAll('input').forEach((input,n)=>{input.onpointerdown=remember;input.onkeydown=e=>{if(e.key.startsWith("Arrow")&&!e.repeat)remember()};input.oninput=()=>{v[n]=+input.value;input.previousElementSibling.textContent=v[n]+"%";paint()}})
  paint()
 }
 ;['闭合','V 领','半开','敞开'].forEach((name,n)=>{
  const b=document.createElement('button')
  b.textContent=name;b.onclick=()=>{remember();v=copy(presets[n]);controls()}
  dlg.querySelector('.tools').append(b)
 })
 const custom=document.createElement('button')
 custom.textContent='自定义描点'
 custom.onclick=()=>tracePhoto(src,shape=>{remember();v=shape;controls()},true,v)
 dlg.querySelector('.tools').append(custom)
 dlg.querySelector('.primary').onclick=()=>{apply(v,v?c.toDataURL('image/png'):src);dlg.close()}
 controls()
}

// Dampen small pointer variations, keeping intentional turns.
function steadyPoint(a,p){
 return [a[0]*.24+p[0]*.76,a[1]*.24+p[1]*.76]
}
function simplifyStroke(run,tolerance){
 if(run.length<3)return run
 const keep=new Set([0,run.length-1]),stack=[[0,run.length-1]]
 while(stack.length){
  const [l,r]=stack.pop(),[x,y]=run[l],dx=run[r][0]-x,dy=run[r][1]-y
  let best=tolerance,index=-1
  for(let i=l+1;i<r;i++){
   const u=run[i][0]-x,v=run[i][1]-y
   const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy||1)))
   const d=Math.hypot(u-t*dx,v-t*dy)
   if(d>best){best=d;index=i}
  }
  if(index>=0){keep.add(index);stack.push([l,index],[index,r])}
 }
 return run.filter((_,i)=>keep.has(i))
}

const basicColors={
 黑色:'#19191b',白色:'#ffffff',灰色:'#969696',米色:'#ede1c9',卡其色:'#c6ab80',棕色:'#754a36',
 红色:'#c63838',橙色:'#ec8a3c',黄色:'#edc33d',绿色:'#508566',蓝色:'#437ed1',紫色:'#8b67ae',粉色:'#efacbe',金色:'#ceac5d',银色:'#bcc2cc'
}
function colorHex(name,palette=state.palette){
 const saved=palette?.[name]||basicColors[name]||name
 if(/^#[a-f0-9]{6}$/i.test(saved))return saved
 return Object.entries(basicColors).find(([n])=>String(name).includes(n[0]))?.[1]||'#b8b4af'
}
function dot(name,role='',palette){
 const label=(role?role+' · ':'')+name
 return `<span class="swatch ${role==='装饰色'?'smallDot':''}" role="img" title="${esc(label)}" aria-label="${esc(label)}" style="background:${colorHex(name,palette)}"></span>`
}
function colorDots(i,detail=false,palette){
 const colors=[i.color,...(i.accents||[])]
 if(!colors.some(Boolean))return ''
 return '<span class="colorDots'+(detail?' detailDots':'')+'">'+colors.map((name,n)=>{
  if(!name)return ''
  const role=n?'装饰色':'主色'
  return dot(name,role,palette)+(detail?'<span>'+role+' · '+esc(name)+'</span>':'')
 }).join('')+'</span>'
}
function editColors(i){
 const box=$('#colorEditor'),palette={...basicColors,...state.palette}
 let primary=i.color||'',extra=new Set(i.accents||[]),secondary=false
 for(const name of [primary,...extra])if(name&&!Object.hasOwn(palette,name))palette[name]=colorHex(name)
 box.innerHTML=`<div class="between"><strong>颜色标签</strong><div class="tools"><button type="button">主色 · 单选</button><button type="button">装饰色 · 多选</button></div></div>
 <div class="selectedColors"></div><div class="palette"></div>
 <div class="row newColor"><input type="color" aria-label="特别色取色" value="#806685"><input type="text" maxlength="24" placeholder="特别色名称，如雾紫"><button class="outline" type="button">加入色板</button></div><div class="muted" id="colorHint"></div>`
 const [one,many]=box.querySelectorAll('.tools button'),[picker,name]=box.querySelectorAll('input')
 function choose(n){
  if(secondary){
   if(primary===n){$('#colorHint').textContent='该颜色已是主色，请选择其他装饰色。';return}
   extra.has(n)?extra.delete(n):extra.add(n)
  }else{primary=primary===n?'':n;extra.delete(n)}
  render()
 }
 function render(){
  one.classList.toggle('active',!secondary);many.classList.toggle('active',secondary)
  $('#colorHint').textContent='点击已选颜色可取消。特别色随衣物保存，可重复使用。'
  box.querySelector('.selectedColors').innerHTML=colorDots({color:primary,accents:[...extra]},true,palette)
  const grid=box.querySelector('.palette');grid.replaceChildren()
  for(const n of Object.keys(palette)){
   const b=document.createElement('button')
   b.type='button';b.setAttribute('aria-pressed',String(secondary?extra.has(n):primary===n))
   b.innerHTML=dot(n,'',palette)+esc(n)
   b.onclick=()=>choose(n);grid.append(b)
  }
 }
 one.onclick=()=>{secondary=false;render()};many.onclick=()=>{secondary=true;render()}
 function add(){
  const n=name.value.trim().replace(/^[#＃]+/,'')
  if(!n||['__proto__','constructor','prototype'].includes(n))return $('#colorHint').textContent='请填写有效的颜色名称。'
  if(Object.hasOwn(palette,n))return $('#colorHint').textContent='色板中已有这个名字，请直接点选或换一个名称。'
  palette[n]=picker.value;choose(n);name.value=''
 }
 name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add()}}
 box.querySelector('.newColor button').onclick=add;render()
 return ()=>{
  state.palette=Object.fromEntries(Object.entries(palette).filter(([n])=>!Object.hasOwn(basicColors,n)))
  return {color:primary,accents:[...extra]}
 }
}

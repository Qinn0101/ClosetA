let shirtPanel=false,defaultShirt=null
let shoePanel=false
let defaultHair=null,hairPanel=false,poseGroup='全身'
let defaultHose=null,gradientId=0,hosePanel=false
const fresh=()=>({layers:[],shirt:copy(defaultShirt),hair:copy(defaultHair),hose:copy(defaultHose),mode:1,bg:'#ffffff',name:'',heel:'未填写'})
let draft=fresh(),sel=-1,undo=[],redo=[],single='',pointers=new Map()
const geometry=b=>({scale:b[0]/185,waist:600-3*b[1],shoulder:600-3*b[0]*.82})
function body(b,mode,arms,hose,legs,form,hair,feet,shoes,shirt){
let [h,l,s,w,a,f,r]=b,{waist:y,shoulder:t}=geometry(b),top=600-h*3,S=s*1.5,W=w*1.5,A=a*1.5,F=(f-24)*.5,H=y+58,R=(r-.75)*32
const toes=toePoints(b,feet,legs||null),points=legPoints(b,legs),outline=bodyPoints(b,form)
function half(n,side){
 const [[hx,hy],[kx,ky],[ax,ay]]=points.slice(n,n+3).map(([px,py])=>[(px-200)*side,py+8])
 const [[neck,ny],[trapBase,trapY],[chest,cy],[waist,wy],[hip,hipY]]=outline.slice(side<0?0:5,side<0?5:10).map(([x,y])=>[(x-200)*side,y+8])
 const shoulder=armPoints(b,arms)[n]
 const sx=(shoulder[0]-200)*side,sy=shoulder[1]+8-14
 const anchor=form?.[side<0?1:6]
 const fixed=anchor?.some(v=>v!==0)
 const trap=fixed?trapBase:(neck+sx)/2,ty=fixed?trapY:(ny+sy)/2+3
 const [tx,toeY]=toes[n/3]
 const enclosed=shoes&&shoes.kind!=='凉鞋'
 const foot=footFrame(ax,ay,(tx-200)*side,toeY+8).curve(enclosed?shoes.toe:'圆头',!!enclosed,true)
 const outer=hip+hx-A/2,kr=(A-19)/2,baseY=hipY+hy-H
 return `M0 ${top+h*.31} H${neck} V${ny} Q${neck} ${ty-3} ${trap} ${ty} Q${(trap+sx)/2} ${sy} ${sx} ${sy} C${sx+3} ${sy+16} ${chest} ${cy-12} ${chest} ${cy} C${chest} ${cy+15} ${waist} ${wy-14} ${waist} ${wy} C${waist+R} ${wy+15} ${outer} ${baseY-30} ${outer} ${baseY} Q${outer+F} ${baseY+35} ${kx+kr} ${ky} Q${kx+kr+3+F} ${ky+36} ${ax+9.5} ${ay-19} V${ay} ${foot} V${ay-19} Q${kx-kr-6} ${ky+36} ${kx-kr} ${ky} L1 ${H+14} L0 ${H+12} Z`
}
const gradient=legColor(hose,y,points[5][1]+8),left=legColor(hose,y,points[2][1]+8)
return `<svg xmlns="http://www.w3.org/2000/svg" class="body" viewBox="0 0 400 720" opacity="${[0,1,.45][mode]}">${gradient.def}${left.def}${hairShape(b,hair,false)}<g transform="translate(200 -8)" fill="${gradient.fill}"><ellipse cy="${top+h*.19}" rx="${h*.145}" ry="${h*.19}"/><path d="${half(3,1)}"/><path fill="${left.fill}" transform="scale(-1 1)" d="${half(0,-1)}"/></g><g fill="#d3d2cf">${armMarkup(b,arms)}</g>${shirtMarkup(b,arms,form,shirt,half)}</svg>`
}
const waistLine=b=>geometry(b).waist-8
const currentBody=()=>draft.body||state.body
function fitRatio(x,ratio){
 const width=Math.min(x.w,x.h*ratio)
 x.w=width;x.h=width/ratio;x.free=false
}
async function prepareItems(data){
 for(const i of data.items){
  if(!(Number.isFinite(i.ratio)&&i.ratio>0)){
   const img=await loadImage(i.closed||i.pic)
   i.ratio=img.naturalWidth/img.naturalHeight
  }
  if(i.pos&&!i.pos.anchor){
   const p=base(i,data.body,true)
   i.pos.dy+=p.y-waistLine(data.body)
   i.pos.anchor='waist'
   fitRatio(i.pos,i.ratio)
  }
 }
}
function base(i,b=state.body,legacy=false){
let {waist,shoulder}=geometry(b),zone=i.zone||({'下装':'下装','鞋履':'鞋履','包袋':'配饰','配饰':'配饰','连衣裙':'全身'}[i.cat]||'上装')
let [x,y,w,h]={'上装':[200,shoulder-18,b[2]*4.8,192],'下装':[200,waist-10,b[4]*3.6,590-waist],'鞋履':[200,legacy?525:567,legacy?84:106,legacy?70:83],'配饰':[308,275,95,117],'全身':[200,shoulder-18,188,510-shoulder]}[zone]
const p={id:i.id,x,y:y+h/2,w,h,a:0,opening:i.opening||null}
if(!legacy&&i.ratio){fitRatio(p,i.ratio);p.y=y+p.h/2}
return p
}
function placed(i,b=state.body){
 const p=base(i,b),v=i.pos
 if(!v)return p
 return {...p,x:200+v.dx,y:waistLine(b)+v.dy,w:v.w,h:v.h,a:v.a,flip:v.flip,free:v.free,opening:'opening' in v?v.opening:p.opening}
}
function setDefault(){
 const x=draft.layers[sel],i=item(x.id)
 i.pos={anchor:'waist',feet:copy(draft.feet||null),shoes:copy(draft.shoes||null),form:copy(draft.form||null),legs:draft.legs?copy(draft.legs):null,arms:draft.arms?copy(draft.arms):null,dx:x.x-200,dy:x.y-waistLine(currentBody()),w:x.w,h:x.h,a:x.a,free:!!x.free,flip:x.flip,opening:x.opening||null}
 persist();note('已保存单品比例、腰线位置和挡板')
 if(single){zoneBefore=i.zone;leavePosition();go(1);detail(i.id)}else draw()
}
function resizeLayer(input,key){
 const x=draft.layers[sel],k=+input.value/x[key]
 if(key==='a'||x.free)x[key]=+input.value
 else{let m=Math.min(k,400/x.w,720/x.h);x.w*=m;x.h*=m}
 for(const slider of document.querySelectorAll('#tools [data-size]')){
  const n=Math.round(x[slider.dataset.size]);slider.value=n;slider.previousElementSibling.textContent=n
 }
 $('.chosen').style.cssText=layerStyle(x);syncFrame(x)
}
let previous,zoneBefore;function leavePosition(){item(single).zone=zoneBefore;single='';({draft,sel,undo,redo}=previous)}
function positionItem(id){modal.close();previous={draft,sel,undo,redo};zoneBefore=item(id).zone;single=id;draft=fresh();draft.feet=copy(item(id).pos?.feet||null);draft.shoes=copy(item(id).pos?.shoes||null);draft.form=copy(item(id).pos?.form||null);draft.arms=copy(item(id).pos?.arms||null);draft.legs=copy(item(id).pos?.legs||null);draft.layers=[placed(item(id))];sel=0;undo=[];redo=[];go(2)}
function layerStyle(x){return `left:${x.x/4}%;top:${x.y/7.2}%;width:${x.w/4}%;height:${x.h/7.2}%;transform:translate(-50%,-50%) rotate(${x.a}deg);display:${x.hidden?'none':'block'}`}
function layers(d,edit=false){return body(d.body||state.body,d.mode,d.arms,d.hose,d.legs,d.form,d.hair,d.feet,d.shoes,d.shirt)+footSvg(d)+d.layers.map((x,n)=>`<div data-n="${n}" class="layer ${edit&&n===sel?'chosen':''}" style="${layerStyle(x)}"><img draggable="false" style="transform:scaleX(${x.flip?-1:1});clip-path:${frontClip(x.opening)};${brushStyle(x)}" src="${item(x.id)?.closed||item(x.id)?.pic||''}"></div>`).join('')+frontHair(d)}
function record(){undo.push(copy(draft));if(undo.length>60)undo.shift();redo=[]}
function historyMove(from,to){if(from.length){const id=draft.layers[sel]?.id;to.push(copy(draft));draft=from.pop();sel=single?0:draft.layers.findIndex(x=>x.id===id);draw()}}
function addLayer(id){if(single)return;record();let n=draft.layers.findIndex(x=>x.id===id);if(n<0){let i=item(id),x=placed(i,currentBody());if(!draft.feet&&i.pos?.feet)draft.feet=copy(i.pos.feet);if(!draft.shoes&&i.pos?.shoes)draft.shoes=copy(i.pos.shoes);if(!draft.form&&i.pos?.form)draft.form=copy(i.pos.form);if(!draft.legs&&i.pos?.legs)draft.legs=copy(i.pos.legs);if(!draft.arms&&i.pos?.arms)draft.arms=copy(i.pos.arms);if(i.cat==='下装'){draft.layers.unshift(x);sel=0}else sel=draft.layers.push(x)-1}else{sel=n;draft.layers[n].hidden=false}draw()}
function change(fn){record();fn(draft.layers[sel]);draw()}
function picker(q=''){$('.picker').innerHTML=state.items.filter(i=>match(i,q)).map(i=>btn(`<img class="mini" src="${i.pic}">${esc(i.name)}`,`addLayer('${i.id}')`)).join('')||'暂无衣物'}
function studio(){
poseEditing=false
main.innerHTML=`<div class="section studio"><div class="between"><h2>${single?'调整上身位置':'Style Studio · 搭配室'}</h2><div class="row">${single?btn('退出','go(1)')+btn('保存定位','setDefault()','primary'):btn('新建','if(!draft.layers.length||confirm("新建会清空当前画布，继续？"))resetStudio()')+btn('导出图片','exportArt()')+btn('保存套装','saveLook()','primary')}</div></div><div class="workspace"><div class="scroll">${single?'<h3>'+esc(item(single).name)+'</h3><p>拖动衣物和右下角控制点，调整上身位置。</p>':'<input type="search" placeholder="搜索衣橱" oninput="picker(this.value)"><div class="picker"></div>'}</div><div class="board"><div class="viewport"><div class="stage edit"></div></div><div class="zoomBar"><button data-action="minus" title="缩小画布">−</button><button data-action="fit" title="重置视图">100%</button><button data-action="plus" title="放大画布">＋</button><button data-action="pan">平移</button><button data-action="mode">双指 · 画布</button></div></div><div class="scroll" id="tools"></div></div></div>`
if(!single)picker();draw();gestures()
}
function resetStudio(){single='';draft=fresh();sel=-1;undo=[];redo=[];studio()}
function draw(){
let el=$('.stage.edit');if(!el)return
el.style.backgroundColor=draft.bg;el.innerHTML=layers(draft,true)+(draft.mode&&sel>=0?`<div class="waistGuide" style="top:${waistLine(currentBody())/7.2}%">腰线</div>`:"")
if(sel>=0&&!draft.layers[sel]?.hidden&&draft.layers[sel]){
 const frame=document.createElement('div')
 frame.className='selectionFrame'
 frame.dataset.n=sel
 frame.innerHTML='<span class="layerName"></span>'+(draft.layers[sel].lock?'':'<span class="handle"></span>')
 frame.firstElementChild.textContent=(sel+1)+' · '+item(draft.layers[sel].id).name
 el.append(frame);syncFrame(draft.layers[sel])
}
if(!draft.mode)poseEditing=false
if(poseEditing)mountPoseHandles(el)
let x=draft.layers[sel],i=x&&item(x.id)
$('#tools').innerHTML=`<div class="tools">${btn('撤销','historyMove(undo,redo)')+btn('重做','historyMove(redo,undo)')+btn('身材设置','profile()')+btn(poseEditing?'完成描点':'全身描点','togglePose()',poseEditing?'active':'')}</div><div class="tools">${['隐藏人模','显示人模','半透明'].map((v,n)=>btn(v,'change(()=>draft.mode='+n+')',draft.mode===n?'active':'')).join('')}</div>
${btn('发型参考','hairPanel=!hairPanel;draw()','chip')} ${btn('鞋型参考','shoePanel=!shoePanel;draw()','chip')} ${btn('打底衫','shirtPanel=!shirtPanel;draw()','chip')} ${btn('丝袜 / 裤袜','hosePanel=!hosePanel;draw()','chip')} ${btn('快捷键','keyHelp()','chip')}
${poseEditing?poseTools(i):''}${shirtPanel?shirtTools():''}${shoePanel?shoeTools():''}${hairPanel?hairTools():''}${hosePanel?hoseControls():''}
${x&&i?`<h3>${esc(i.name)}</h3>${x.lock?'':btn('中间挡板','adjustFront()','chip')+(single||x.hidden?'':' '+btn(x.strokes?.length?'编辑临时挡板':'临时挡板','brushEditor()','chip'))}${single?`<select onchange="item(single).zone=this.value;change(()=>draft.layers[0]=base(item(single)));sel=0;draw()">${options(['上装','下装','全身','鞋履','配饰'],i.zone||(['下装','鞋履','配饰'].includes(i.cat)?i.cat:i.cat==='包袋'?'配饰':i.cat==='连衣裙'?'全身':'上装'))}</select>`:''}
<div class="muted">宽高比 ${(x.w/x.h).toFixed(3)}　中心距腰线 ${((x.y-waistLine(currentBody()))/3).toFixed(1)} cm（下为正）</div>
${x.lock?'':'<div class="tools">'+btn(x.free?'锁定比例':'已锁定比例','change(x=>x.free=!x.free)',x.free?'':'active')+btn('恢复原比例','change(x=>fitRatio(x,item(x.id).ratio))')+'</div>'}
${x.lock?'':[['宽度','w',10,400],['高度','h',10,720],['旋转','a',-180,180]].map(([t,k,min,max])=>`<label>${t} <span>${Math.round(x[k])}</span><input type="range" min="${min}" max="${max}" value="${x[k]}" onkeydown="if(!event.repeat&&event.key.startsWith('Arrow'))record()" onpointerdown="record()" data-size="${k}" oninput="resizeLayer(this,'${k}')"></label>`).join('')}
<div class="tools">${!x.lock?btn('翻转','change(x=>x.flip=!x.flip)')+btn('重置','change(x=>draft.layers[sel]=single?base(item(x.id)):placed(item(x.id),currentBody()))'):''}${single?'':btn('上移','moveLayer(1)')+btn('下移','moveLayer(-1)')+btn(x.lock?'解锁':'锁定','change(x=>x.lock=!x.lock)')+btn(x.hidden?'显示':'隐藏','change(x=>x.hidden=!x.hidden)')+btn('保存单品档案','setDefault()')+btn('移除','change(()=>{draft.layers.splice(sel,1);sel=-1})')}</div>`:'<p class="muted">双指缩放和平移画布。切换到「双指 · 单品」可缩放、旋转选中的衣物。点击百分比复位。</p>'}
${single?'':`<label>画布背景<input type="color" value="${draft.bg}" onchange="change(()=>draft.bg=this.value)"></label><h3>图层 · ${money(sum(draft.layers.map(x=>item(x.id))))}</h3><div class="tools">${btn('↑ 选择上层','selectAdjacent(1)')+btn('↓ 选择下层','selectAdjacent(-1)')}</div><div class="tools">${draft.layers.map((x,n)=>btn((x.hidden?'◌ ':'')+esc(item(x.id).name),'sel='+n+';draw()',n===sel?'active':'')).reverse().join('')}</div>`}`
}
function moveLayer(d){let n=sel+d;if(draft.layers[n])change(()=>{draft.layers.splice(n,0,draft.layers.splice(sel,1)[0]);sel=n})}
function gestures(){
 const el=$('.stage.edit'),view=$('.viewport'),bar=$('.zoomBar')
 let zoom=1,dx=0,dy=0,pan=false,itemMode=false,start,origin,action,moved,previousSel
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
 const local=e=>{const r=view.getBoundingClientRect();return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]}
 pointers.clear()
 function display(){
  const boundX=Math.max(0,(el.offsetWidth*zoom-view.clientWidth)/2)
  const boundY=Math.max(0,(el.offsetHeight*zoom-view.clientHeight)/2)
  dx=clamp(dx,-boundX,boundX);dy=clamp(dy,-boundY,boundY)
  el.style.transform=`translate(${dx}px,${dy}px) scale(${zoom})`
  bar.querySelector('[data-action=fit]').textContent=Math.round(zoom*100)+'%'
  view.classList.toggle('panning',pan)
 }
 function zoomAt(z,anchor,center,old){
  zoom=clamp(z,.5,4)
  dx=center[0]-(anchor[0]-old.x)*zoom/old.z
  dy=center[1]-(anchor[1]-old.y)*zoom/old.z
  display()
 }
 const camera=()=>({x:dx,y:dy,z:zoom})
 bar.onclick=e=>{
  const a=e.target.dataset.action
  if(!a||pointers.size)return
  if(a==='fit'){zoom=1;dx=dy=0}
  if(a==='plus'||a==='minus')zoomAt(zoom*(a==='plus'?1.25:.8),[0,0],[0,0],camera())
  if(a==='pan'){pan=!pan;e.target.classList.toggle('active',pan)}
  if(a==='mode'){itemMode=!itemMode;e.target.textContent=itemMode?'双指 · 单品':'双指 · 画布';e.target.classList.toggle('active',itemMode)}
  display()
 }
 view.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  zoomAt(zoom*Math.exp(-e.deltaY*.007),local(e),local(e),camera())
 },{passive:false})
 const vector=()=>{
  const [a,b]=pointers.values()
  return !b?a:[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(.01,Math.hypot(a[0]-b[0],a[1]-b[1])),Math.atan2(b[1]-a[1],b[0]-a[0])]
 }
 view.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return
  if(!pointers.size&&!pan&&e.target.closest('.posePins button'))return
  e.stopPropagation()
  const first=!pointers.size
  view.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,local(e))
  start=vector()
  if(first){
   moved=false;previousSel=sel
   const layer=e.target.closest('.selectionFrame,.layer')
   if(pan||!layer){action='pan';origin=camera();return}
   sel=+layer.dataset.n;action=e.target.closest('.handle')?'resize':'move'
   origin=copy(draft.layers[sel]);draw()
  }else{
   if(!moved&&previousSel>=0)sel=previousSel
   const x=draft.layers[sel]
   action=itemMode&&!pan&&x&&!x.hidden&&!x.lock?'item':'zoom'
   origin=action==='item'?copy(x):camera()
   draw()
  }
 },true)
 view.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,local(e))
  const v=vector(),o=origin,ux=v[0]-start[0],uy=v[1]-start[1]
  if(action==='zoom'){zoomAt(o.z*v[2]/start[2],start,v,o);return}
  if(action==='pan'){
   if(Math.hypot(ux,uy)>2)moved=true
   dx=o.x+ux;dy=o.y+uy;display();return
  }
  const x=draft.layers[sel]
  if(!x||x.lock)return
  const unit=400/el.getBoundingClientRect().width
  if(!moved){
   if(action!=='item'&&Math.hypot(ux,uy)<1)return
   record();moved=true
  }
  if(action==='resize'||action==='item'){
   let k
   if(action==='item'){
    k=v[2]/start[2]
    const angle=o.a+(v[3]-start[3])*180/Math.PI
    x.a=((angle+540)%360+360)%360-180
   }else{
    const radius=p=>Math.hypot((p[0]-dx)*unit+200-o.x,(p[1]-dy)*unit+360-o.y)
    k=radius(v)/Math.max(1,radius(start))
   }
   k=clamp(k,.01,Math.min(400/o.w,720/o.h))
   x.w=o.w*k;x.h=o.h*k
  }
  if(action!=='resize'){
   x.x=clamp(o.x+ux*unit,0,400);x.y=clamp(o.y+uy*unit,0,720)
  }
  $('.chosen').style.cssText=layerStyle(x);syncFrame(x)
 }
 view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
  if(!pointers.has(e.pointerId))return
  if(action==='pan'&&!moved&&!pan&&!single&&e.type==='pointerup')sel=-1
  pointers.clear();draw()
 }
 new ResizeObserver(display).observe(view)
 display()
}
async function exportArt(){
let c=document.createElement('canvas');c.width=1600;c.height=2880;let g=c.getContext('2d');g.scale(4,4);g.fillStyle=draft.bg;g.fillRect(0,0,400,720)
if(draft.mode)g.drawImage(await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(body(draft.body||state.body,draft.mode,draft.arms,draft.hose,draft.legs,draft.form,draft.hair,draft.feet,draft.shoes,draft.shirt).replace('class="body"','width="400" height="720"'))),0,0,400,720)
if(draft.mode)g.drawImage(await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(footSvg(draft))),0,0,400,720)
for(let x of draft.layers.filter(x=>!x.hidden)){g.save();g.translate(x.x,x.y);g.rotate(x.a*Math.PI/180);g.scale(x.flip?-1:1,1);g.translate(-x.w/2,-x.h/2);if(x.opening){frontPath(g,x.opening,x.w,x.h);g.rect(0,0,x.w,x.h);g.clip('evenodd')}const img=await loadImage(item(x.id).closed||item(x.id).pic);g.drawImage(x.strokes?.length?paintLayer(x,img):img,0,0,x.w,x.h);g.restore()}
if(draft.mode&&draft.hair)g.drawImage(await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(frontHair(draft))),0,0,400,600)
c.toBlob(b=>download(b,'ClosetA.png'))
}
function saveLook(){
if(!draft.layers.length)return note('请先加入衣物')
let d=draft
pop('保存套装',`<form class="fields">${field('套装名称','name',d.name,'text','required')+tagBox(d.tags,'季节与场景标签')+select('高跟鞋需求','heel',['未填写','不需要','可搭配','必须搭配'],d.heel)+field('推荐跟高（如 5–7 cm）','height',d.height)+field('鞋型、颜色与材质','shoe',d.shoe)+field('搭配原因与备注','memo',d.memo)}<button class="primary wide">保存套装</button></form>`)
setupTags();$('dialog form').onsubmit=e=>{e.preventDefault();Object.assign(d,Object.fromEntries(new FormData(e.target)),{id:d.id||uid(),body:d.body||copy(state.body)});state.looks=[copy(d),...state.looks.filter(l=>l.id!==d.id)];persist();resetStudio();go(3)}
}
function lookGrid(a){return '<div class="grid">'+a.map(l=>`<article onclick="openLook('${l.id}')"><div class="look" style="position:relative"><div class="stage" style="background:${l.bg}">${layers(l)}</div>${btn(icon('heart',l.fav),`event.stopPropagation();toggleLook('${l.id}')`,'heart','收藏')}</div><h3>${esc(l.name)}</h3>${money(sum(l.layers.map(x=>item(x.id))))} · ${l.layers.length} 件<p>高跟鞋 · ${esc(l.heel)} ${esc(l.height)}</p><span class="muted">${[l.tags,l.shoe,l.memo].map(esc).join(' ')}</span></article>`).join('')+'</div>'}
function toggleLook(id){let l=state.looks.find(x=>x.id===id);l.fav=!l.fav;persist();go(page,true)}
function looks(fav=false){main.innerHTML=`<div class="section">${head('The Lookbook','我的套装')}<div class="between">${btn(fav?'查看全部':'仅看收藏',`looks(${!fav})`)+btn('＋ 新建套装','go(2);resetStudio()','primary')}</div>${state.looks.length?lookGrid(state.looks.filter(x=>!fav||x.fav)):'<div class="empty">第一套搭配，从衣橱里挑一件开始。</div>'}</div>`}
function openLook(id){
let l=state.looks.find(x=>x.id===id)
pop(l.name,`<div class="stage" style="background:${l.bg};max-height:45vh;width:min(100%,25vh)">${layers(l)}</div><p>${l.layers.map(x=>esc(item(x.id).name)).join(' · ')}</p><p>高跟鞋 · ${[l.heel,l.height,l.shoe,l.tags,l.memo].map(esc).join(' ')}</p><div class="wrap">${btn('编辑搭配',`resumeLook('${id}')`,'primary')+btn('复制',`resumeLook('${id}',true)`,'outline')+btn('删除',`if(confirm('删除套装？')){state.looks=state.looks.filter(x=>x.id!=='${id}');persist();go(3)}`,'danger')}</div>`)
}
function resumeLook(id,clone){draft=copy(state.looks.find(x=>x.id===id));if(clone){delete draft.id;draft.name+=' 副本'}sel=-1;single='';undo=[];redo=[];go(2)}

function adjustFront(){const x=draft.layers[sel],i=item(x.id);frontEditor(i.closed||i.pic,x.opening||null,v=>change(layer=>layer.opening=v))}

function strokeOn(g,s,w,h){
 if(!s.points.length)return
 g.save()
 g.scale(w,h)
 g.globalCompositeOperation=s.restore?'source-over':'destination-out'
 g.lineCap='round';g.lineJoin='round'
 g.lineWidth=s.diameter
 // Coordinates are local to the garment and follow its rotation and flip.
 g.scale(1,s.aspect)
 g.beginPath()
 for(const [x,y] of s.points)g.lineTo(x,y/s.aspect)
 const last=s.points.at(-1)
 g.lineTo(last[0]+.00001,last[1]/s.aspect)
 g.stroke()
 g.restore()
}
function maskCanvas(strokes,w=800,h=800){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const g=c.getContext('2d')
 g.fillRect(0,0,w,h)
 for(const s of strokes)strokeOn(g,s,w,h)
 return c
}
function brushStyle(x){
 if(!x.strokes?.length)return ''
 return 'mask:url('+maskCanvas(x.strokes).toDataURL()+') 0 0/100% 100% no-repeat'
}
function paintLayer(x,img){
 const c=maskCanvas(x.strokes,img.naturalWidth,img.naturalHeight),g=c.getContext('2d')
 g.globalCompositeOperation='source-in';g.drawImage(img,0,0)
 return c
}
async function brushEditor(){
 const x=draft.layers[sel],i=item(x.id),img=await loadImage(i.closed||i.pic)
 const dlg=document.createElement('dialog')
 dlg.className='brush'
 dlg.innerHTML=`<div class="between"><h2>临时挡板</h2><button>取消</button></div>
 <p class="muted">只修改本套搭配中的「${esc(i.name)}」。在衣物上拖画，遮住多余部分。</p>
 <div class="stage" style="background:${draft.bg}">${layers(draft)}<div class="nib"></div></div>
 <div class="tools"><button class="active">遮挡</button><button>恢复</button><button>撤销一笔</button><button>清空挡板</button></div>
 <label class="row">笔刷大小<input type="range" min="3" max="90" value="24"></label>
 <button class="primary">应用临时挡板</button>`
 document.body.append(dlg);dlg.showModal()
 const [cancel,hide,restore,back,clear,done]=dlg.querySelectorAll('button')
 const stage=dlg.querySelector('.stage'),nib=dlg.querySelector('.nib'),size=dlg.querySelector('input')
 const target=stage.querySelector('[data-n="'+sel+'"] img')
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=img.naturalWidth;c.height=img.naturalHeight
 c.style.transform=target.style.transform;c.style.clipPath=target.style.clipPath
 target.replaceWith(c)
 const strokes=copy(x.strokes||[]),history=[]
 const future=[]
 const forward=document.createElement('button')
 forward.textContent='重做一笔';back.after(forward)
 dlg.step=redoing=>{if(!active)(redoing?forward:back).click()}
 let active=null,recover=false,dirty=false
 function paint(){
  dirty=false;g.clearRect(0,0,c.width,c.height)
  g.drawImage(img,0,0)
  g.globalCompositeOperation='destination-in'
  g.drawImage(maskCanvas(strokes,c.width,c.height),0,0)
  g.globalCompositeOperation='source-over'
  forward.disabled=!future.length;back.disabled=!history.length;clear.disabled=!strokes.length
 }
 function mode(on){recover=on;hide.classList.toggle('active',!on);restore.classList.toggle('active',on)}
 hide.onclick=()=>mode(false);restore.onclick=()=>mode(true)
 cancel.onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove()
 forward.onclick=()=>{history.push(strokes.slice());strokes.splice(0,strokes.length,...future.pop());paint()}
 back.onclick=()=>{future.push(strokes.slice());strokes.splice(0,strokes.length,...history.pop());paint()}
 clear.onclick=()=>{future.length=0;history.push(strokes.slice());strokes.length=0;paint()}
 done.onclick=()=>{change(layer=>layer.strokes=strokes);dlg.close()}
 function local(e){
  const r=stage.getBoundingClientRect(),scale=400/r.width
  const u=(e.clientX-r.left)*scale,v=(e.clientY-r.top)*scale
  nib.style.cssText='left:'+u/4+'%;top:'+v/7.2+'%;width:'+size.value/4+'%;display:block'
  const dx=u-x.x,dy=v-x.y,t=x.a*Math.PI/180
  return [.5+(dx*Math.cos(t)+dy*Math.sin(t))*(x.flip?-1:1)/x.w,.5+(dy*Math.cos(t)-dx*Math.sin(t))/x.h]
 }
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  future.length=0;history.push(strokes.slice())
  active={diameter:+size.value/x.w,aspect:x.w/x.h,restore:recover,points:[local(e)]}
  strokes.push(active);paint()
 }
 stage.onpointermove=e=>{
  if(!e.isPrimary)return
  const p=local(e)
  if(!active)return
  const a=active.points.at(-1)
  if(Math.hypot((a[0]-p[0])*x.w,(a[1]-p[1])*x.h)<1)return
  active.points.push(steadyPoint(a,p))
  if(!dirty){dirty=true;requestAnimationFrame(paint)}
 }
 stage.onpointerup=e=>{if(active&&e.isPrimary){active.points.push(local(e));active=null;paint();nib.style.display='none'}}
 stage.onpointercancel=()=>{if(active){active=null;back.onclick()}}
 stage.onpointerleave=()=>nib.style.display='none'
 paint()
}

let poseEditing=false
// The last pair pins an edited joint in canvas space. Older saves use offsets only.
function positioned(x,y,d){
 if(Number.isFinite(d?.[2])&&Number.isFinite(d?.[3]))return [d[2],d[3]]
 return [x+(Number.isFinite(d?.[0])?d[0]:0),y+(Number.isFinite(d?.[1])?d[1]:0)]
}
function armPoints(b,offsets){
 const t=geometry(b).shoulder-8,s=b[2]*1.5
 const points=[]
 for(const side of [-1,1]){
  for(const [dx,dy] of [[s-4,14],[s+12,b[0]*.58],[s+20,b[0]*1.06]]){
   const delta=offsets?.[points.length]
   points.push(positioned(200+side*dx,t+dy,delta))
  }
 }
 return points
}
function armMarkup(b,offsets){
 const pts=armPoints(b,offsets)
 function segment(a,z,r,q){
  const dx=z[0]-a[0],dy=z[1]-a[1],len=Math.hypot(dx,dy)||1
  const point=(p,n)=>[p[0]-dy*n/len,p[1]+dx*n/len].join(',')
  return '<polygon points="'+[point(a,r),point(z,q),point(z,-q),point(a,-r)].join(' ')+'"/><circle cx="'+a[0]+'" cy="'+a[1]+'" r="'+r+'"/><circle cx="'+z[0]+'" cy="'+z[1]+'" r="'+q+'"/>'
 }
 return [0,3].map(n=>{
  const [s,e,w]=pts.slice(n,n+3),len=Math.hypot(w[0]-e[0],w[1]-e[1])||1
  const hand=w.map((v,k)=>v+(v-e[k])*24/len)
  return segment(s,e,14,10)+segment(e,w,10,6)+segment(w,hand,6,8)
 }).join('')
}
function legColor(h,y,ankle){
 const base='#d3d2cf'
 if(!h||!/^#[0-9a-f]{6}$/i.test(h.color)||![h.length,h.opacity].every(Number.isFinite))return {def:'',fill:base}
 const id='leg'+(++gradientId),tights=h.kind==='裤袜'
 const length=Math.min(1,Math.max(.05,h.length/100))
 const top=tights?y:ankle-(ankle-y-74)*length,end=tights&&length<1?y+(ankle-y)*length:720
 const mix=a=>'rgb('+[211,210,207].map((b,n)=>Math.round(b+(parseInt(h.color.slice(n*2+1,n*2+3),16)-b)*Math.min(1,a))).join(',')+')'
 const ink=mix(h.opacity/100),band=mix(h.opacity/100+.16)
 const stops=[[0,base],[top,base],[top,band],[top+5,band],[top+5,ink],[end,ink],[end,base]]
 return {fill:'url(#'+id+')',def:'<defs><linearGradient gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="720" id="'+id+'">'+stops.map(([at,c])=>'<stop offset="'+at/720+'" stop-color="'+c+'"/>').join('')+'</linearGradient></defs>'}
}
function chooseHose(kind){
 change(()=>{draft.hose=kind?{kind,color:draft.hose?.color||'#232125',length:kind==='丝袜'?86:100,opacity:kind==='丝袜'?45:85}:null;if(kind&&!draft.mode)draft.mode=1})
}
function hoseControls(){
 const h=draft.hose
 return `<div class="hosiery"><div class="tools">${['','丝袜','裤袜'].map(k=>btn(k||'无',"chooseHose('"+k+"')",(h?.kind||'')===k?'active':'')).join('')}</div>
 ${h?`<label>颜色<input type="color" value="${esc(h.color)}" onchange="change(()=>draft.hose.color=this.value)"></label>
 <div class="tools">${['#161619','#f8f7ef','#c39373','#665047','#575866','#712b3b'].map(c=>`<button aria-label="${c}" style="background:${c};width:26px;height:26px;border:1px solid #bbb" onclick="change(()=>draft.hose.color='${c}')"></button>`).join('')}</div>
 ${[['length',h.kind==='丝袜'?'袜长（自脚踝）':'裤长（自腰线）',h.kind==='丝袜'?10:40],['opacity','不透明度',5]].map(([k,t,min])=>`<label>${t} <span>${h[k]}%</span><input type="range" min="${min}" max="100" value="${h[k]}" data-hose="${k}" onpointerdown="record()" onkeydown="if(!event.repeat&&event.key.startsWith('Arrow'))record()" oninput="updateHose(this)"></label>`).join('')}`:''}
 ${btn('设为人模默认','saveHose()','outline')}<p class="muted">随套装保存。设为人模默认后，新搭配也会使用。</p></div>`
}
function updateHose(input){
 draft.hose[input.dataset.hose]=+input.value
 input.previousElementSibling.textContent=input.value+'%'
 $('.stage.edit .footSvg').outerHTML=footSvg(draft)
 $('.stage.edit .body').outerHTML=body(currentBody(),draft.mode,draft.arms,draft.hose,draft.legs,draft.form,draft.hair,draft.feet,draft.shoes,draft.shirt)
}
function saveHose(){
 state.hose=copy(draft.hose||null);defaultHose=state.hose;persist();note('人模默认袜装已保存')
}


function keyHelp(){
 pop('快捷键',`<p>Ctrl + Z　撤销　　Ctrl + Y / Ctrl + Shift + Z　重做</p>
 <p>Ctrl + S　保存或应用当前编辑</p><p>Ctrl + Shift + E　导出搭配图片</p>
 <p>↑ / ↓　选择上层或下层　　← / →　水平微调</p><p>Shift + ↑ / ↓　垂直微调　　Shift + ← / →　移动十格</p>
 <p>Delete / Backspace　移出画布</p>
 <p>[ / ]　下移或上移图层　　F　翻转</p>
 <p>Esc　关闭弹窗或取消选择　　?　快捷键帮助</p>
 <p>/　搜索衣物</p><p class="muted">Mac 可用 ⌘ 代替 Ctrl。输入文字时保留系统编辑快捷键。</p>`)
}
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.defaultPrevented||e.altKey)return
 const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 const dlg=[...document.querySelectorAll('dialog[open]')].at(-1)
 const text=e.target.matches('textarea,input:not([type=range]):not([type=color]):not([type=checkbox])')||e.target.isContentEditable
 const act=fn=>{e.preventDefault();fn()}
 if(mod&&key==='s'){
  if(dlg){
   const form=dlg.querySelector('form'),apply=dlg.querySelector('.primary')
   if(form?.querySelector('button:not([type=button])'))act(()=>form.requestSubmit())
   else if(dlg!==modal&&apply)act(()=>apply.click())
  }else if(page===2)act(()=>single?setDefault():saveLook())
  return
 }
 if(text)return
 if(mod&&(key==='z'||key==='y')){
  const next=key==='y'||e.shiftKey
  if(dlg){if(dlg.step)act(()=>dlg.step(next));return}
  if(page===2&&!pointers.size)act(()=>next?historyMove(redo,undo):historyMove(undo,redo))
  return
 }
 if(dlg)return
 if(mod){
  if(key==='e'&&e.shiftKey&&page===2&&!single)act(exportArt)
  return
 }
 if(key==='?')return act(keyHelp)
 if(key==='/')return act(()=>{if(page!==1&&!(page===2&&!single))go(1);$('main input[type=search]')?.focus()})
 if(page!==2||pointers.size||e.target.matches('select,input'))return
 if(key==='escape')return act(()=>{poseEditing=false;if(!single)sel=-1;draw()})
 if(!single&&!e.shiftKey&&(key==='arrowup'||key==='arrowdown'))return act(()=>selectAdjacent(key==='arrowup'?1:-1))
 const x=draft.layers[sel]
 if(!x||x.lock)return
 if(!single&&['delete','backspace'].includes(key))return act(()=>change(()=>{draft.layers.splice(sel,1);sel=-1}))
 if(!single&&['[',']'].includes(key))return act(()=>moveLayer(key===']'?1:-1))
 if(key==='f')return act(()=>change(layer=>layer.flip=!layer.flip))
 const dir={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[key]
 if(dir)act(()=>{
  if(!e.repeat)record()
  const step=e.shiftKey&&dir[0]?10:1
  x.x=Math.max(0,Math.min(400,x.x+dir[0]*step))
  x.y=Math.max(0,Math.min(720,x.y+dir[1]*step))
  draw()
 })
})


function selectAdjacent(direction){
 const a=draft.layers
 if(!a.length||single)return
 sel=sel<0?(direction>0?0:a.length-1):Math.max(0,Math.min(a.length-1,sel+direction))
 draw()
}
function syncFrame(x){
 const frame=$('.selectionFrame')
 if(!frame)return
 frame.style.cssText=layerStyle(x)
 const tag=frame.firstElementChild
 tag.style.top=x.y-x.h/2<35?'0':'-20px'
 tag.style.left=x.x-x.w/2<0?(-x.x+x.w/2)/4+'cqw':'0'
}

function legPoints(b,offsets){
 const hip=waistLine(b)+58,a=b[4]*1.5
 const points=[]
 for(const side of [-1,1]){
  for(const [dx,y] of [[a/2,hip],[(a+1)/2,(hip+592)/2],[24.5,588]]){
   const delta=offsets?.[points.length]
   points.push(positioned(200+side*dx,y,delta))
  }
 }
 return points
}

function bodyPoints(b,offsets){
 const t=geometry(b).shoulder-8,y=waistLine(b),s=b[2]*1.5,a=b[4]*1.5
 const out=[]
 for(const sign of [-1,1]){
  for(const [x,v] of [[12,t-16],[(s+12)/2,t-5],[s-4+(b[5]-24)*.25,t+(y-t)*.46],[b[3]*1.5,y],[a,y+58]]){
   const d=offsets?.[out.length]
   out.push(positioned(200+sign*x,v,d))
  }
 }
 return out
}
const groups={
 feet:['脚部',toePoints,['脚尖']],
 form:['躯干',bodyPoints,['颈侧','斜方肌','胸侧','腰侧','胯部']],
 arms:['手臂',armPoints,['肩','肘','腕']],
 legs:['腿部',legPoints,['髋','膝','踝']]
}
function togglePose(){
 poseEditing=!poseEditing;poseGroup='全身'
 if(poseEditing){hairPanel=false;if(!draft.mode)draft.mode=1}
 draw()
}
function poseKeys(){return Object.keys(groups).filter(k=>poseGroup==='全身'||poseGroup===groups[k][0]||(poseGroup==='脚部'&&k==='legs'))}
function poseTools(i){
 return '<div class="tools">'+['全身','躯干','手臂','腿部','脚部'].map(n=>btn(n,"poseGroup='"+n+"';draw()",poseGroup===n?'active':'')).join('')+
 btn('重置'+poseGroup,'applyPose(false)')+(poseKeys().some(k=>i?.pos?.[k])?btn('使用单品姿势','applyPose(true)'):'')+'</div><p id="jointHint" class="muted">拖动控制点对齐衣物，可按部位单独调整。</p>'
}
function applyPose(saved){
 change(x=>{for(const k of poseKeys()){const v=saved?copy(item(x.id).pos[k]||null):null;if(poseGroup==='脚部'&&k==='legs'){draft.legs??=legPoints(currentBody()).map(()=>[0,0]);for(const n of [2,5])draft.legs[n]=v?.[n]||[0,0]}else draft[k]=v}})
}
function mountPoseHandles(stage){
 const overlay=document.createElement('div'),b=currentBody()
 overlay.className='armOverlay posePins';stage.append(overlay)
 const line=document.createElementNS('http://www.w3.org/2000/svg','svg')
 line.setAttribute('viewBox','0 0 400 600');overlay.append(line)
 const pins=[]
 for(const key of poseKeys()){
  const [,coords,names]=groups[key],base=coords(b)
  base.forEach((_,n)=>{
   if(poseGroup==='脚部'&&key==='legs'&&n%3!==2)return
   const pin=document.createElement('button')
   pin.className=key
   pin.title=(n<names.length?'左':'右')+names[n%names.length]
   pin.setAttribute('aria-label',pin.title)
   overlay.append(pin);pins.push({key,n,pin})
  })
 }
 function refresh(){
  const paths=[]
  for(const key of poseKeys()){
   const pts=groups[key][1](b,draft[key]),len=pts.length/2
   if(key==='feet'){const legs=legPoints(b,draft.legs);pts.forEach((p,n)=>paths.push('<polyline points="'+legs[2+n*3].join(',')+' '+p.join(',')+'"/>'))}
   else if(poseGroup!=='脚部')for(const i of [0,len])paths.push('<polyline points="'+pts.slice(i,i+len).map(p=>p.join(',')).join(' ')+'"/>')
   for(const {pin,n,key:k} of pins)if(k===key){
    pin.style.left=pts[n][0]/4+'%';pin.style.top=pts[n][1]/6+'%'
   }
  }
  line.innerHTML=paths.join('')
 }
 overlay.onpointerdown=e=>{
  e.stopPropagation()
  if(!e.isPrimary||e.button!==0)return
  const distance=({pin})=>{const r=pin.getBoundingClientRect();return Math.hypot(e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2)}
  const {key,n,pin}=pins.reduce((a,p)=>distance(a)<distance(p)?a:p)
  const [,coords,names]=groups[key],base=coords(b),j=n%names.length
  const start=coords(b,draft[key])[n],r=stage.getBoundingClientRect()
  pin.setPointerCapture(e.pointerId);pin.classList.add('dragging')
  $('#jointHint').textContent='正在调整 · '+pin.title
  let moved=false
  pin.onpointermove=m=>{
   if(m.pointerId!==e.pointerId)return
   if(!moved){record();moved=true}
   if(!draft[key])draft[key]=base.map(()=>[0,0])
   const limit=key==='feet'?100:key==='form'?[10,38,50,48,50][j]:key==='arms'?600:j===0?40:600
   draft[key][n]=[m.clientX-e.clientX,m.clientY-e.clientY].map((delta,k)=>{
    let p=Math.max(10,Math.min(k?(key==='feet'?710:590):390,start[k]+delta*400/r.width))
    if(key==='legs'&&k){
     const pts=coords(b,draft.legs)
     if(j===1)p=Math.max(pts[n-1][1]+38,Math.min(pts[n+1][1]-40,p))
     if(j===2)p=Math.max(pts[n-1][1]+40,p)
    }
    if(key==='legs'&&!k&&!j)p=n<3?Math.min(p,185):Math.max(p,215)
    if(key==='arms'&&!j){if(!k)p=n===0?Math.min(175,p):Math.max(225,p);else p=Math.max(26,Math.min(waistLine(b)-20,p))}
    const bound=key==='form'&&k?Math.min(limit,j===0?10:38):limit
    return Math.max(-bound,Math.min(bound,p-base[n][k]))
   })
   const delta=draft[key][n]
   delta.push(base[n][0]+delta[0],base[n][1]+delta[1])
   stage.querySelector('.body').outerHTML=body(b,draft.mode,draft.arms,draft.hose,draft.legs,draft.form,draft.hair,draft.feet,draft.shoes,draft.shirt)
   stage.querySelector('.footSvg').outerHTML=footSvg(draft)
   refresh()
  }
  pin.onpointerup=pin.onpointercancel=()=>{pin.onpointermove=null;pin.classList.remove('dragging')}
 }
 refresh()
}


const hairDefaults={bang:'齐刘海',side:'直侧发',back:'披发',fringe:21,locks:79,length:150,color:'#403533'}
function hairTools(){
 const h=draft.hair
 let html='<div class="tools">'+btn('无发型','change(()=>draft.hair=null)',!h?'active':'')+btn('显示发型','change(()=>{draft.hair=draft.hair||copy(defaultHair||hairDefaults);draft.mode=draft.mode||1})',h?'active':'')+'</div>'
 if(h){
  for(const [label,key,list,len,min,max] of [
   ['刘海','bang',['无','齐刘海','斜刘海','中分'],'fringe',9,36],
   ['侧发','side',['无','直侧发','卷侧发'],'locks',35,205],
   ['后发','back',['无','辫子','马尾','披发','盘发'],'length',48,310]
  ]){
   html+=`<label>${label}<select data-hair="${key}" onchange="change(()=>draft.hair.${key}=this.value)">${options(list,h[key])}</select></label>`
   if(h[key]!=='无')html+=`<label>${h[key]==='盘发'?'发髻大小':label+'长度'} <span>${Math.round((h[len]-min)*100/(max-min))}%</span><input type="range" data-length="${len}" min="${min}" max="${max}" value="${Number(h[len])}" onpointerdown="record()" onkeydown="if(!event.repeat&&event.key.startsWith('Arrow'))record()" oninput="resizeHair(this)"></label>`
  }
  html+=`<label>发色<input type="color" value="${esc(h.color)}" onchange="change(()=>draft.hair.color=this.value)"></label>`
 }
 return '<div class="hairPanel">'+html+btn('设为默认发型','saveHair()','outline')+'<p class="muted">发型随套装保存。默认发型用于新搭配。</p></div>'
}
function saveHair(){defaultHair=state.hair=copy(draft.hair);persist();note('默认发型已保存')}
function resizeHair(input){
 draft.hair[input.dataset.length]=+input.value
 input.previousElementSibling.textContent=Math.round((input.value-input.min)*100/(input.max-input.min))+'%'
 const stage=$('.stage.edit')
 stage.querySelector('.body').outerHTML=body(currentBody(),draft.mode,draft.arms,draft.hose,draft.legs,draft.form,draft.hair,draft.feet,draft.shoes,draft.shirt)
 if(stage.querySelector('.frontHair'))stage.querySelector('.frontHair').outerHTML=frontHair(draft)
}
function frontHair(d){
 if(!d.mode||!d.hair)return ''
 return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600" class="frontHair" opacity="${d.mode===2?.45:1}">${hairShape(d.body||state.body,d.hair,true)}</svg>`
}
function hairShape(b,h,front){
 if(!h||[h.bang,h.side,h.back].every(k=>k==='无'))return ''
 const color=/^#[a-f0-9]{6}$/i.test(h.color)?h.color:'#403533'
 const clamp=(n,a,z)=>Math.min(z,Math.max(a,Number(n)||a))
 const L=clamp(h.length,48,310),S=clamp(h.locks,35,205),F=clamp(h.fringe,9,36)
 let art=''
 if(!front){
  if(h.back!=='无')art+='<ellipse cx="0" cy="31" rx="30" ry="36"/>'
  if(h.back==='披发')art+=`<path d="M-29 24 Q-34 54 -50 ${L*.6} Q-58 ${L*.88} -68 ${L} Q-30 ${L+7} 0 ${L+5} Q25 ${L+10} 68 ${L} C48 ${L*.8} 34 50 29 24Z"/>`
  if(h.back==='马尾')art+=`<path d="M13 18 Q55 -4 63 42 C82 ${L*.54} 121 ${L*.76} 89 ${L+15} C101 ${L*.76} 52 ${L*.77} 40 43 Q35 24 16 29Z"/>`
  if(h.back==='辫子'){
   art+='<path d="M12 32 Q36 29 42 48 L30 55 L8 47Z"/>'
   const count=Math.round(L/10)
   for(let n=0;n<count;n++){
    const x=36+Math.min(n*6,58)+(n%2?3:-3),y=46+n*9
    art+=`<ellipse cx="${x}" cy="${y}" rx="${10-n/count*4}" ry="10" transform="rotate(${n%2?38:-38} ${x} ${y})" stroke="#ffffff" stroke-opacity=".22"/>`
   }
   const x=36+Math.min((count-1)*6,58),y=46+count*9
   art+=`<path d="M${x-3} ${y-5} l-3 19 13 -2 -5 -17Z"/>`
  }
  if(h.back==='盘发')art+=`<ellipse cx="19" cy="${Math.max(3,32-(592-b[0]*3))}" rx="${10+L/22}" ry="${9+L/25}"/>`
 }else{
  art+='<path d="M-27 36 C-34 -17 34 -17 27 36 C22 12 10 10 0 9 C-13 10 -21 13 -27 36Z"/>'
  if(h.bang==='齐刘海')art+=`<path d="M-25 13 Q0 -10 25 13 L23 ${F} L9 ${F+1} L7 ${F-5} L6 ${F+1} Q-9 ${F+3} -23 ${F}Z"/>`
  if(h.bang==='斜刘海')art+=`<path d="M-26 21 Q-11 -10 21 8 Q12 ${F} -24 ${F+4}Z"/>`
  for(const sign of [-1,1]){
   art+=`<g transform="scale(${sign} 1)">`
   if(h.bang==='中分')art+=`<path d="M0 4 Q22 0 26 16 L25 ${F+9} Q4 ${F} 0 4Z"/>`
   if(h.side==='直侧发')art+=`<path d="M21 12 Q31 18 29 43 L35 ${S} Q24 ${S-6} 21 38Z"/>`
   if(h.side==='卷侧发')art+=`<path d="M21 12 C42 36 17 ${S*.64} 38 ${S*.78} Q44 ${S*.89} 30 ${S} C46 ${S*.77} 16 ${S*.88} 21 39Z"/>`
   art+='</g>'
  }
 }
 return `<g fill="${color}" transform="translate(200 ${592-b[0]*3}) scale(${b[0]/165})">${art}</g>`
}


function toePoints(b,feet,legs=draft.legs){
 const pts=legPoints(b,legs)
 return [2,5].map((idx,n)=>{
  const [x,y]=pts[idx],offset=feet?.[n]
  return positioned(x+(n?15:-15),y+45,offset)
 })
}

// Construct the foot in the ankle-to-toe frame. The two ankle edges stay
// horizontal even when the toe turns outward.
function footFrame(x,y,tx,ty){
 const len=Math.max(12,Math.hypot(tx-x,ty-y))
 const ux=(tx-x)/len,uy=(ty-y)/len
 let direction=1
 const p=(w,v)=>[x+direction*uy*w+(tx-x)*v/48,y-direction*ux*w+(ty-y)*v/48].join(',')
 const curve=(toe,shoe,reverse=false)=>{
  direction=reverse?-1:1;const r=shoe?13:11.5
  const cap=toe==='尖头'?
   `C${p(-13.65,36)} ${p(-6.5,44)} ${p(-3.3,46.7)} Q${p(0,49.4)} ${p(3.3,46.7)} C${p(6.5,44)} ${p(13.65,36)} ${p(r,30)}`:
   toe==='方头'?
   `C${p(-13,40)} ${p(-12,46)} ${p(-7,46.7)} Q${p(0,48)} ${p(7,46.7)} C${p(12,46)} ${p(13,40)} ${p(r,30)}`:
   `C${p(-r-1,54)} ${p(r+1,54)} ${p(r,30)}`
  const inset=shoe?11.6:9.2
  return `C${x-direction*9.5},${y+len*.22} ${p(-inset,17)} ${p(-r,30)} ${cap} C${p(inset,17)} ${x+direction*9.5},${y+len*.22} ${x+direction*9.5},${y}`
 }
 return {p,curve}
}

function footSvg(d){
 const b=d.body||state.body,legs=legPoints(b,d.legs),toes=toePoints(b,d.feet,d.legs||null)
 const shoes=d.shoes,kind=shoes?.kind,color=/^#[a-f0-9]{6}$/i.test(shoes?.color)?shoes.color:'#30292a'
 let svg=''
 for(let n=0;n<2&&kind;n++){
  const [x,y]=legs[2+3*n],sign=n?1:-1
  const {p,curve}=footFrame(x,y,...toes[n])
  const shoe=`M${x-9.5},${y} ${curve(shoes.toe,true)}`
  if(kind==='靴子'){
   const [kx,ky]=legs[3*n+1],kr=(b[4]*1.5-19)/2,F=(b[5]-24)*.5
   const [hx,hy]=legs[3*n],fraction=Math.min(1,Math.max(0,Number(shoes.height)/100||0))
   const length=.1+fraction*1.63
   const side=dir=>Array.from({length:61},(_,j)=>{
    const t=length*j/60
    if(t<1){
     // Follow the same quadratic calf as the model above the ankle.
     const v=1-t,extra=dir===sign?3+F:6
     const cx=v*v*x+(1-v*v)*kx
     const cy=v*v*(y-19)+2*v*t*(ky+36)+t*t*ky
     const width=9.5*v*v+2*v*t*(kr+extra)+t*t*kr+2*t*(2-t)
     return [cx+dir*width,cy]
    }
    const u=t-1
    return [kx+(hx-kx)*u+dir*(kr+2+10*u),ky+(hy-ky)*u]
   })
   const left=side(-1),right=side(1)
   const rim=`M${left.at(-1)} L${right.at(-1)}`
   svg+=`<path fill="${color}" d="${shoe} L${right.join(' ')} L${left.slice().reverse().join(' ')} Z"/><path d="${rim}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`
  }
  if(kind==='凉鞋')svg+=`<path d="M${p(-10,3)} L${p(10,3)} M${p(-10,15)} L${p(11,32)} M${p(10,15)} L${p(-11,32)} M${p(-11,34)} L${p(11,34)}" stroke="${color}" stroke-width="4" fill="none"/><path d="M${p(-10,41)} Q${p(0,52)} ${p(10,41)}" fill="none" stroke="${color}" stroke-width="2"/>`
  if(kind==='玛丽珍'||kind==='高跟鞋'){
   const opening=kind==='玛丽珍'?24:29
   svg+=`<path d="${shoe} C${x+6},${y+5} ${p(10,opening)} ${p(0,opening)} C${p(-10,opening)} ${x-6},${y+5} ${x-9.5},${y}Z" fill="${color}"/>`
   if(kind==='玛丽珍')svg+=`<path d="M${p(-10,13)} Q${p(0,16)} ${p(10,13)}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/><circle transform="translate(${p(sign*9,13)})" r="2.2" fill="#dbbe83"/>`
  }
 }
 return `<svg class="footSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 720" width="400" height="720" opacity="${[0,1,.45][d.mode]}">${svg}</svg>`
}
function shoeTools(){
 const v=draft.shoes
 return `<div class="hairPanel"><div class="tools">${['','靴子','凉鞋','玛丽珍','高跟鞋'].map(k=>btn(k||'赤脚',"setShoe('"+k+"')",(v?.kind||'')===k?'active':'')).join('')}</div>
 ${v?`<label>鞋色<input type="color" value="${esc(v.color)}" onchange="change(()=>draft.shoes.color=this.value)"></label>
 ${v.kind==='靴子'?`<label>靴筒长度 <span>${Number(v.height)}%</span><input type="range" id="bootLength" min="0" max="100" value="${Number(v.height)}" onpointerdown="record()" onkeydown="if(!event.repeat)record()" oninput="draft.shoes.height=+this.value;this.previousElementSibling.textContent=this.value+'%';$('.stage.edit .footSvg').outerHTML=footSvg(draft)"></label>`:''}
 ${v.kind!=='凉鞋'?'<div class="tools">'+['圆头','方头','尖头'].map(t=>btn(t,"change(()=>draft.shoes.toe='"+t+"')",v.toe===t?'active':'')).join('')+'</div>':''}`:''}
 ${btn('调整脚踝与脚尖',"poseGroup='脚部';poseEditing=true;draft.mode=draft.mode||1;draw()",'outline')}
 <p class="muted">鞋型跟随脚部，随套装保存，不计入消费。</p></div>`
}
function setShoe(kind){
 change(()=>{draft.mode=draft.mode||1;draft.shoes=kind?{kind,color:draft.shoes?.color||'#30292a',height:draft.shoes?.height??52,toe:kind==='高跟鞋'?'尖头':'圆头'}:null})
}



const shirtDefaults={neck:'圆领',color:'#f9f6ed',sleeve:100,length:100,opacity:100}
function shirtTools(){
 const h=draft.shirt
 let html='<div class="tools">'+btn('无打底衫','change(()=>draft.shirt=null)',h?'':'active')+
 btn('穿上打底衫','change(()=>{draft.shirt=draft.shirt||copy(defaultShirt||shirtDefaults);draft.mode=draft.mode||1})',h?'active':'')+'</div>'
 if(h){
  const choices=(key,list)=>'<div class="tools">'+list.map(([t,v])=>btn(t,'change(()=>draft.shirt.'+key+'='+JSON.stringify(v)+')',h[key]===v?'active':'')).join('')+'</div>'
  html+=choices('neck',['圆领','V 领','高领'].map(t=>[t,t]))
  html+=choices('sleeve',[['无袖',0],['短袖',30],['七分袖',70],['长袖',100]])
  html+=choices('length',[['短款',78],['及腰',100],['长款',133]])
  html+=`<label>颜色<input type="color" value="${esc(h.color)}" onchange="change(()=>draft.shirt.color=this.value)"></label>
  <div class="tools">${['#f9f6ed','#1b1b1d','#b5afa8','#c59b84','#733d49','#435878'].map(c=>`<button aria-label="打底衫 ${c}" style="width:26px;height:26px;background:${c};border:1px solid #bbb" onclick="change(()=>draft.shirt.color='${c}')"></button>`).join('')}</div>`
  for(const [k,t,min,max] of [['sleeve','袖长',0,100],['length','衣长',55,145],['opacity','不透明度',5,100]]){
   html+=`<label>${t} <span>${Number(h[k])}%</span><input type="range" data-shirt="${k}" min="${min}" max="${max}" value="${Number(h[k])}" onpointerdown="record()" onkeydown="if(!event.repeat&&event.key.startsWith('Arrow'))record()" oninput="updateShirt(this)" onchange="draw()"></label>`
  }
 }
 return '<div class="shirtPanel">'+html+btn('设为默认打底衫','saveShirt()','outline')+'<p class="muted">跟随描点，随套装保存，不计入消费。</p></div>'
}
function updateShirt(input){
 draft.shirt[input.dataset.shirt]=+input.value
 input.previousElementSibling.textContent=input.value+'%'
 $('.stage.edit .body').outerHTML=body(currentBody(),draft.mode,draft.arms,draft.hose,draft.legs,draft.form,draft.hair,draft.feet,draft.shoes,draft.shirt)
}
function saveShirt(){defaultShirt=state.shirt=copy(draft.shirt);persist();note('默认打底衫已保存')}
function shirtMarkup(b,arms,form,h,half){
 if(!h||![h.sleeve,h.length,h.opacity].every(Number.isFinite))return ''
 const pts=armPoints(b,arms),outline=bodyPoints(b,form)
 const color=/^#[a-f0-9]{6}$/i.test(h.color)?h.color:'#f9f6ed'
 const id='shirt'+(++gradientId),t=geometry(b).shoulder-8
 const y=waistLine(b),hem=t+(y-t)*h.length/100
 const neckY=(outline[0][1]+outline[5][1])/2+4
 const neck=h.neck==='高领'?`M175 ${neckY-8} Q200 ${neckY-4} 225 ${neckY-8}`:
  h.neck==='V 领'?`M182 ${neckY} L200 ${neckY+54} L218 ${neckY}`:
  `M181 ${neckY} C181 ${neckY+33} 219 ${neckY+33} 219 ${neckY}`
 const cut=`${neck} L390 0 V${hem} H10 V0 Z`
 // Clip only the torso. Sleeves have their own cuff and follow the elbow.
 let art=`<defs><clipPath id="${id}"><path d="${cut}"/></clipPath></defs>
 <g clip-path="url(#${id})"><g transform="translate(200 -8)"><path d="${half(3,1)}"/><path transform="scale(-1 1)" d="${half(0,-1)}"/></g></g>`
 for(const n of [0,3]){
  const [s,e,w]=pts.slice(n,n+3)
  const dist=(a,z)=>Math.hypot(a[0]-z[0],a[1]-z[1])||1
  let left=(dist(s,e)+dist(e,w))*h.sleeve/100
  if(left<=0)continue
  for(const [a,z,r,q] of [[s,e,14.5,10.5],[e,w,10.5,6.6]]){
   const len=dist(a,z),k=Math.min(1,left/len),dx=z[0]-a[0],dy=z[1]-a[1]
   const point=(u,side)=>[a[0]+u*dx-dy*side*(r+(q-r)*u)/len,a[1]+u*dy+dx*side*(r+(q-r)*u)/len].join(',')
   art+=`<circle cx="${a[0]}" cy="${a[1]}" r="${r}"/><polygon points="${[point(0,1),point(k,1),point(k,-1),point(0,-1)].join(' ')}"/>`
   left-=len
   if(left<=0)break
  }
 }
 return `<g class="undershirt" fill="${color}" opacity="${h.opacity/100}">${art}</g>`
}


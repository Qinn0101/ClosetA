const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
function loadImage(src){return new Promise((resolve,reject)=>{let img=new Image;img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
async function readPic(file){let url=URL.createObjectURL(file);try{return process(await loadImage(url))}finally{URL.revokeObjectURL(url)}}
function process(img,cut=false,index=-1){
let c=document.createElement('canvas'),k=Math.min(1,1300/Math.max(img.width,img.height)),w=c.width=index<0?img.width*k:418,h=c.height=index<0?img.height*k:418,g=c.getContext('2d')
if(index<0)g.drawImage(img,0,0,w,h);else g.drawImage(img,index%3*418,Math.floor(index/3)*418,418,418,0,0,418,418)
if(!cut)return c.toDataURL('image/webp',.9)
let data=g.getImageData(0,0,w,h),p=data.data,left=w,right=0,top=h,bottom=0
for(let j=0;j<w*h;j++){
let n=4*j,x=j%w,y=Math.floor(j/w),low=Math.min(p[n],p[n+1],p[n+2])
if(low>(index<0?235:246))p[n+3]=0
if(p[n+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
}
if(right<=left||bottom<=top)return c.toDataURL()
g.putImageData(data,0,0);let crop=g.getImageData(left,top,right-left+1,bottom-top+1);c.width=crop.width;c.height=crop.height;g.putImageData(crop,0,0);return c.toDataURL('image/webp',.94)
}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
function settings(){
pop('个人设置',`<div class="panel">${btn(Cloud.active?'管理加密云同步':'登录与云同步','Cloud.show()','outline')}</div><div class="wrap">${btn('身材档案','profile()','primary')+btn('订单分摊','splitOrder()','outline')}</div><hr><label>自定义封面<input type="file" accept="image/*" onchange="coverFile(this.files[0])"></label>${btn('恢复默认封面','delete state.cover;persist();go(page,true)')}<hr><div>衣物分类</div><div class="tools">${state.cats.map((c,n)=>btn(esc(c)+' ×','dropCat('+n+')')).join('')}</div><form class="row"><input placeholder="添加分类" required maxlength="16"><button class="outline">添加</button></form><hr>
<h3>本地数据</h3><p class="muted">${Cloud.active?'当前操作对象为云衣橱，恢复备份会同步到其他设备。':'照片、身材和购买记录仅存于本浏览器。'}清除网站数据前请备份。备份含私人资料，请妥善保管。</p>${btn('导出完整备份','backup()','outline')}<label>从备份恢复<input type="file" accept=".json" onchange="restore(this.files[0])"></label><br>${state.items.some(i=>i.demo)?btn('清除示例数据','clearDemo()','danger'):''}`)
$('dialog form').onsubmit=e=>{e.preventDefault();let v=e.target.querySelector('input').value.trim();if(v&&!state.cats.includes(v)&&v!=='全部'){state.cats.push(v);persist();go(page,true);settings()}}
}
async function coverFile(file){if(file){state.cover=await readPic(file);persist();go(0)}}
function dropCat(n){if(state.items.some(i=>i.cat===state.cats[n])||state.cats.length===1)return alert('保留使用中的分类及最后一个分类');state.cats.splice(n,1);category='全部';persist();go(page,true);settings()}
function backup(){
 if(Cloud.active&&!confirm('备份包含照片和身材等私人信息，导出的 JSON 文件没有加密。确认下载？'))return
 download(new Blob([JSON.stringify(state)],{type:'application/json'}),'ClosetA-'+today()+'.json')
}
async function restore(file){if(!file)return;try{
let v=JSON.parse(await file.text());validateWardrobe(v)
if(confirm('备份将替换现有衣橱和身材档案，继续？')){await prepareItems(v);completeDemo(v);state=v;defaultHose=state.hose||null;defaultHair=state.hair||null;defaultShirt=state.shirt||null;persist();draft=fresh();single='';sel=-1;undo=[];redo=[];go(0)}
}catch{alert('无法读取此备份，请选择 ClosetA 导出的 JSON 文件')}}
function clearDemo(){if(confirm('清除示例单品和包含示例单品的套装？个人单品将保留。')){state.looks=state.looks.filter(l=>l.layers.every(x=>!item(x.id).demo));state.items=state.items.filter(i=>!i.demo);draft=fresh();single='';sel=-1;undo=[];redo=[];persist();go(1)}}
function splitOrder(){
let orders=[...new Set(state.items.map(i=>i.order).filter(Boolean))]
if(!orders.length)return pop('订单分摊','请先在属于同一笔订单的单品中填写相同的关联订单号。')
pop('订单分摊',`<form>${select('订单号','order',orders)+field('订单实付','total','','number','required')+select('分摊方式','method',['按原价比例','平均分摊'])}<p id="parts"></p><p class="muted">赠品不参与分摊。手动分摊可直接编辑各单品实付。</p><button class="primary">保存分摊</button></form>`)
let f=$('dialog form'),list
function update(){let a=state.items.filter(i=>i.order===f.elements.order.value);list=a.filter(i=>i.role!=='赠品');$('#parts').textContent=a.map(i=>i.name+' '+money(i.paid)).join(' · ');f.elements.total.value=sum(a).toFixed(2)}
update();f.elements.order.onchange=update
f.onsubmit=e=>{e.preventDefault();let n=Math.round(f.elements.total.value*100),weights=list.map(i=>f.elements.method.selectedIndex?1:+i.orig);if(!list.length||weights.some(x=>!x))return alert('请补全非赠品原价或选择平均分摊');let total=weights.reduce((a,b)=>a+b),prev=0,acc=0;list.forEach((i,j)=>{acc+=weights[j];let end=Math.round(n*acc/total);i.paid=((end-prev)/100).toFixed(2);prev=end});persist();go(page,true);note('分摊已保存')}
}
function profile(b=copy(state.body)){
let params=[['身高 cm',140,195],['腿长 · 腰线至地面 cm',65,120],['肩宽 cm',28,60],['腰宽 cm',18,50],['胯宽 cm',24,60],['体脂率 %',8,55],['腰臀比',.55,1.2]]
pop('身材档案',`<form><div class="profile"><div class="stage" id="model">${body(b,1,null,defaultHose,null,null,defaultHair,null,null,defaultShirt)+frontHair({body:b,mode:1,hair:defaultHair})+footSvg({body:b,mode:1,hose:defaultHose})}</div><div>${params.map(([t,min,max],i)=>`<label>${t}<div class="row"><input type="range" min="${min}" max="${max}" step="${i===6?.01:1}" value="${b[i]}" data-i="${i}"><input style="width:90px" type="number" required min="${min}" max="${max}" step="${i===6?.01:1}" value="${b[i]}" data-i="${i}"></div></label>`).join('')}</div></div><p class="muted">二维比例参考。腰臀比为腰围与臀围之比，体脂率仅辅助调整曲线。已保存套装保留原构图。</p><div class="between">${btn('恢复默认','profile(copy(defaults))')}<button class="primary">保存身材</button></div></form>`)
let f=$('dialog form')
f.oninput=e=>{let t=e.target,n=t.dataset.i;if(!t.validity.valid)return;b[n]=+t.value;t.parentNode.querySelectorAll('input').forEach(a=>{if(a!==t)a.value=t.value});$('#model').innerHTML=body(b,1,null,defaultHose,null,null,defaultHair,null,null,defaultShirt)+frontHair({body:b,mode:1,hair:defaultHair})+footSvg({body:b,mode:1,hose:defaultHose})}
f.onsubmit=e=>{e.preventDefault();if(b[1]>b[0]*.68)return alert('请检查腿长与身高比例');const dy=waistLine(b)-waistLine(currentBody());for(const d of [draft,...undo,...redo]){if(d.body)d.body=copy(b);d.layers.forEach(x=>x.y+=dy)}if(single&&!previous.draft.body)previous.draft.layers.forEach(x=>x.y+=dy);state.body=b;persist();modal.close();if(page===2)draw();note('身材档案已更新')}
}
const eligible=()=>state.items.filter(i=>i.status!=='已退货'&&!i.deal?.includes('他人赠礼'))
const stats=a=>a.map(([x,t])=>`<div><b>${x}</b>${t}</div>`).join('')
let breakdown=[]
function insights(year='',q='',dim='时间',metric='消费金额'){
let all=eligible(),dated=all.filter(i=>i.date),years=[...new Set([today().slice(0,4),...dated.map(i=>i.date.slice(0,4))])].sort().reverse()
if(!year)year=years[0]
let quarter=i=>'Q'+Math.ceil(+i.date.slice(5,7)/3)
if(year==='全部年份')q=''
let a=dated.filter(i=>(year==='全部年份'||i.date.startsWith(year))&&(!q||q==='全年'||quarter(i)===q)),priced=a.filter(i=>+i.orig>0&&i.paid!==''),total=sum(a),orig=sum(priced),paid=sum(priced)
let key=i=>dim==='时间'?year==='全部年份'?i.date.slice(0,4):q&&q!=='全年'?i.date.slice(5,7)+' 月':quarter(i):i[{'品类':'cat','品牌':'brand','渠道':'channel','优惠组合':'deal','季节':'season','颜色':'color'}[dim]]||'未填写'
let keys=dim==='时间'?(year==='全部年份'?years:q&&q!=='全年'?[1,2,3].map(n=>String((+q[1]-1)*3+n).padStart(2,'0')+' 月'):['Q1','Q2','Q3','Q4']):[...new Set(a.map(key))]
breakdown=keys.map(k=>a.filter(i=>key(i)===k))
main.innerHTML=`<div class="section">${head('Wardrobe Insights','衣橱洞察')}<form class="wrap">${select('年份','year',['全部年份',...years],year)+(year==='全部年份'?'':select('季度','q',['全年','Q1','Q2','Q3','Q4'],q))+select('分析维度','dim',['时间','品类','品牌','渠道','优惠组合','季节','颜色'],dim)+select('占比','metric',['消费金额','购买件数'],metric)}</form>
<div class="summary">${stats([[money(total),'净消费'],[a.length,'购入件数'],[money(orig-paid),'节省金额'],[orig?(paid/orig*10).toFixed(1)+' 折':'—','综合折扣']])}</div><hr><h2>${dim==='时间'?(year==='全部年份'?'年度':q&&q!=='全年'?'月度':'季度'):dim}构成</h2>
${keys.map((k,j)=>{let list=breakdown[j],by=metric==='消费金额',den=by?total:a.length,p=den?(by?sum(list):list.length)*100/den:0;return `<div class="between">${btn(esc(k)+' ↗','showGroup('+j+')')}<span>${list.length} 件　${money(sum(list))}　<b>${den?p.toFixed(1)+'%':'—'}</b></span></div><div class="bar"><i style="width:${p}%"></i></div>`}).join('')}
<p class="muted">按购买日期统计，已退货和他人赠礼不计入。含随单赠品 ${a.filter(i=>i.role==='赠品').length} 件，实付待补 ${a.filter(i=>i.paid==='').length} 件。仅原价和实付齐全的单品参与折扣计算。</p>${btn('日期待补 · '+(all.length-dated.length)+' 件','showGroup(-1)')}${demoText()}</div>`
$('main form').onchange=e=>{let f=e.currentTarget.elements;insights(f.year.value,f.q?.value,f.dim.value,f.metric.value)}
}
function showGroup(n){let a=n<0?eligible().filter(i=>!i.date):breakdown[n];pop('购买明细',a.map(i=>btn(esc(i.name)+' · '+money(i.paid),`detail('${i.id}')`,'chip')).join(' ')||'暂无记录')}
async function seed(){
let img=await loadImage(sheet),year=today().slice(0,4)
state={body:copy(defaults),cats:[...cats],looks:[],items:['奶油白绞花针织衫','炭黑色阔腿西裤','酒红色皮革腋下包','蓝白条纹衬衫','水洗直筒牛仔裤','尖头细跟单鞋','卡其色长款风衣','樱桃红针织开衫','黑色缎面半裙'].map((name,n)=>{
let paid=[399,299,699,229,329,499,899,359,269][n],orig=n%3===1?paid+200:paid
return {id:'demo'+n,name,demo:true,cat:cats[[0,1,5,0,1,4,3,0,1][n]],pic:process(img,true,n),paid:String(paid),orig:String(orig),date:year+'-'+String(12-n*1-(n>5?2:0)).padStart(2,'0')+'-01',deal:paid===orig?'原价购买':'直接折扣',fav:n===2}})}
await prepareItems(state);let layers=[1,0,2,5].map(n=>placed(state.items[n]))
state.looks.push({...fresh(),id:'example',name:'冬日通勤',heel:'可搭配',shoe:'黑色尖头单鞋',height:'5 cm',body:copy(defaults),layers})
completeDemo(state);persist()
}
let request=indexedDB.open('ClosetA',1)
request.onupgradeneeded=()=>request.result.createObjectStore('store')
request.onerror=()=>main.textContent='无法打开本地衣橱，请允许浏览器使用网站存储。'
request.onsuccess=()=>{db=request.result;let read=db.transaction('store').objectStore('store').get('data');read.onsuccess=async()=>{state=read.result;if(!state)await seed();else {await prepareItems(state);if(completeDemo(state))persist()}defaultHose=state.hose||null;defaultHair=state.hair||null;defaultShirt=state.shirt||null;draft=fresh();go(0);Cloud.onReady?.()}}

function completeDemo(data){
 if(data.demoDetails)return false
 const sample=n=>data.items.find(i=>i.demo&&i.id==='demo'+n)
 if(!data.items.some(i=>i.demo))return false
 data.palette={奶油白:'#f4ead4',炭黑:'#343437',酒红:'#772438',雾蓝:'#a5bddf',牛仔蓝:'#587795',樱桃红:'#b91f34',...data.palette}
 const rows=[
 ['COS','M','针织衫','奶油白',[],'秋冬','保暖、简约','圆领绞花，适合搭配高腰裤。'],
 ['Theory','S','西裤','炭黑',['黑色'],'四季','商务、通勤','垂坠阔腿版型，搭配尖头鞋。'],
 ['FURLA','均码','肩包','酒红',['金色','棕色'],'四季','复古、约会','金色扣饰，可搭配深色外套。'],
 ['UNIQLO','S','衬衫','雾蓝',['白色'],'春夏秋','条纹、通勤','蓝白细条纹，衬衫下摆可塞入裤腰。'],
 ['Levi’s','26','牛仔裤','牛仔蓝',['银色','棕色'],'四季','日常、休闲','直筒水洗款，搭配短款针织衫。'],
 ['CHARLES & KEITH','37','高跟鞋','黑色',['米色'],'春夏秋','通勤、正式','尖头细跟，跟高约 5 cm。'],
 ['H＆M','S','风衣','卡其色',['棕色','黑色'],'春秋','通勤、防风','双排扣风衣，配同色腰带。'],
 ['MANGO','M','开衫','樱桃红',['金色'],'春秋','复古、休闲','金色纽扣，配蓝色牛仔裤。'],
 ['ZARA','S','半身裙','黑色',[],'春夏秋','约会、简约','缎面长裙，可搭配短开衫。']
 ]
 rows.forEach(([brand,size,sub,color,accents,season,tags,memo],n)=>{
  const i=sample(n);if(!i)return
  const channel=['品牌官网','线下门店','天猫'][n%3]
  for(const [k,v] of Object.entries({brand,size,sub,color,accents,season,tags,memo,channel,shop:brand+(channel==='线下门店'?' 专柜':' 官方店'),status:'正常使用',role:'普通单品'})){
   if(!i[k])i[k]=v
  }
 })
 for(const [id,name,ids,tags,heel,memo] of [
  ['demobusiness','商务套装1',[1,3,6,5],'春秋、商务','可搭配','衬衫束进裤腰，风衣敞开穿。'],
  ['demowork','通勤套装2',[4,0,6,2],'秋季、通勤','不需要','奶油白针织搭配卡其风衣，酒红包点缀。'],
  ['demodate','周末约会',[8,7,2,5],'春季、约会','可搭配','红色短开衫搭配黑色长裙。']
 ]){
  if(!ids.every(sample)||data.looks.some(l=>l.id===id))continue
  const layers=ids.map(n=>{
   const x=placed(sample(n),defaults)
   if(n===6){x.opening=[50,21,14,28,100];x.h=335;x.w=x.h*sample(n).ratio;x.y=345}
   return x
  })
  data.looks.push({id,name,mode:1,bg:'#ffffff',body:copy(defaults),layers,tags,heel,memo,height:ids.includes(5)?'5 cm':'',shoe:ids.includes(5)?'黑色尖头细跟鞋':''})
 }
 data.demoDetails=true
 return true
}

function validateWardrobe(v){
JSON.stringify(v,(k,val)=>{if(['id','bg','a','x','y','w','h','dx','dy','mode','body','orig','paid'].includes(k)&&typeof val==='string'&&!/^[a-z0-9.#]*$/i.test(val))throw Error();return val})
const validPic=s=>/^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(s),key=s=>/^[a-z0-9]+$/i.test(s)
if(!Array.isArray(v.items)||!Array.isArray(v.cats)||v.body.length!==7||!v.body.every(Number.isFinite)||!Array.isArray(v.body)||v.cover&&!validPic(v.cover)||!v.items.every(i=>key(i.id)&&typeof i.date==='string'&&validPic(i.pic)&&(!i.closed||validPic(i.closed))&&(!i.pos||[i.pos.w,i.pos.h,i.pos.a,i.pos.dx,i.pos.dy].every(Number.isFinite))&&(!i.raw||validPic(i.raw)))||!v.looks.every(l=>key(l.id)&&/^#[\da-f]{6}$/i.test(l.bg)&&l.layers.every(x=>v.items.some(i=>i.id===x.id)&&[x.x,x.y,x.a,x.w,x.h].every(Number.isFinite))&&Array.isArray(l.body)&&l.body.length===7&&l.body.every(Number.isFinite)))throw Error()

}

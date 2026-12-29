// User-scoped transport and optimistic concurrency. All media is immutable.
function closetTransport(client,user){
 const table=()=>client.from('closeta_vaults')
 const bucket=client.storage.from('closeta-private')
 const check=r=>{if(r.error)throw r.error;return r.data}
 return {
  async read(fields='*'){
   return check(await table().select(fields).eq('owner_id',user).maybeSingle())
  },
  async write(record,revision){
   const query=revision?table().update(record).eq('owner_id',user).eq('revision',revision):
    table().insert({...record,owner_id:user})
   const result=await query.select('revision').maybeSingle()
   if(result.error?.code==='23505')return false
   return !!check(result)
  },
  async put(id,bytes){
   const payload=new Blob([bytes],{type:'application/octet-stream'})
   check(await bucket.upload(user+'/'+id,payload,{contentType:payload.type,upsert:false}))
  },
  async get(id){
   const blob=check(await bucket.download(user+'/'+id))
   return new Uint8Array(await blob.arrayBuffer())
  },
  async remove(ids){
   if(ids.length)check(await bucket.remove(ids.map(id=>user+'/'+id)))
  },
  listen(cb){
   const ch=client.channel('closeta-'+user)
    .on('postgres_changes',{event:'*',schema:'public',table:'closeta_vaults',filter:'owner_id=eq.'+user},cb)
    .subscribe()
   return ()=>client.removeChannel(ch)
  }
 }
}
function queueRecord(name,value){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('store',value===undefined?'readonly':'readwrite')
  const store=tx.objectStore('store')
  const req=value===undefined?store.get(name):value===null?store.delete(name):store.put(value,name)
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function wardrobeSession({owner,key,envelope,transport,revision,index={},notify,canPull,accept,validate}){
 const V=ClosetVault,queue='pending/'+owner
 let serial=Promise.resolve(),dirty=false,conflict=false,generation=0,retry=null,stopped=false
 let latest=null,stored=true,status='已同步',running=false
 const signal=s=>{status=s;notify(s)}
 function next(job){
  serial=serial.then(job).catch(()=>{
   signal(!stored?'本机暂存失败，请导出备份':'连接或同步失败，等待重试')
  })
  return serial
 }
 async function cache(){
  const version=generation
  const data=await V.seal(key,{latest,revision,index},queue)
  await queueRecord(queue,{envelope,data})
  if(version===generation)stored=true
 }
 function save(doc){
  const snapshot=structuredClone(doc)
  generation++;dirty=true;stored=false;signal('正在加密')
  next(async()=>{
   latest=snapshot
   stored=false
   await cache()
   signal(conflict?'存在版本冲突':'已加密，待上传')
  })
  clearTimeout(retry);retry=setTimeout(sync,1500)
 }
 async function fetchData(row){
  const manifest=await V.open(key,row.ciphertext,owner+'/v/'+row.revision)
  const doc=await V.unpack(key,owner,manifest,transport.get)
  await validate(doc)
  return {doc,index:manifest.index}
 }
 async function push(version,expected){
  const snapshot=latest
  if(!stored)await cache()
  const packed=await V.pack(key,owner,snapshot,index,transport.put)
  if(version!==generation||stopped)return
  const ciphertext=await V.seal(key,packed,owner+'/v/'+(expected+1))
  const wrote=await transport.write({revision:expected+1,envelope,ciphertext},expected)
  if(!wrote){conflict=true;signal('存在版本冲突');return}
  revision=expected+1
  const obsolete=Object.entries(index).filter(([hash])=>!packed.index[hash]).map(([,id])=>id)
  index=packed.index
  if(version===generation){
   await queueRecord(queue,null)
   if(version===generation){
    dirty=false;latest=null;conflict=false;signal('已同步')
   }
  }
  if(obsolete.length)await transport.remove(obsolete).catch(()=>{})
 }
 async function pull(row,version,forced){
  if(!row||row.envelope.salt!==envelope.salt){conflict=true;signal('云端已重建，请重新登录');return}
  if(!forced&&!canPull()){signal('有云端更新');return}
  const incoming=await fetchData(row)
  if(stopped||version!==generation||(!forced&&!canPull())){signal('有云端更新');return}
  await queueRecord(queue,null)
  if(stopped||version!==generation||(!forced&&!canPull()))return
  revision=row.revision;index=incoming.index;dirty=false;conflict=false;latest=null
  accept(incoming.doc);signal('已同步')
 }
 function sync(){
  if(stopped||running||conflict)return serial
  running=true
  return next(async()=>{
   if(stopped)return
   const version=generation
   const remote=await transport.read('revision,envelope')
   if(version!==generation||stopped)return
   if((remote?.revision||0)!==revision||remote&&remote.envelope.salt!==envelope.salt){
    if(dirty){conflict=true;signal('存在版本冲突');return}
    return pull(await transport.read(),version,false)
   }
   if(dirty){signal('上传中');await push(version,revision)}
   else signal('已同步')
  }).finally(()=>{running=false})
 }
 return {
  save,sync,fetchData,
  async resume(record){
   const data=await V.open(key,record.data,queue)
   await validate(data.latest)
   revision=data.revision;index=data.index;latest=data.latest;dirty=true
   return latest
  },
  setIndex(v){index=v},
  resolve(local){
   return next(async()=>{
    const version=generation,row=await transport.read()
    if(!local)return pull(row,version,true)
    if(!dirty||!row||row.envelope.salt!==envelope.salt){signal('云端已重建，请重新登录');return}
    const remote=await V.open(key,row.ciphertext,owner+'/v/'+row.revision)
    if(!confirm('使用本机版本替换云端第 '+row.revision+' 版？云端独有的修改会丢失。'))return
    index={...remote.index};await push(version,row.revision)
   })
  },
  async stop(){clearTimeout(retry);stopped=true;await serial;return !dirty||stored},
  get status(){return status},get revision(){return revision},get dirty(){return dirty},
  get conflict(){return conflict},get stored(){return stored}
 }
}

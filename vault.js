// Only ciphertext and wrapped keys cross the network. The SDK never receives the passphrase.
const ClosetVault = (() => {
 const enc=new TextEncoder(),dec=new TextDecoder()
 const bytes=s=>enc.encode(s)
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 function b64(data){
  const a=new Uint8Array(data)
  let s=''
  for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384))
  return btoa(s)
 }
 const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
 async function derive(secret,salt){
  const material=await crypto.subtle.importKey('raw',bytes(secret),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un64(salt),iterations:600000},
   material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
 async function encrypt(key,plain,context){
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(context)},key,plain)
  const result=new Uint8Array(12+data.byteLength)
  result.set(iv);result.set(new Uint8Array(data),12)
  return result
 }
 async function decrypt(key,data,context){
  return crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:bytes(context)},key,data.subarray(12))
 }
 async function create(owner,secret){
  const root=random(32),rescue=random(32),salt=b64(random(16))
  const envelope={v:1,salt,
   password:b64(await encrypt(await derive(secret,salt),root,owner+'/password')),
   rescue:b64(await encrypt(await aes(rescue),root,owner+'/rescue'))}
  return {envelope,recovery:b64(rescue),key:await aes(root)}
 }
 async function unlock(owner,envelope,secret,recover){
  if(envelope.v!==1)throw Error('Unsupported vault')
  const method=recover?'rescue':'password'
  const wrapping=recover?await aes(un64(secret.trim())):await derive(secret,envelope.salt)
  return aes(await decrypt(wrapping,un64(envelope[method]),owner+'/'+method))
 }
 const seal=async(key,value,context)=>b64(await encrypt(key,bytes(JSON.stringify(value)),context))
 const open=async(key,value,context)=>JSON.parse(dec.decode(await decrypt(key,un64(value),context)))
 // Only these image fields are detached. The digest index stays inside the encrypted manifest.
 function eachImage(data){
  const slots=[]
  if(data.cover)slots.push([data,'cover'])
  for(const i of data.items)for(const field of ['pic','raw','closed'])if(i[field])slots.push([i,field])
  return slots
 }
 async function pack(key,owner,data,known,put){
  const doc=structuredClone(data),index={}
  for(const [obj,k] of eachImage(doc)){
   const value=bytes(obj[k])
   const digest=b64(await crypto.subtle.digest('SHA-256',value))
   let id=index[digest]||known[digest]
   if(!id){
    id=crypto.randomUUID()
    await put(id,await encrypt(key,value,owner+'/image/'+id))
    known[digest]=id
   }
   obj[k]=index[digest]=id
  }
  return {doc,index}
 }
 async function unpack(key,owner,manifest,get){
  const {doc,index}=manifest,cache=new Map()
  for(const [obj,k] of eachImage(doc)){
   const id=obj[k]
   if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Invalid media reference')
   if(!cache.has(id)){
    const plain=await decrypt(key,await get(id),owner+'/image/'+id)
    if(index[b64(await crypto.subtle.digest('SHA-256',plain))]!==id)throw Error('Media mismatch')
    cache.set(id,dec.decode(plain))
   }
   obj[k]=cache.get(id)
  }
  return doc
 }
 return {create,unlock,seal,open,pack,unpack}
})()

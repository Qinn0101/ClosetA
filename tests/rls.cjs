const {PGlite}=require('@electric-sql/pglite')
const fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const pg=new PGlite()
 try{
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002'
 await pg.exec(`create role anon;create role authenticated;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
 grant usage on schema auth,storage to authenticated;
 grant all on storage.objects to authenticated;
 create publication supabase_realtime;`)
 const sql=fs.readFileSync('supabase/closeta.sql','utf8')
 await pg.exec(sql);await pg.exec(sql)
 await pg.exec(`set role authenticated;set test.uid='${a}';
 insert into public.closeta_vaults(revision,envelope,ciphertext) values(1,'{}',repeat('x',50));
 insert into storage.objects values ('closeta-private','${a}/file');`)
 const rows=async q=>(await pg.query(q)).rows.length
 assert.equal(await rows('select * from storage.objects'),1)
 assert.equal(await rows('update closeta_vaults set revision=2 where revision=1 returning *'),1)
 assert.equal(await rows('update closeta_vaults set revision=2 where revision=1 returning *'),0)
 await assert.rejects(pg.query('update closeta_vaults set revision=5'))
 await pg.exec(`set test.uid='${b}'`)
 for(const q of ['select * from closeta_vaults','select * from storage.objects','delete from storage.objects returning *','update closeta_vaults set revision=3 returning *','delete from closeta_vaults returning *'])assert.equal(await rows(q),0)
 await assert.rejects(pg.query(`insert into storage.objects values('closeta-private','${a}/file2')`))
 await assert.rejects(pg.query(`insert into closeta_vaults values('${a}',1,'{}',repeat('x',50))`))
 await pg.exec('reset role;set role anon')
 await assert.rejects(pg.query('select * from closeta_vaults'))
 console.log('PASS SQL migrations, RLS, private media, version checks')
 }finally{await pg.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})

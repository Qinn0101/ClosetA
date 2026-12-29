-- Run in a dedicated Supabase project's SQL Editor. Re-runnable.
begin;
create table if not exists public.closeta_vaults (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  envelope jsonb not null check (jsonb_typeof(envelope) = 'object'),
  ciphertext text not null check (length(ciphertext) between 40 and 12000000)
);
alter table public.closeta_vaults enable row level security;
revoke all on public.closeta_vaults from public, anon, authenticated;
grant select, insert, delete on public.closeta_vaults to authenticated;
grant update (revision,envelope,ciphertext) on public.closeta_vaults to authenticated;
drop policy if exists closeta_owner on public.closeta_vaults;
create policy closeta_owner on public.closeta_vaults for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Enforce monotonically increasing revisions in addition to the client's CAS.
create or replace function public.closeta_check_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.revision <> 1)
     or (tg_op = 'UPDATE' and new.revision <> old.revision + 1) then
    raise exception 'Invalid ClosetA revision';
  end if;
  return new;
end;
$$;
revoke all on function public.closeta_check_revision() from public, anon, authenticated;
drop trigger if exists closeta_revision on public.closeta_vaults;
create trigger closeta_revision before insert or update on public.closeta_vaults
  for each row execute function public.closeta_check_revision();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('closeta-private','closeta-private',false,26214400,array['application/octet-stream'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit,
 allowed_mime_types=excluded.allowed_mime_types;

-- Immutable encrypted objects. No UPDATE policy, no public URLs.
drop policy if exists closeta_read on storage.objects;
drop policy if exists closeta_write on storage.objects;
drop policy if exists closeta_remove on storage.objects;
create policy closeta_read on storage.objects for select to authenticated
 using (bucket_id='closeta-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy closeta_write on storage.objects for insert to authenticated
 with check (bucket_id='closeta-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy closeta_remove on storage.objects for delete to authenticated
 using (bucket_id='closeta-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

do $$
begin
 if not exists (select from pg_publication_tables where pubname='supabase_realtime'
                 and schemaname='public' and tablename='closeta_vaults') then
   alter publication supabase_realtime add table public.closeta_vaults;
 end if;
end;
$$;
commit;

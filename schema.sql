-- ============================================================
-- halfbrain · schema Supabase
-- Incolla tutto nel SQL Editor del progetto e premi Run.
-- Si può rieseguire senza danni.
-- ============================================================

create extension if not exists pg_cron;

-- ---------- Tabelle ----------

create table if not exists public.brains (
  id         uuid primary key default gen_random_uuid(),
  code       text unique not null,
  half_a     uuid not null,
  half_b     uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  brain_id   uuid not null references public.brains(id) on delete cascade,
  sender     uuid not null default auth.uid(),
  body       text check (char_length(body) <= 4000),
  file_path  text,
  file_name  text,
  file_type  text,
  file_size  bigint,
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  check (body is not null or file_path is not null)
);
create index if not exists messages_brain_created on public.messages (brain_id, created_at);
create index if not exists messages_read_at on public.messages (read_at);

create table if not exists public.status (
  brain_id   uuid not null references public.brains(id) on delete cascade,
  user_id    uuid not null,
  available  boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (brain_id, user_id)
);

-- File da rimuovere dallo Storage dopo la cancellazione del messaggio
create table if not exists public.orphan_files (
  path       text primary key,
  brain_id   uuid not null,
  created_at timestamptz not null default now()
);

-- ---------- Funzioni ----------

create or replace function public.is_member(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from brains
    where id = b and (half_a = auth.uid() or half_b = auth.uid())
  );
$$;

create or replace function public.create_brain()
returns public.brains language plpgsql security definer set search_path = public as $$
declare
  b brains;
  c text;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  loop
    c := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    begin
      insert into brains (code, half_a) values (c, auth.uid()) returning * into b;
      exit;
    exception when unique_violation then
      -- codice già esistente: ne genera un altro
    end;
  end loop;
  return b;
end $$;

create or replace function public.join_brain(p_code text)
returns public.brains language plpgsql security definer set search_path = public as $$
declare
  b brains;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  update brains
     set half_b = auth.uid()
   where code = upper(trim(p_code))
     and half_b is null
     and half_a <> auth.uid()
  returning * into b;
  if b.id is null then raise exception 'Codice non valido o già usato'; end if;
  return b;
end $$;

-- Il timer delle 3 ore parte qui: solo chi riceve può segnare come letto
create or replace function public.mark_read(ids uuid[])
returns setof public.messages language sql security definer set search_path = public as $$
  update messages
     set read_at = now()
   where id = any(ids)
     and read_at is null
     and sender <> auth.uid()
     and is_member(brain_id)
  returning *;
$$;

create or replace function public.purge_expired()
returns void language sql security definer set search_path = public as $$
  delete from messages where read_at < now() - interval '3 hours';
$$;

-- Quando un messaggio con allegato sparisce, il percorso del file finisce qui
create or replace function public.on_message_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.file_path is not null then
    insert into orphan_files (path, brain_id)
    values (old.file_path, old.brain_id)
    on conflict do nothing;
  end if;
  return old;
end $$;

drop trigger if exists messages_after_delete on public.messages;
create trigger messages_after_delete
  after delete on public.messages
  for each row execute function public.on_message_delete();

-- L'app chiede i file orfani del proprio cervello e li elimina dallo Storage
create or replace function public.claim_orphans()
returns table (path text) language sql security definer set search_path = public as $$
  delete from orphan_files o where is_member(o.brain_id) returning o.path;
$$;

revoke execute on function public.create_brain()      from public, anon;
revoke execute on function public.join_brain(text)    from public, anon;
revoke execute on function public.mark_read(uuid[])   from public, anon;
revoke execute on function public.purge_expired()     from public, anon;
revoke execute on function public.claim_orphans()     from public, anon;
grant  execute on function public.create_brain()      to authenticated;
grant  execute on function public.join_brain(text)    to authenticated;
grant  execute on function public.mark_read(uuid[])   to authenticated;
grant  execute on function public.purge_expired()     to authenticated;
grant  execute on function public.claim_orphans()     to authenticated;

-- ---------- Sicurezza (RLS) ----------

alter table public.brains       enable row level security;
alter table public.messages     enable row level security;
alter table public.status       enable row level security;
alter table public.orphan_files enable row level security;

drop policy if exists brains_select on public.brains;
create policy brains_select on public.brains for select to authenticated
  using (half_a = auth.uid() or half_b = auth.uid());

drop policy if exists brains_delete on public.brains;
create policy brains_delete on public.brains for delete to authenticated
  using (half_a = auth.uid() or half_b = auth.uid());

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
  using (is_member(brain_id));

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (is_member(brain_id) and sender = auth.uid() and read_at is null);

drop policy if exists status_select on public.status;
create policy status_select on public.status for select to authenticated
  using (is_member(brain_id));

drop policy if exists status_insert on public.status;
create policy status_insert on public.status for insert to authenticated
  with check (user_id = auth.uid() and is_member(brain_id));

drop policy if exists status_update on public.status;
create policy status_update on public.status for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and is_member(brain_id));

-- orphan_files: nessuna policy, si usa solo tramite le funzioni

-- ---------- Realtime ----------

do $$
declare t text;
begin
  foreach t in array array['brains', 'messages', 'status'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Storage per gli allegati (privato, max 25 MB) ----------

insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists halfbrain_files_select on storage.objects;
create policy halfbrain_files_select on storage.objects for select to authenticated
  using (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));

drop policy if exists halfbrain_files_insert on storage.objects;
create policy halfbrain_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));

drop policy if exists halfbrain_files_delete on storage.objects;
create policy halfbrain_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ---------- Pulizia automatica ogni 5 minuti ----------

select cron.unschedule(jobid) from cron.job where jobname = 'halfbrain-purge';
select cron.schedule(
  'halfbrain-purge',
  '*/5 * * * *',
  $job$
    delete from public.messages where read_at < now() - interval '3 hours';
    delete from public.orphan_files o
     where not exists (select 1 from public.brains b where b.id = o.brain_id);
  $job$
);

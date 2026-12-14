-- ============================================================
-- halfbrain · migrazione 002
-- Password condivisa al posto del codice, e GIF nei messaggi.
-- Incolla nel SQL Editor e premi Run. Si può rieseguire.
-- ============================================================

-- Il cervello si riconosce dall'impronta (SHA-256) della password,
-- mai dalla password in chiaro.
alter table public.brains add column if not exists pass_hash text;
alter table public.brains alter column code drop not null;
create unique index if not exists brains_pass_hash_key on public.brains (pass_hash);

-- GIF: un link a GIPHY dentro il messaggio
alter table public.messages add column if not exists gif_url text;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.messages'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%file_path IS NOT NULL%'
  loop
    execute format('alter table public.messages drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.messages
  add constraint messages_content_check
  check (body is not null or file_path is not null or gif_url is not null);

alter table public.messages drop constraint if exists messages_gif_check;
alter table public.messages
  add constraint messages_gif_check
  check (gif_url is null or gif_url ~ '^https://media[0-9]*\.giphy\.com/');

-- Entrare con la password:
-- - nessun cervello con questa password: lo crea, sei la prima metà
-- - c'è e manca l'altra metà: ti unisce
-- - ne fai già parte: ti riporta dentro
-- - è già completo con altre due persone: errore
create or replace function public.enter_brain(p_hash text)
returns public.brains language plpgsql security definer set search_path = public as $$
declare
  b brains;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Password non valida'; end if;

  select * into b from brains where pass_hash = p_hash for update;

  if b.id is null then
    insert into brains (code, half_a, pass_hash)
    values (null, auth.uid(), p_hash)
    returning * into b;
    return b;
  end if;

  if b.half_a = auth.uid() or b.half_b = auth.uid() then
    return b;
  end if;

  if b.half_b is null then
    update brains set half_b = auth.uid() where id = b.id returning * into b;
    return b;
  end if;

  raise exception 'Questa password è già usata da un altro cervello. Sceglietene un''altra.';
end $$;

revoke execute on function public.enter_brain(text) from public, anon;
grant  execute on function public.enter_brain(text) to authenticated;

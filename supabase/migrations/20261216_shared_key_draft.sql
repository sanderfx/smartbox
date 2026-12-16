-- SmartBox: migração planejada, executar no Supabase SQL Editor após revisão.
-- NÃO controla fechadura. A chave compartilhada é armazenada apenas como hash.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.smartbox_settings (
  id boolean primary key default true check (id),
  key_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.smartbox_key_attempts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  success boolean not null default false
);
alter table public.smartbox_settings enable row level security;
alter table public.smartbox_key_attempts enable row level security;
revoke all on public.smartbox_settings, public.smartbox_key_attempts from anon, authenticated;
create or replace function public.set_shared_delivery_key(p_key text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
  if length(p_key) < 10 or length(p_key) > 64 then
    raise exception 'A chave deve ter de 10 a 64 caracteres';
  end if;
  insert into public.smartbox_settings(id,key_hash,updated_at)
  values(true, extensions.crypt(p_key, extensions.gen_salt('bf', 12)), now())
  on conflict(id) do update set key_hash=excluded.key_hash, updated_at=now();
end; $$;
revoke all on function public.set_shared_delivery_key(text) from public;
grant execute on function public.set_shared_delivery_key(text) to authenticated;

create or replace function public.register_with_shared_key(
  p_key text, p_name text, p_doc text, p_doc_type text,
  p_company text, p_block integer, p_house text, p_quantity integer
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_hash text; v_id uuid; v_now time;
begin
  -- Horário de Brasília; a janela é inclusiva.
  v_now := (now() at time zone 'America/Sao_Paulo')::time;
  if v_now < time '08:00' or v_now > time '21:05' then
    raise exception 'Entregas disponíveis das 08:00 às 21:05';
  end if;
  -- Bloqueio global temporário após 5 erros nos últimos 10 minutos.
  -- Não é controle por dispositivo/IP; adicionar rate limit no gateway antes de uso real.
  if (select count(*) from public.smartbox_key_attempts
      where not success and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Muitas tentativas. Aguarde e contate a administração';
  end if;
  select key_hash into v_hash from public.smartbox_settings where id=true;
  if v_hash is null then raise exception 'Chave ainda não cadastrada'; end if;
  if p_key is null or extensions.crypt(p_key,v_hash) <> v_hash then
    insert into public.smartbox_key_attempts(success) values(false);
    raise exception 'Chave inválida';
  end if;
  if trim(coalesce(p_name,'')) = '' or p_doc !~ '^[0-9]{4}$'
    or p_doc_type not in ('CPF','RG') or p_quantity not between 1 and 50 then
    raise exception 'Dados de entrega inválidos';
  end if;
  if not exists(select 1 from public.units where block=p_block and house=trim(p_house)) then
    raise exception 'Unidade não cadastrada';
  end if;
  insert into public.deliveries(courier,doc,company,block,house,quantity)
    values(trim(p_name),p_doc,p_company,p_block,trim(p_house),p_quantity)
    returning id into v_id;
  insert into public.smartbox_key_attempts(success) values(true);
  return v_id;
end; $$;
revoke all on function public.register_with_shared_key(text,text,text,text,text,integer,text,integer) from public;
grant execute on function public.register_with_shared_key(text,text,text,text,text,integer,text,integer) to anon,authenticated;
-- Antes da produção: adicionar rate limiting por origem no gateway, sensor físico
-- e autorização de abertura separada. Esta função registra apenas a entrega.

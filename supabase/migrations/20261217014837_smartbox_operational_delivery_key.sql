-- SmartBox: registro operacional de entrega, sem acionamento de equipamento.
create schema smartbox_private;
revoke all on schema smartbox_private from public, anon, authenticated;
create table smartbox_private.delivery_setting (
 singleton boolean primary key default true check(singleton),
 key_hash text not null, changed_at timestamptz not null default now()
);
create table smartbox_private.failed_keys (
 attempted_at timestamptz not null default clock_timestamp()
);
create index smartbox_failed_keys_time_idx on smartbox_private.failed_keys(attempted_at);
alter table smartbox_private.delivery_setting enable row level security;
alter table smartbox_private.failed_keys enable row level security;
revoke all on smartbox_private.delivery_setting, smartbox_private.failed_keys from public, anon, authenticated;
alter table public.deliveries add column verification_status text not null default 'legacy'
 check(verification_status in ('legacy','declared','confirmed'));
alter table public.deliveries add column submission_id uuid unique;
alter table public.deliveries add column confirmed_at timestamptz;
create function smartbox_private.in_delivery_window(p_at timestamptz)
 returns boolean language sql stable set search_path='' as $$
 select (p_at at time zone 'America/Sao_Paulo')::time >= time '08:00'
 and (p_at at time zone 'America/Sao_Paulo')::time < time '21:05'
 $$;
revoke all on function smartbox_private.in_delivery_window(timestamptz) from public, anon, authenticated;
create function public.smartbox_set_key(p_key text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_key is null or p_key !~ '^[!-~]{12,64}$' then raise exception 'Use 12 a 64 caracteres ASCII sem espaços; escolha uma chave difícil de adivinhar'; end if;
 perform pg_advisory_xact_lock(736145, 1);
 insert into smartbox_private.delivery_setting(singleton,key_hash,changed_at)
 values(true,extensions.crypt(p_key,extensions.gen_salt('bf',12)),clock_timestamp())
 on conflict(singleton) do update set key_hash=excluded.key_hash,changed_at=excluded.changed_at;
 delete from smartbox_private.failed_keys;
end $$;
revoke all on function public.smartbox_set_key(text) from public, anon, authenticated;
grant execute on function public.smartbox_set_key(text) to authenticated;
create function public.smartbox_key_status() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 return exists(select 1 from smartbox_private.delivery_setting);
end $$;
revoke all on function public.smartbox_key_status() from public, anon, authenticated;
grant execute on function public.smartbox_key_status() to authenticated;

create function smartbox_private.register_delivery(
 p_at timestamptz,p_key text,p_submission uuid,p_name text,p_doc text,p_doc_type text,p_company text,p_block integer,p_house text,p_quantity integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare h text; d public.deliveries%rowtype; new_id uuid;
begin
 if not smartbox_private.in_delivery_window(p_at) then return jsonb_build_object('ok',false,'message','Recebimento disponível das 08h às 21h05 (horário de Brasília).'); end if;
 perform pg_advisory_xact_lock(736145, 1);
 delete from smartbox_private.failed_keys where attempted_at < clock_timestamp()-interval '5 minutes';
 if (select count(*) from smartbox_private.failed_keys)>=8 then return jsonb_build_object('ok',false,'message','Aguarde alguns minutos ou contate a administração.'); end if;
 select key_hash into h from smartbox_private.delivery_setting where singleton;
 if h is null then return jsonb_build_object('ok',false,'message','Recebimento ainda não configurado pela administração.'); end if;
 if p_key is null or p_key !~ '^[!-~]{12,64}$' or extensions.crypt(p_key,h) is distinct from h then
  insert into smartbox_private.failed_keys default values;
  return jsonb_build_object('ok',false,'message','Chave de entrega inválida.');
 end if;
 if p_submission is null or p_name is null or char_length(trim(p_name)) not between 2 and 100
  or p_doc is null or p_doc_type is null or p_doc_type not in ('RG','CPF')
  or (p_doc_type='CPF' and p_doc !~ '^[0-9]{4}$') or (p_doc_type='RG' and p_doc !~ '^[0-9]{3}[0-9X]$')
  or p_company is null or p_company not in ('Shopee','Mercado Livre','Magalu','Correios','Amazon','Outros')
  or p_block is null or p_block not between 1 and 8 or p_house is null or char_length(trim(p_house)) not between 1 and 20
  or p_quantity is null or p_quantity not between 1 and 50 then
  return jsonb_build_object('ok',false,'message','Dados inválidos. Confira o formulário.');
 end if;
 select * into d from public.deliveries where submission_id=p_submission;
 if found then
  if (d.courier,d.doc,d.doc_type,d.company,d.block,d.house,d.quantity) is not distinct from (trim(p_name),p_doc,p_doc_type,p_company,p_block,trim(p_house),p_quantity) then
   return jsonb_build_object('ok',true,'id',d.id);
  end if;
  return jsonb_build_object('ok',false,'message','Registro já usado; inicie uma nova entrega.');
 end if;
 if not exists(select 1 from public.units where block=p_block and house=trim(p_house)) then
  return jsonb_build_object('ok',false,'message','Destino não cadastrado. Contate a administração.');
 end if;
 insert into public.deliveries(courier,doc,doc_type,company,block,house,quantity,notification,verification_status,submission_id)
 values(trim(p_name),p_doc,p_doc_type,p_company,p_block,trim(p_house),p_quantity,'awaiting','declared',p_submission)
 returning id into new_id;
 return jsonb_build_object('ok',true,'id',new_id);
end $$;
revoke all on function smartbox_private.register_delivery(timestamptz,text,uuid,text,text,text,text,integer,text,integer) from public, anon, authenticated;
create function public.smartbox_register_delivery(p_key text,p_submission uuid,p_name text,p_doc text,p_doc_type text,p_company text,p_block integer,p_house text,p_quantity integer)
 returns jsonb language sql security definer set search_path='' as $$
 select smartbox_private.register_delivery(clock_timestamp(),p_key,p_submission,p_name,p_doc,p_doc_type,p_company,p_block,p_house,p_quantity)
 $$;
revoke all on function public.smartbox_register_delivery(text,uuid,text,text,text,text,integer,text,integer) from public, anon, authenticated;
grant execute on function public.smartbox_register_delivery(text,uuid,text,text,text,text,integer,text,integer) to anon, authenticated;
create function public.smartbox_confirm_delivery(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 update public.deliveries set verification_status='confirmed',confirmed_at=clock_timestamp()
 where id=p_id and verification_status='declared' and status='pending';
 return found;
end $$;
revoke all on function public.smartbox_confirm_delivery(uuid) from public, anon, authenticated;
grant execute on function public.smartbox_confirm_delivery(uuid) to authenticated;
-- A migração mantém endpoints anteriores durante a publicação coordenada.
-- Desativar o fluxo antigo após validar a interface nova e cadastrar a chave.

-- Compatibilidade durante implantação: o fluxo antigo para de aceitar códigos
-- automaticamente quando a administração cadastrar a primeira chave.
create or replace function public.register_v3(p_code uuid,p_name text,p_doc text,p_doc_type text,p_company text,p_block integer,p_house text,p_quantity integer)
 returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; d uuid;
begin
 perform pg_advisory_xact_lock(736145, 1);
 if exists(select 1 from smartbox_private.delivery_setting) then raise exception 'Fluxo antigo encerrado. Atualize a página e use a chave compartilhada.'; end if;
 delete from public.delivery_codes where id=p_code and expires_at>now() returning id into c;
 if c is null then raise exception 'Código inválido, utilizado ou expirado'; end if;
 if p_doc_type not in ('RG','CPF') then raise exception 'Documento inválido'; end if;
 insert into public.deliveries(courier,doc,doc_type,company,block,house,quantity,notification) values(trim(p_name),p_doc,p_doc_type,p_company,p_block,trim(p_house),p_quantity,'awaiting') returning id into d;
 return d;
end $$;
create or replace function public.make_delivery_code() returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
 if not public.is_admin() then raise exception 'Acesso negado'; end if;
 perform pg_advisory_xact_lock(736145, 1);
 if exists(select 1 from smartbox_private.delivery_setting) then raise exception 'A chave compartilhada já está ativa.'; end if;
 delete from public.delivery_codes where expires_at<now();
 insert into public.delivery_codes default values returning id into c;
 return c;
end $$;

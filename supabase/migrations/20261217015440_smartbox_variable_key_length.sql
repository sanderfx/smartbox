CREATE OR REPLACE FUNCTION public.smartbox_set_key(p_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_key is null or p_key !~ '^[!-~]{1,64}$' then raise exception 'Informe uma chave de 1 a 64 caracteres ASCII sem espaços; escolha uma chave difícil de adivinhar'; end if;
 perform pg_advisory_xact_lock(736145, 1);
 insert into smartbox_private.delivery_setting(singleton,key_hash,changed_at)
 values(true,extensions.crypt(p_key,extensions.gen_salt('bf',12)),clock_timestamp())
 on conflict(singleton) do update set key_hash=excluded.key_hash,changed_at=excluded.changed_at;
 delete from smartbox_private.failed_keys;
end $function$;

CREATE OR REPLACE FUNCTION smartbox_private.register_delivery(p_at timestamp with time zone, p_key text, p_submission uuid, p_name text, p_doc text, p_doc_type text, p_company text, p_block integer, p_house text, p_quantity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare h text; d public.deliveries%rowtype; new_id uuid;
begin
 if not smartbox_private.in_delivery_window(p_at) then return jsonb_build_object('ok',false,'message','Recebimento disponível das 08h às 21h05 (horário de Brasília).'); end if;
 perform pg_advisory_xact_lock(736145, 1);
 delete from smartbox_private.failed_keys where attempted_at < clock_timestamp()-interval '5 minutes';
 if (select count(*) from smartbox_private.failed_keys)>=8 then return jsonb_build_object('ok',false,'message','Aguarde alguns minutos ou contate a administração.'); end if;
 select key_hash into h from smartbox_private.delivery_setting where singleton;
 if h is null then return jsonb_build_object('ok',false,'message','Recebimento ainda não configurado pela administração.'); end if;
 if p_key is null or p_key !~ '^[!-~]{1,64}$' or extensions.crypt(p_key,h) is distinct from h then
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
end $function$;
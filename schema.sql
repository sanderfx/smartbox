-- SmartBox: protótipo de registro SIMULADO. Não controla fechaduras.
-- Execute uma vez em projeto novo. Não use dados reais durante o teste.
begin;
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.units (
 id uuid primary key default gen_random_uuid(), block integer not null check(block between 1 and 8),
 house text not null check(char_length(house) between 1 and 20),
 name1 text not null check(char_length(name1) between 1 and 100), phone1 text not null check(phone1 ~ '^[0-9]{10,15}$'),
 name2 text not null default '', phone2 text not null default '',
 check((name2='' and phone2='') or (char_length(name2) between 1 and 100 and phone2 ~ '^[0-9]{10,15}$')),
 unique(block,house));
create table public.deliveries (
 id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
 block integer not null, house text not null, courier text not null check(char_length(courier) between 2 and 100),
 doc text not null check(doc ~ '^[0-9]{4}$'), company text not null check(company in ('Shopee','Mercado Livre','Magalu','Correios','Amazon','Outros')),
 quantity integer not null check(quantity between 1 and 50), status text not null default 'pending' check(status in ('pending','collected')),
 notification text not null default 'simulated' check(notification='simulated'), foreign key(block,house) references public.units(block,house));
alter table public.admins enable row level security;
alter table public.units enable row level security;
alter table public.deliveries enable row level security;
revoke all on public.admins,public.units,public.deliveries from anon,authenticated;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.admins where user_id=auth.uid()); $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
grant select,insert,update on public.units to authenticated;
grant select on public.deliveries to authenticated;
grant update(status) on public.deliveries to authenticated;
create policy units_admin on public.units for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy deliveries_read on public.deliveries for select to authenticated using(public.is_admin());
create policy deliveries_update on public.deliveries for update to authenticated using(public.is_admin()) with check(public.is_admin());
create function public.register_simulated_delivery(p_name text,p_doc text,p_company text,p_block integer,p_house text,p_quantity integer) returns uuid language plpgsql security definer set search_path='' as $$
declare new_id uuid;
begin
 -- Connected testing is restricted to authorized administrators. Public portal uses local demo by default.
 if not public.is_admin() then raise exception 'Teste conectado exige login administrativo neste navegador'; end if;
 insert into public.deliveries(courier,doc,company,block,house,quantity) values(trim(p_name),p_doc,p_company,p_block,trim(p_house),p_quantity) returning id into new_id;
 return new_id;
end; $$;
revoke all on function public.register_simulated_delivery(text,text,text,integer,text,integer) from public;
grant execute on function public.register_simulated_delivery(text,text,text,integer,text,integer) to authenticated;
commit;
-- Após criar um usuário em Authentication > Users, execute separadamente:
-- insert into public.admins(user_id) select id from auth.users where email='SEU_EMAIL';

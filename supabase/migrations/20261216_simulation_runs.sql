-- SmartBox V3.2: sessões de SIMULAÇÃO; sem controle físico e sem dados de moradores.
-- Aplicar somente após revisar o banco existente; requer public.is_admin() e Supabase Auth.
begin;
create table public.smartbox_simulation_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  simulated_second integer not null check (simulated_second between 0 and 86399),
  simulated_phase text not null check (simulated_phase in ('locked','authorized','open','fault')),
  front_open boolean not null,
  simulated_online boolean not null,
  delivery_count integer not null check (delivery_count between 0 and 10000),
  packet_count integer not null check (packet_count between 0 and 500000),
  recent_event_count integer not null check (recent_event_count between 0 and 100),
  recent_alert_count integer not null check (recent_alert_count between 0 and recent_event_count),
  check ((simulated_phase in ('open','fault')) = front_open),
  check (packet_count between delivery_count and delivery_count * 50)
);
create index smartbox_simulation_runs_owner_created_idx
 on public.smartbox_simulation_runs(owner_id,created_at desc);
alter table public.smartbox_simulation_runs enable row level security;
revoke all on public.smartbox_simulation_runs from public, anon, authenticated;
grant select on public.smartbox_simulation_runs to authenticated;
grant insert (simulated_second, simulated_phase, front_open, simulated_online, delivery_count,
 packet_count,recent_event_count,recent_alert_count) on public.smartbox_simulation_runs to authenticated;
create policy simulation_runs_read_own_admin on public.smartbox_simulation_runs
 for select to authenticated using (owner_id=(select auth.uid()) and (select public.is_admin()));
create policy simulation_runs_insert_own_admin on public.smartbox_simulation_runs
 for insert to authenticated with check (owner_id=(select auth.uid()) and (select public.is_admin()));
commit;
-- Nenhuma permissão de UPDATE ou DELETE é concedida a clientes.
-- Não altera units, deliveries, registro de chaves nem notificações.

-- ============================================================================
-- Schema inicial do Sismanut2 — Usinagem II
-- Execute somente no projeto Supabase dedicado ao Sismanut2.
-- Não contém usuários nem registros copiados de outros projetos.
-- ============================================================================

-- 1) Tabelas com os campos usados pelo sistema de referência.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  ni_matricula text unique not null,
  nome_completo text not null,
  funcao text not null,
  created_at timestamptz not null default now(),
  constraint profiles_funcao_check check (funcao in (
    'Aprendizagem','Técnico','FIC','Docente','Instrutor',
    'Manutenção Predial','Gestão','Admin','TV'
  ))
);

create table if not exists public.maquinas (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null,
  tipo text not null,
  descricao text,
  "NI" text,
  constraint maquinas_tipo_check check (tipo in ('FF','FU','FC'))
);

create table if not exists public.manutencoes_autonomas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.profiles(id) on delete cascade,
  maquina_id uuid not null references public.maquinas(id) on delete cascade,
  turno text not null check (turno in ('Manhã','Tarde','Noite','Integral')),
  data_hora timestamptz not null default now(),
  status_resultado text not null check (status_resultado in (
    'Liberada','Liberada com Pendência','Não Liberada'
  )),
  respostas_json jsonb not null default '{}'::jsonb,
  observacoes text
);
create index if not exists idx_manut_data on public.manutencoes_autonomas(data_hora desc);
create index if not exists idx_manut_maquina on public.manutencoes_autonomas(maquina_id);

create table if not exists public.alertas_corretivos (
  id uuid primary key default gen_random_uuid(),
  usuario_abertura_id uuid not null references public.profiles(id),
  maquina_id uuid not null references public.maquinas(id) on delete cascade,
  numero_chamado text,
  descricao_problema text,
  status text not null default 'Em Aberto' check (status in ('Em Aberto','Finalizada')),
  data_abertura timestamptz not null default now(),
  data_finalizacao timestamptz,
  usuario_fechamento_id uuid references public.profiles(id)
);
create index if not exists idx_alerta_maquina on public.alertas_corretivos(maquina_id);
create index if not exists idx_alerta_status on public.alertas_corretivos(status);

-- 2) Permissões. O painel TV recebe grants mínimos no script 00008.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.maquinas to authenticated;
grant select (id, codigo, tipo) on public.maquinas to anon;
grant all on public.maquinas to service_role;
grant select, insert, update on public.manutencoes_autonomas to authenticated;
grant all on public.manutencoes_autonomas to service_role;
grant select, insert, update on public.alertas_corretivos to authenticated;
grant all on public.alertas_corretivos to service_role;

-- 3) Funções auxiliares para policies.
create or replace function public.has_funcao(_user_id uuid, _funcao text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
  select 1 from public.profiles where id = _user_id and funcao = _funcao
  );
$$;

create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.funcao is distinct from old.funcao
     and auth.uid() is not null
     and not public.has_funcao(auth.uid(), 'Admin') then
    raise exception 'Somente um administrador pode alterar funções de usuários';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation
  before update of funcao on public.profiles
  for each row execute function public.prevent_profile_role_escalation();

create or replace function public.is_docente_or_gestao(_user_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = _user_id and funcao in ('Docente','Instrutor','Gestão','Admin')
  );
$$;

-- 4) Row Level Security.
alter table public.profiles enable row level security;
alter table public.maquinas enable row level security;
alter table public.manutencoes_autonomas enable row level security;
alter table public.alertas_corretivos enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated with check (
    id = auth.uid()
    and funcao in ('Aprendizagem','Técnico','FIC','Manutenção Predial')
  );

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.has_funcao(auth.uid(), 'Admin'))
  with check (id = auth.uid() or public.has_funcao(auth.uid(), 'Admin'));

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.has_funcao(auth.uid(), 'Admin'));

drop policy if exists "maquinas_read" on public.maquinas;
create policy "maquinas_read" on public.maquinas
  for select to authenticated, anon using (true);

drop policy if exists "manut_insert_self" on public.manutencoes_autonomas;
create policy "manut_insert_self" on public.manutencoes_autonomas
  for insert to authenticated with check (usuario_id = auth.uid());

drop policy if exists "manut_select" on public.manutencoes_autonomas;
create policy "manut_select" on public.manutencoes_autonomas
  for select to authenticated
  using (usuario_id = auth.uid() or public.is_docente_or_gestao(auth.uid()));

drop policy if exists "manut_update_self" on public.manutencoes_autonomas;
create policy "manut_update_self" on public.manutencoes_autonomas
  for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "alerta_select" on public.alertas_corretivos;
create policy "alerta_select" on public.alertas_corretivos
  for select to authenticated using (true);

drop policy if exists "alerta_insert_instrutor" on public.alertas_corretivos;
create policy "alerta_insert_instrutor" on public.alertas_corretivos
  for insert to authenticated with check (
    public.has_funcao(auth.uid(), 'Instrutor')
    or public.has_funcao(auth.uid(), 'Docente')
    or public.has_funcao(auth.uid(), 'Admin')
  );

drop policy if exists "alerta_update_instrutor" on public.alertas_corretivos;
create policy "alerta_update_instrutor" on public.alertas_corretivos
  for update to authenticated using (
    public.has_funcao(auth.uid(), 'Instrutor')
    or public.has_funcao(auth.uid(), 'Docente')
    or public.has_funcao(auth.uid(), 'Admin')
  );

-- 5) Catálogo inicial Usinagem II. NIs não foram informados e ficam NULL.
insert into public.maquinas (codigo, tipo, descricao, "NI") values
  ('FF-1','FF','Fresadora Vitor/Bueno 1',null),
  ('FF-2','FF','Fresadora Vitor/Bueno 2',null),
  ('FF-3','FF','Fresadora Vitor/Bueno 3',null),
  ('FF-4','FF','Fresadora Vitor/Bueno 4',null),
  ('FF-5','FF','Fresadora Vitor/Bueno 5',null),
  ('FF-6','FF','Fresadora Vitor/Bueno 6',null),
  ('FF-7','FF','Fresadora Vitor/Bueno 7',null),
  ('FF-8','FF','Fresadora Vitor/Bueno 8',null),
  ('FF-9','FF','Fresadora Vitor/Bueno 9',null),
  ('FF-10','FF','Fresadora Vitor/Bueno 10',null),
  ('FU-1','FU','Furadeira Universal Kone KFU 1',null),
  ('FU-2','FU','Furadeira Universal Kone KFU 2',null),
  ('FU-3','FU','Furadeira Universal Kone KFU 3',null),
  ('FU-4','FU','Furadeira Universal Kone KFU 4',null),
  ('FU-5','FU','Furadeira Universal Kone KFU 5',null),
  ('FU-6','FU','Furadeira Universal Kone KFU 6',null),
  ('FC-1','FC','Furadeira de Coluna Z5030',null)
on conflict (codigo) do update set
  tipo = excluded.tipo,
  descricao = excluded.descricao,
  "NI" = excluded."NI";

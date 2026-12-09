-- ============================================================================
-- Migração forward de Sismanut2 para Usinagem II.
-- Execute somente no projeto dedicado Sismanut2 e antes do seed 00004.
-- ATENÇÃO: apagar máquinas pode apagar, por ON DELETE CASCADE, manutenções e
-- alertas vinculados. O catálogo completo será substituído por 17 máquinas.
-- ============================================================================

begin;

alter table public.maquinas add column if not exists "NI" text;

alter table public.maquinas drop constraint if exists maquinas_tipo_check;

alter table public.profiles drop constraint if exists profiles_funcao_check;
alter table public.profiles
  add constraint profiles_funcao_check check (funcao in (
    'Aprendizagem','Técnico','FIC','Docente','Instrutor',
    'Manutenção Predial','Gestão','Admin','TV'
  ));

create or replace function public.is_docente_or_gestao(_user_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = _user_id and funcao in ('Docente','Instrutor','Gestão','Admin')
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

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated with check (
    id = auth.uid()
    and funcao in ('Aprendizagem','Técnico','FIC','Manutenção Predial')
  );

drop policy if exists "alerta_insert_docente" on public.alertas_corretivos;
drop policy if exists "alerta_update_docente" on public.alertas_corretivos;
drop policy if exists "alerta_insert_instrutor" on public.alertas_corretivos;
drop policy if exists "alerta_update_instrutor" on public.alertas_corretivos;
create policy "alerta_insert_instrutor" on public.alertas_corretivos
  for insert to authenticated with check (
    public.has_funcao(auth.uid(), 'Instrutor')
    or public.has_funcao(auth.uid(), 'Docente')
    or public.has_funcao(auth.uid(), 'Admin')
  );
create policy "alerta_update_instrutor" on public.alertas_corretivos
  for update to authenticated using (
    public.has_funcao(auth.uid(), 'Instrutor')
    or public.has_funcao(auth.uid(), 'Docente')
    or public.has_funcao(auth.uid(), 'Admin')
  );

-- Remoção explícita do catálogo anterior. As FKs em manutenção e alerta usam
-- ON DELETE CASCADE, por isso os históricos dessas máquinas também são removidos.
delete from public.maquinas;

alter table public.maquinas
  add constraint maquinas_tipo_check check (tipo in ('FF','FU','FC'));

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
  ('FC-1','FC','Furadeira de Coluna Z5030',null);

commit;

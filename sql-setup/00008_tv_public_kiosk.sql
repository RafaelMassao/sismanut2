-- Torna o painel /tv um quiosque público (sem login).
-- Concede leitura anônima nas tabelas usadas pelo painel.

grant select on public.profiles to anon;
grant select on public.manutencoes_autonomas to anon;
grant select on public.alertas_corretivos to anon;
-- maquinas já tem grant para anon (00001_init.sql)

-- Políticas de leitura para anon (somente SELECT)
drop policy if exists "profiles_select_anon_tv" on public.profiles;
create policy "profiles_select_anon_tv" on public.profiles
  for select to anon using (true);

drop policy if exists "manut_select_anon_tv" on public.manutencoes_autonomas;
create policy "manut_select_anon_tv" on public.manutencoes_autonomas
  for select to anon using (true);

drop policy if exists "alerta_select_anon_tv" on public.alertas_corretivos;
create policy "alerta_select_anon_tv" on public.alertas_corretivos
  for select to anon using (true);

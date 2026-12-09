-- Rota /tv sem login, com leitura anônima limitada ao que o painel exibe.
-- Nenhuma conta ou perfil TV é criado por este script.

grant usage on schema public to anon;

-- Limpa grants de tabela e de coluna anteriores antes de conceder o mínimo.
revoke select on public.profiles from anon;
revoke select (id, ni_matricula, nome_completo, funcao, created_at) on public.profiles from anon;
grant select (id, nome_completo) on public.profiles to anon;

revoke select on public.maquinas from anon;
revoke select (id, codigo, tipo, descricao, "NI") on public.maquinas from anon;
grant select (id, codigo, tipo) on public.maquinas to anon;

revoke select on public.manutencoes_autonomas from anon;
revoke select (id, usuario_id, maquina_id, turno, data_hora, status_resultado, respostas_json, observacoes) on public.manutencoes_autonomas from anon;
grant select (id, maquina_id, usuario_id, turno, data_hora, status_resultado)
  on public.manutencoes_autonomas to anon;

revoke select on public.alertas_corretivos from anon;
revoke select (id, usuario_abertura_id, maquina_id, numero_chamado, descricao_problema, status, data_abertura, data_finalizacao, usuario_fechamento_id) on public.alertas_corretivos from anon;
grant select (id, maquina_id, usuario_abertura_id, status, data_abertura)
  on public.alertas_corretivos to anon;

-- A TV exibe apenas nomes ligados a verificações recentes ou corretivas abertas.
drop policy if exists "profiles_select_anon_tv" on public.profiles;
create policy "profiles_select_anon_tv" on public.profiles
  for select to anon using (
    exists (
      select 1 from public.manutencoes_autonomas m
      where m.usuario_id = profiles.id
        and m.data_hora >= now() - interval '7 days'
    )
    or exists (
      select 1 from public.alertas_corretivos a
      where a.usuario_abertura_id = profiles.id
        and a.status = 'Em Aberto'
    )
  );

drop policy if exists "maquinas_select_anon_tv" on public.maquinas;
create policy "maquinas_select_anon_tv" on public.maquinas
  for select to anon using (true);

drop policy if exists "manut_select_anon_tv" on public.manutencoes_autonomas;
create policy "manut_select_anon_tv" on public.manutencoes_autonomas
  for select to anon using (data_hora >= now() - interval '7 days');

drop policy if exists "alerta_select_anon_tv" on public.alertas_corretivos;
create policy "alerta_select_anon_tv" on public.alertas_corretivos
  for select to anon using (status = 'Em Aberto');

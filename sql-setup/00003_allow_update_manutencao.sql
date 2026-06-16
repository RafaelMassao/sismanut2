-- ============================================================================
-- Permite ao usuário editar (corrigir) as PRÓPRIAS manutenções autônomas.
-- Rode no SQL Editor do Supabase.
-- ============================================================================

grant update on public.manutencoes_autonomas to authenticated;

drop policy if exists "manut_update_self" on public.manutencoes_autonomas;
create policy "manut_update_self" on public.manutencoes_autonomas
  for update to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

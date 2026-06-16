-- ============================================================================
-- Habilita Supabase Realtime para o dashboard auto-atualizar (modo TV).
-- Rode INTEIRO no SQL Editor.
-- ============================================================================

alter table public.manutencoes_autonomas replica identity full;
alter table public.alertas_corretivos    replica identity full;
alter table public.maquinas              replica identity full;

do $$
begin
  begin alter publication supabase_realtime add table public.manutencoes_autonomas; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.alertas_corretivos;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.maquinas;              exception when duplicate_object then null; end;
end $$;

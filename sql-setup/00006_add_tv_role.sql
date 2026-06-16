-- ============================================================================
-- Adiciona a função "TV" (perfil somente-visualização do Painel Operacional).
-- Rode INTEIRO no SQL Editor.
-- ============================================================================

alter table public.profiles drop constraint if exists profiles_funcao_check;

alter table public.profiles
  add constraint profiles_funcao_check
  check (funcao in (
    'Aprendizagem','Técnico','FIC','Docente','Manutenção Predial','Gestão','Admin','TV'
  ));

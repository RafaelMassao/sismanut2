-- Compatibilidade de perfis para o Sismanut2.
-- O role Instrutor é aceito. TV permanece na lista por compatibilidade,
-- mas o seed não cria usuário/perfil TV; a rota /tv usa grants anon limitados.

alter table public.profiles drop constraint if exists profiles_funcao_check;

alter table public.profiles
  add constraint profiles_funcao_check
  check (funcao in (
    'Aprendizagem','Técnico','FIC','Docente','Instrutor',
    'Manutenção Predial','Gestão','Admin','TV'
  ));

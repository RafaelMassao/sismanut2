-- Permite que o perfil TV leia manutenções autônomas (somente leitura)
-- para exibir o Painel Operacional em modo quiosque.

create or replace function public.is_docente_or_gestao(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = _user_id and funcao in ('Docente','Gestão','Admin','TV')
  );
$$;

-- A política manut_select já usa is_docente_or_gestao(), então basta recriar a função.
-- alertas_corretivos.alerta_select já é "using (true)" para authenticated, então TV já lê.
-- maquinas.maquinas_read já é público.

-- A função auxiliar permite que Instrutor e Docente leiam os lançamentos
-- necessários aos painéis gerenciais. A TV pública usa policies anon separadas.

create or replace function public.is_docente_or_gestao(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = _user_id
      and funcao in ('Docente','Instrutor','Gestão','Admin')
  );
$$;

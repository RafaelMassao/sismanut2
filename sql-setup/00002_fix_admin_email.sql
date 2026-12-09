-- Compatibilidade com instalações que ainda tenham admin@senai.local.
-- Execute somente no projeto Sismanut2. O seed 00004 cria ou atualiza admin
-- com a senha de teste 1973357 e perfil Admin.

do $$
declare
  v_uid uuid;
begin
  select id into v_uid
  from auth.users
  where email = 'admin@senai.app'
  limit 1;

  if v_uid is null then
    select id into v_uid
    from auth.users
    where email = 'admin@senai.local'
    limit 1;

    if v_uid is not null and not exists (
      select 1 from auth.users where email = 'admin@senai.app'
    ) then
      update auth.users
      set email = 'admin@senai.app',
          encrypted_password = crypt('1973357', gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now()
      where id = v_uid;

      update auth.identities
      set identity_data = jsonb_set(identity_data, '{email}', '"admin@senai.app"'),
          provider_id = 'admin@senai.app',
          updated_at = now()
      where user_id = v_uid and provider = 'email';
    end if;
  else
    update auth.users
    set encrypted_password = crypt('1973357', gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_uid;
  end if;

  if v_uid is not null then
    insert into public.profiles (id, ni_matricula, nome_completo, funcao)
    values (v_uid, 'admin', 'Administrador do Sistema — Usinagem II', 'Admin')
    on conflict (id) do update
      set ni_matricula = excluded.ni_matricula,
          nome_completo = excluded.nome_completo,
          funcao = excluded.funcao;
  end if;
end $$;

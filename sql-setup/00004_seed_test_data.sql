-- ============================================================================
-- SEED DE DADOS DE TESTE
-- Cria 19 usuários adicionais (matrículas 1000001..1000019) e ~60 registros
-- de manutenções autônomas distribuídos entre máquinas, turnos e datas.
--
-- A matrícula 1000000 (Usuário Teste) já existe e é referenciada aqui.
--
-- Rode INTEIRO no SQL Editor:
-- https://supabase.com/dashboard/project/qhrcgmipuonbsygkgncd/sql/new
--
-- Idempotente: pode rodar mais de uma vez sem duplicar usuários nem registros.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) USUÁRIOS DE TESTE
-- ----------------------------------------------------------------------------
-- Distribuição (sem Docente, só 2 de Manutenção Predial):
--   1000001 Aluno Teste 1            - Aprendizagem
--   1000002 Aluno FIC 2              - FIC
--   1000003 Manutencao 3             - Manutenção Predial
--   1000004 Aluno Tecnico 4          - Técnico
--   1000005 Aluno Aprendizagem 5     - Aprendizagem
--   1000006 Aluno FIC 6              - FIC
--   1000007 Aluno Tecnico 7          - Técnico
--   1000008 Aluno Aprendizagem 8     - Aprendizagem
--   1000009 Aluno FIC 9              - FIC
--   1000010 Aluno Tecnico 10         - Técnico
--   1000011 Aluno Aprendizagem 11    - Aprendizagem
--   1000012 Aluno FIC 12             - FIC
--   1000013 Aluno Tecnico 13         - Técnico
--   1000014 Aluno Aprendizagem 14    - Aprendizagem
--   1000015 Manutencao 15            - Manutenção Predial
--   1000016 Aluno FIC 16             - FIC
--   1000017 Aluno Tecnico 17         - Técnico
--   1000018 Aluno Aprendizagem 18    - Aprendizagem
--   1000019 Aluno FIC 19             - FIC

do $$
declare
  v_uid uuid;
  v_email text;
  v_pass text := 'senai-matricula-default-2026'; -- MATRICULA_INTERNAL_PASSWORD
  r record;
begin
  for r in
    select * from (values
      ('1000001','Aluno Teste 1','Aprendizagem'),
      ('1000002','Aluno FIC 2','FIC'),
      ('1000003','Manutencao 3','Manutenção Predial'),
      ('1000004','Aluno Tecnico 4','Técnico'),
      ('1000005','Aluno Aprendizagem 5','Aprendizagem'),
      ('1000006','Aluno FIC 6','FIC'),
      ('1000007','Aluno Tecnico 7','Técnico'),
      ('1000008','Aluno Aprendizagem 8','Aprendizagem'),
      ('1000009','Aluno FIC 9','FIC'),
      ('1000010','Aluno Tecnico 10','Técnico'),
      ('1000011','Aluno Aprendizagem 11','Aprendizagem'),
      ('1000012','Aluno FIC 12','FIC'),
      ('1000013','Aluno Tecnico 13','Técnico'),
      ('1000014','Aluno Aprendizagem 14','Aprendizagem'),
      ('1000015','Manutencao 15','Manutenção Predial'),
      ('1000016','Aluno FIC 16','FIC'),
      ('1000017','Aluno Tecnico 17','Técnico'),
      ('1000018','Aluno Aprendizagem 18','Aprendizagem'),
      ('1000019','Aluno FIC 19','FIC')
    ) as t(matricula, nome, funcao)
  loop
    v_email := r.matricula || '@senai.app';

    select id into v_uid from auth.users where email = v_email;

    if v_uid is null then
      v_uid := gen_random_uuid();
      insert into auth.users (
        id, instance_id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data, is_super_admin,
        confirmation_token, recovery_token, email_change_token_new,
        email_change, email_change_token_current, reauthentication_token,
        phone_change, phone_change_token
      ) values (
        v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        v_email, crypt(v_pass, gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false,
        '', '', '', '', '', '', '', ''
      );
      insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
      values (
        gen_random_uuid(), v_uid,
        jsonb_build_object('sub', v_uid::text, 'email', v_email),
        'email', v_email, now(), now(), now()
      );
    end if;

    insert into public.profiles (id, ni_matricula, nome_completo, funcao)
    values (v_uid, r.matricula, r.nome, r.funcao)
    on conflict (id) do update set nome_completo = excluded.nome_completo, funcao = excluded.funcao;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 2) MANUTENÇÕES AUTÔNOMAS (60 registros)
-- ----------------------------------------------------------------------------
-- Para ser idempotente, removemos previamente registros marcados como seed
-- via observações iniciadas por "[SEED]".

delete from public.manutencoes_autonomas where observacoes like '[SEED]%';

with
  u as (
    select id, ni_matricula,
           row_number() over (order by ni_matricula) as rn
    from public.profiles
    where ni_matricula in (
      '1000000','1000001','1000002','1000003','1000004','1000005','1000006',
      '1000007','1000008','1000009','1000010','1000011','1000012','1000013',
      '1000014','1000015','1000016','1000017','1000018','1000019'
    )
  ),
  m as (
    select id, codigo, row_number() over (order by codigo) as rn
    from public.maquinas
  ),
  s as (
    -- 60 linhas com offset de dias e índices pseudo-aleatórios
    select
      g                                      as i,
      (now() - ((g * 13 % 170) || ' days')::interval
              - ((g * 7  %  9) || ' hours')::interval) as data_hora,
      (array['Manhã','Tarde','Noite','Integral'])[1 + (g % 4)]                 as turno,
      (array['Liberada','Liberada','Liberada','Liberada com Pendência','Não Liberada'])[1 + (g % 5)] as status,
      1 + (g * 17 % 20)                      as user_rn,
      1 + (g * 11 % 20)                      as maq_rn
    from generate_series(1, 60) as g
  )
insert into public.manutencoes_autonomas
  (usuario_id, maquina_id, turno, data_hora, status_resultado, respostas_json, observacoes)
select
  u.id,
  m.id,
  s.turno,
  s.data_hora,
  s.status,
  '{}'::jsonb,
  '[SEED] registro ' || s.i
from s
join u on u.rn = s.user_rn
join m on m.rn = s.maq_rn;

-- ----------------------------------------------------------------------------
-- 3) Conferência
-- ----------------------------------------------------------------------------
-- select count(*) from public.profiles;
-- select count(*) from public.manutencoes_autonomas where observacoes like '[SEED]%';

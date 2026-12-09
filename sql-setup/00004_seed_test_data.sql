-- ============================================================================
-- Seed de teste do Sismanut2 — Usinagem II
-- Cria admin, Instrutor 1073357, dez contas mock e lançamentos diários.
-- Não cria conta TV. Não copia dados pessoais ou históricos de outros projetos.
-- Reexecutável: atualiza as contas seed e recria somente os lançamentos marcados.
-- Execute apenas no projeto dedicado Sismanut2.
-- ============================================================================

do $$
declare
  v_uid uuid;
  v_email text;
  v_password text;
  r record;
begin
  for r in
    select * from (values
      ('admin','Administrador do Sistema — Usinagem II','Admin','1973357'),
      ('1073357','Instrutor de Usinagem II','Instrutor','senai-matricula-default-2026'),
      ('9000001','Usuário Teste 01','Aprendizagem','senai-matricula-default-2026'),
      ('9000002','Usuário Teste 02','Técnico','senai-matricula-default-2026'),
      ('9000003','Usuário Teste 03','FIC','senai-matricula-default-2026'),
      ('9000004','Usuário Teste 04','Aprendizagem','senai-matricula-default-2026'),
      ('9000005','Usuário Teste 05','Técnico','senai-matricula-default-2026'),
      ('9000006','Usuário Teste 06','FIC','senai-matricula-default-2026'),
      ('9000007','Usuário Teste 07','Manutenção Predial','senai-matricula-default-2026'),
      ('9000008','Usuário Teste 08','Docente','senai-matricula-default-2026'),
      ('9000009','Usuário Teste 09','Gestão','senai-matricula-default-2026'),
      ('9000010','Usuário Teste 10','Aprendizagem','senai-matricula-default-2026')
    ) as t(login, nome, funcao, senha)
  loop
    v_email := lower(r.login) || '@senai.app';
    v_password := r.senha;

    select id into v_uid from auth.users where email = v_email limit 1;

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
        v_email, crypt(v_password, gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('ni_matricula', r.login), false,
        '', '', '', '', '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id,
        last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), v_uid,
        jsonb_build_object('sub', v_uid::text, 'email', v_email),
        'email', v_email, now(), now(), now()
      );
    else
      update auth.users
      set encrypted_password = crypt(v_password, gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now(),
          raw_user_meta_data = jsonb_build_object('ni_matricula', r.login)
      where id = v_uid;

      if not exists (
        select 1 from auth.identities where user_id = v_uid and provider = 'email'
      ) then
        insert into auth.identities (
          id, user_id, identity_data, provider, provider_id,
          last_sign_in_at, created_at, updated_at
        ) values (
          gen_random_uuid(), v_uid,
          jsonb_build_object('sub', v_uid::text, 'email', v_email),
          'email', v_email, now(), now(), now()
        );
      else
        update auth.identities
        set identity_data = jsonb_build_object('sub', v_uid::text, 'email', v_email),
            provider_id = v_email,
            updated_at = now()
        where user_id = v_uid and provider = 'email';
      end if;
    end if;

    insert into public.profiles (id, ni_matricula, nome_completo, funcao)
    values (v_uid, r.login, r.nome, r.funcao)
    on conflict (id) do update
      set ni_matricula = excluded.ni_matricula,
          nome_completo = excluded.nome_completo,
          funcao = excluded.funcao;
  end loop;
end $$;

-- Apaga somente os lançamentos criados por este seed, para permitir reexecução.
delete from public.manutencoes_autonomas
where observacoes like '[SEED SISMANUT2]%';

-- Quatro lançamentos por máquina, em dias úteis desde a sexta-feira anterior
-- até hoje. As respostas seguem as chaves e opções dos checklists FF/FU/FC.
with
params as (
  select (now() at time zone 'America/Sao_Paulo')::date as hoje
),
dias as (
  select selecionados.dia,
         row_number() over (order by selecionados.dia)::integer as dia_ordem
  from (
    select g::date as dia
    from params p,
         lateral generate_series(p.hoje - 10, p.hoje, interval '1 day') g
    where extract(isodow from g) between 1 and 5
    order by g desc
    limit 4
  ) selecionados
),
maquinas_seed as (
  select id, codigo, tipo,
         row_number() over (order by codigo)::integer as maq_ordem
  from public.maquinas
  where tipo in ('FF','FU','FC')
),
usuarios_seed as (
  select id,
         row_number() over (order by ni_matricula)::integer as usuario_ordem
  from public.profiles
  where ni_matricula in (
    '9000001','9000002','9000003','9000004','9000005',
    '9000006','9000007','9000008','9000009','9000010'
  )
),
grade as (
  select m.id as maquina_id, m.codigo, m.tipo, m.maq_ordem,
         d.dia, d.dia_ordem,
         u.id as usuario_id,
         row_number() over (order by m.codigo, d.dia)::integer as seed_ordem,
         case
           when (m.maq_ordem + d.dia_ordem) % 13 = 0 then 'Não Liberada'
           when (m.maq_ordem + d.dia_ordem) % 5 = 0 then 'Liberada com Pendência'
           else 'Liberada'
         end as status_resultado
  from maquinas_seed m
  cross join dias d
  join usuarios_seed u
    on u.usuario_ordem = ((m.maq_ordem + d.dia_ordem - 2) % 10) + 1
),
itens(tipo, id, categoria, ordem) as (
  values
    ('FF','ff_item_1','MANUTENÇÃO',1),('FF','ff_item_2','MANUTENÇÃO',2),
    ('FF','ff_item_3','MANUTENÇÃO',3),('FF','ff_item_4','MANUTENÇÃO',4),
    ('FF','ff_item_5','MANUTENÇÃO',5),('FF','ff_item_6','MANUTENÇÃO',6),
    ('FF','ff_item_7','SEGURANÇA',7),('FF','ff_item_8','SEGURANÇA',8),
    ('FF','ff_item_9','SEGURANÇA',9),('FF','ff_item_10','SEGURANÇA',10),
    ('FF','ff_item_11','FERRAMENTAS',11),
    ('FU','fu_item_1','MANUTENÇÃO',1),('FU','fu_item_2','MANUTENÇÃO',2),
    ('FU','fu_item_3','MANUTENÇÃO',3),('FU','fu_item_4','MANUTENÇÃO',4),
    ('FU','fu_item_5','SEGURANÇA',5),('FU','fu_item_6','SEGURANÇA',6),
    ('FU','fu_item_7','SEGURANÇA',7),('FU','fu_item_9','SEGURANÇA',9),
    ('FU','fu_item_10','SEGURANÇA',10),('FU','fu_item_11','SEGURANÇA',11),
    ('FU','fu_item_12','FERRAMENTAS',12),
    ('FC','fc_item_1','MANUTENÇÃO',1),('FC','fc_item_2','MANUTENÇÃO',2),
    ('FC','fc_item_3','MANUTENÇÃO',3),('FC','fc_item_4','MANUTENÇÃO',4),
    ('FC','fc_item_5','MANUTENÇÃO',5),('FC','fc_item_6','SEGURANÇA',6),
    ('FC','fc_item_7','SEGURANÇA',7),('FC','fc_item_8','SEGURANÇA',8),
    ('FC','fc_item_9','SEGURANÇA',9),('FC','fc_item_10','FERRAMENTAS',10)
),
respostas as (
  select g.seed_ordem,
         jsonb_object_agg(
           i.id,
           case
             when g.status_resultado = 'Liberada com Pendência'
               and i.categoria = 'MANUTENÇÃO' and i.ordem = 1 then 'NOK'
             when g.status_resultado = 'Não Liberada'
               and i.categoria = 'SEGURANÇA'
               and i.ordem = (
                 select min(ii.ordem) from itens ii
                 where ii.tipo = i.tipo and ii.categoria = 'SEGURANÇA'
               ) then 'NOK'
             else 'OK'
           end
         ) as itens_json
  from grade g
  join itens i on i.tipo = g.tipo
  group by g.seed_ordem, g.status_resultado
)
insert into public.manutencoes_autonomas
  (usuario_id, maquina_id, turno, data_hora, status_resultado, respostas_json, observacoes)
select
  g.usuario_id,
  g.maquina_id,
  (array['Manhã','Tarde','Noite','Integral'])[g.dia_ordem],
  ((g.dia + (time '07:00' + ((g.maq_ordem % 4) * interval '3 hours'))) at time zone 'America/Sao_Paulo'),
  g.status_resultado,
  jsonb_build_object(
    'itens', r.itens_json,
    'observacoes', case g.tipo
      when 'FF' then jsonb_build_object('ff_obs_manutencao','','ff_obs_seguranca','','ff_obs_ferramentas','')
      when 'FU' then jsonb_build_object('fu_obs_manutencao','','fu_obs_seguranca','','fu_obs_ferramentas','')
      else jsonb_build_object('fc_obs_manutencao','','fc_obs_seguranca','','fc_obs_ferramentas','')
    end
  ),
  '[SEED SISMANUT2] exemplo ' || g.codigo || ' — ' || to_char(g.dia, 'YYYY-MM-DD')
from grade g
join respostas r on r.seed_ordem = g.seed_ordem;

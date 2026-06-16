-- Corrige o email do admin de @senai.local para @senai.app
-- Rode este SQL no SQL Editor do Supabase:
-- https://supabase.com/dashboard/project/qhrcgmipuonbsygkgncd/sql/new

update auth.users
set email = 'admin@senai.app'
where email = 'admin@senai.local';

update auth.identities
set identity_data = jsonb_set(identity_data, '{email}', '"admin@senai.app"'),
    provider_id = 'admin@senai.app'
where identity_data->>'email' = 'admin@senai.local';

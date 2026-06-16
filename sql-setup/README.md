# Configuração do Supabase (sua conta)

Este projeto usa **seu** Supabase, não o Lovable Cloud.

## Passo 1 — Rodar o schema

1. Acesse: https://supabase.com/dashboard/project/qhrcgmipuonbsygkgncd/sql/new
2. Cole o conteúdo de [`00001_init.sql`](./00001_init.sql) e clique em **Run**.
3. Vai criar: tabelas, RLS, seed das 20 máquinas e o usuário **admin / 1073357**.

## Passo 2 — Desabilitar confirmação de email

Como o sistema usa pseudo-emails (`{matricula}@senai.local`), os usuários não recebem email real.

1. Vá em **Authentication → Providers → Email**
2. Desative **"Confirm email"**
3. Salve.

## Passo 3 — Pronto

O app já está configurado com suas credenciais (em `.env`). Faça login com:
- **Aba Gestão** → usuário `admin` / senha `1073357`

A partir do admin você pode promover usuários cadastrados a Gestão/Docente/etc.

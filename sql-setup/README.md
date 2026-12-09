# Configuração do Supabase Sismanut2

Estes scripts pertencem somente ao projeto Supabase dedicado ao Sismanut2. Não os execute no Sismanut1 nem no Sismanut3. O schema reproduz os campos necessários ao app, mas nenhum usuário ou histórico desses projetos foi copiado.

## Instalação em projeto Sismanut2 novo

No SQL Editor do projeto dedicado, execute nesta ordem: `00001_init.sql`, `00002_fix_admin_email.sql`, `00003_allow_update_manutencao.sql`, `00004_seed_test_data.sql`, `00005_enable_realtime.sql`, `00006_add_tv_role.sql`, `00007_tv_read_access.sql` e `00008_tv_public_kiosk.sql`.

Depois, em **Authentication → Providers → Email**, desative **Confirm email** para as contas de teste com pseudo-email `@senai.app`. Configure no app `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto Sismanut2.

O seed cria `admin` (perfil Admin, senha de teste `1973357`), `1073357` (Instrutor) e dez usuários mockados. Os logins de matrícula usam a senha interna definida no app. São criados quatro lançamentos por máquina nos quatro dias úteis mais recentes, com respostas compatíveis com os checklists FF/FU/FC. Quando executado numa quarta-feira, o intervalo vai da sexta-feira anterior até hoje. Não há conta ou perfil TV; a rota `/tv` usa leitura pública somente das colunas necessárias, das verificações dos últimos sete dias e das corretivas em aberto.

## Atualização de uma instalação Sismanut2 existente

Faça backup antes. Execute `00009_migrate_usinagem_ii.sql` e depois `00002_fix_admin_email.sql`, `00003_allow_update_manutencao.sql`, `00004_seed_test_data.sql`, `00005_enable_realtime.sql`, `00006_add_tv_role.sql`, `00007_tv_read_access.sql` e `00008_tv_public_kiosk.sql`.

A migração `00009` apaga todo o catálogo de máquinas e insere exatamente as 17 máquinas de Usinagem II. Como as chaves estrangeiras usam `ON DELETE CASCADE`, os lançamentos e alertas associados às máquinas antigas também serão apagados. A migração não apaga perfis de usuários existentes. O seed recria ou atualiza apenas as contas descritas nele e os lançamentos marcados como `[SEED SISMANUT2]`.

A coluna `"NI"` das máquinas é mantida para compatibilidade com o schema de referência. Como a planilha não informa os NIs, os valores do catálogo ficam `NULL`.

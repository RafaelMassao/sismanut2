
# Próximas Etapas — Sistema de Manutenção SENAI

Já temos: autenticação por matrícula, cadastro, perfis com `funcao`, schema das tabelas, seed das 20 máquinas e o admin (`admin` / `1073357`). Agora vamos construir o app em fases, na ordem em que uma destrava a próxima.

---

## Etapa 1 — Painel Admin (gestão de usuários)

Sem isso, ninguém vira Docente/Gestão/Manutenção Predial.

- Tela `/admin` com listagem de todos os perfis (nome, matrícula, função, data de criação).
- Busca por nome/matrícula + filtro por função.
- Ação **"Alterar função"** (dropdown com as 7 funções) → atualiza `profiles.funcao`.
- Ação **"Resetar senha"** (gera senha temporária e mostra na tela 1x).
- Botão "Sair".

Entregável: você consegue promover um usuário recém-cadastrado a Docente, Gestão, etc.

---

## Etapa 2 — Manutenção Autônoma (núcleo operacional)

Fluxo principal do aluno/docente no chão de fábrica.

- Tela `/manutencao` com:
  - Seleção de **máquina** (lista das 20, agrupadas por tipo TM/RC/ME).
  - Seleção de **turno** (Manhã/Tarde/Noite/Integral).
  - **Checklist dinâmico** por tipo de máquina (perguntas específicas TM vs RC vs ME — preciso confirmar a lista de perguntas de cada tipo com você).
  - Cada item: OK / Não OK / N/A + campo de observação.
  - Resultado calculado automaticamente: **Liberada**, **Liberada com Pendência**, **Não Liberada**.
  - Campo livre de observações gerais.
  - Botão **Salvar** → grava em `manutencoes_autonomas` com `respostas_json`.
- Tela de **histórico** das manutenções do próprio usuário.

Entregável: qualquer usuário logado consegue registrar uma manutenção autônoma.

---

## Etapa 3 — Alertas Corretivos

- Botão **"Abrir alerta corretivo"** (acessível do dashboard e do fim da manutenção autônoma quando resultado ≠ Liberada).
- Formulário: máquina, descrição do problema, nº do chamado (opcional).
- Lista de **alertas em aberto** visível para todos.
- Ação **"Finalizar alerta"** (apenas Manutenção Predial / Gestão / Admin) → grava `data_finalizacao` e `usuario_fechamento_id`.

Entregável: ciclo completo de chamado corretivo.

---

## Etapa 4 — Painel Operacional (Docente)

Conforme as especificações de UI/UX que você enviou:

- Cards de KPIs: nº de manutenções no mês, % liberadas, alertas em aberto.
- Gráfico de status das máquinas (pizza ou barras).
- Lista das últimas manutenções da turma/máquinas do docente.
- Atalhos para "Nova manutenção" e "Abrir alerta".

---

## Etapa 5 — Painel Gerencial (Gestão)

- KPIs globais (todas as máquinas, todos os turnos).
- Gráfico de tendência mensal (manutenções × alertas).
- Ranking de máquinas com mais ocorrências.
- Filtros por período, tipo de máquina e função do usuário.
- Exportação CSV das tabelas filtradas.

---

## Etapa 6 — Polimentos finais

- Layout responsivo mobile (chão de fábrica usa celular).
- Mensagens de erro/sucesso (toasts).
- Loading states.
- Confirmações antes de ações destrutivas.
- Revisão de RLS (testar cada perfil tentando acessar dados de outro).

---

## Detalhes técnicos

- Stack atual mantida: TanStack Router + Supabase (sua conta) + Tailwind + shadcn/ui.
- Toda lógica de leitura/escrita continua direta no `supabase` do browser, com RLS protegendo (não vamos usar server functions, pois é Supabase externo).
- Tabelas e políticas já existem — não preciso mexer no SQL, exceto se aparecer uma necessidade nova (ex: índice, view).
- Componentes shadcn que vou usar: `Table`, `Dialog`, `Select`, `Tabs`, `Form`, `Card`, `Badge`, `Chart` (recharts).

---

## O que preciso de você antes de começar a Etapa 2

1. **Lista de perguntas do checklist** de cada tipo de máquina (TM, RC, ME). Se você já tiver em PDF/planilha, é só anexar. Se preferir, eu monto uma proposta inicial baseada em manutenção autônoma padrão (lubrificação, limpeza, ruído, vibração, vazamentos, EPIs, etc.) e você ajusta depois.
2. Confirmar a **regra de status**: por padrão vou usar — `Não Liberada` se houver qualquer "Não OK" crítico; `Liberada com Pendência` se só houver "Não OK" não-crítico; `Liberada` se tudo OK/N/A. Você define quais itens são críticos.

---

**Sugestão:** aprovar este plano e já começar pela **Etapa 1 (Admin)** imediatamente — assim você já promove um usuário a Docente/Gestão para testarmos os painéis depois. Em paralelo, você me manda as perguntas do checklist para a Etapa 2.

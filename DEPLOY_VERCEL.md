# Deploy na Vercel — Sismanut2

O app deve apontar exclusivamente para o projeto Supabase dedicado ao Sismanut2. Não reutilize URL ou chave do Sismanut1 ou Sismanut3.

## Configuração

1. Importe o repositório Sismanut2 em [vercel.com/new](https://vercel.com/new).
2. Use o preset **Other** e mantenha as configurações do `vercel.json`.
3. Em **Settings → Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` usando os valores públicos do projeto Supabase Sismanut2. Não use chave `service_role` nem chave secreta no frontend.
4. Adicione `NITRO_PRESET=vercel` se o projeto Vercel não a definir automaticamente.
5. Aplique as variáveis aos ambientes necessários e faça o deploy.

Para desenvolvimento local, copie `.env.example` para `.env` e preencha apenas os valores do Sismanut2. O `.env` real não deve ser enviado ao GitHub.

O repositório usa `bun.lock`: instale dependências com `bun install` e gere o build com `bun run build`. A cada push, a Vercel pode criar um novo deployment conforme a configuração do repositório. Configure o domínio customizado em **Settings → Domains**.

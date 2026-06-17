# Deploy na Vercel

Este projeto está pronto para ser publicado na Vercel.

## 1. Suba o código no GitHub
Use o botão **GitHub → Connect** no canto superior direito do Lovable para exportar o projeto para um repositório.

## 2. Importe na Vercel
1. Acesse https://vercel.com/new
2. Selecione o repositório que você acabou de criar.
3. **Framework Preset**: deixe em **Other** (o `vercel.json` já configura tudo).
4. **Build Command**: `vite build` (já vem do `vercel.json`).
5. **Output Directory**: `.vercel/output` (já vem do `vercel.json`).

## 3. Configure as variáveis de ambiente
No painel da Vercel, em **Settings → Environment Variables**, adicione:

| Nome | Valor |
|------|-------|
| `VITE_SUPABASE_URL` | `https://qhrcgmipuonbsygkgncd.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | (copie do arquivo `.env`) |
| `VITE_SUPABASE_PROJECT_ID` | `qhrcgmipuonbsygkgncd` |
| `NITRO_PRESET` | `vercel` |

Aplique para **Production**, **Preview** e **Development**.

## 4. Deploy
Clique em **Deploy**. A Vercel vai rodar `bun install` + `vite build` e publicar automaticamente como Serverless Functions (SSR do TanStack Start).

## Observações
- O Supabase (Lovable Cloud) continua funcionando normalmente — ele é independente da hospedagem.
- A cada push no GitHub a Vercel faz redeploy automático.
- Domínio customizado: configure em **Settings → Domains** na Vercel.

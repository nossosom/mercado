# Mercado – lista de compras da família

App web (PWA) em https://nossosom.github.io/mercado/ — lista compartilhada, offline, corredores, voz/IA (Gemini), despensa, preços por mercado, nota fiscal e finanças.

- Servidor: `supabase/functions/mercado/index.ts` (projeto Supabase do BZD, tabelas `mc_*`).
- Banco: `supabase/sql/01_schema.sql` (códigos de acesso ficam só no banco, nunca aqui).

- `financas/`: app Finanças da Casa (https://nossosom.github.io/mercado/financas/), cópia publicada do repo nossosom/financas (fonte oficial, com o servidor). Tem service worker próprio; o do Mercado não mexe nos arquivos nem no cache dele.

# Mercado – lista de compras da família

App web (PWA) em https://nossosom.github.io/mercado/ — lista compartilhada, offline, corredores, voz/IA (Gemini), despensa, preços por mercado, nota fiscal e finanças.

- Servidor: `supabase/functions/mercado/index.ts` (projeto Supabase do BZD, tabelas no esquema próprio `mercado`; até 17/12/2026 eram `public.mc_*`).
- Publicar o servidor: no repositório nossosom/bzd, Actions > "Publicar funções do Mercado e do Finanças" > app `mercado`.
- Banco: a estrutura atual fica em nossosom/bzd, `supabase/esquema/mercado.sql`, e toda mudança vira migração em nossosom/bzd, `supabase/migrations` (um banco, um histórico só). `supabase/sql/01_schema.sql` é a criação original, de antes da mudança de esquema. Códigos de acesso ficam só no banco, nunca aqui.

- `financas/`: app Finanças da Casa (https://nossosom.github.io/mercado/financas/), cópia publicada do repo nossosom/financas (fonte oficial, com o servidor). Tem service worker próprio; o do Mercado não mexe nos arquivos nem no cache dele.

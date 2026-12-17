# Mercado – lista de compras da família

App web (PWA) em https://nossosom.github.io/mercado/ — lista compartilhada, offline, corredores, voz/IA (Gemini), despensa, preços por mercado, nota fiscal e finanças.

- Servidor: `supabase/functions/mercado/index.ts` (projeto Supabase do BZD, tabelas no esquema próprio `mercado`; até 17/12/2026 eram `public.mc_*`).
- Publicar o servidor: no repositório nossosom/bzd, Actions > "Publicar funções do Mercado e do Finanças" > app `mercado`.
- Banco: a estrutura atual fica em nossosom/bzd, `supabase/esquema/mercado.sql`, e toda mudança vira migração em nossosom/bzd, `supabase/migrations` (um banco, um histórico só). `supabase/sql/01_schema.sql` é a criação original, de antes da mudança de esquema. Códigos de acesso ficam só no banco, nunca aqui.

- `financas/`: endereço antigo do Finanças da Casa; só leva para https://nossosom.github.io/financas/ (repo nossosom/financas).

## Testes e publicação (mesmo modelo do app BZD)
- Todo envio roda o fluxo "Testar e publicar o site": `testes/estatico.mjs` (scripts compilam, arquivos existem, ids únicos, arquivo de código até 40 KB, nada de código grande dentro do HTML, nada com cara de segredo), código repetido (jscpd), as telas abertas como admin, membro e criança com um servidor falso (`testes/falso.mjs`, só dados inventados) e as funções do servidor compilando.
- O código do app fica em partes `app-*.js` (scripts comuns, mesmas variáveis globais), carregadas em ordem pelo `index.html` depois do `dic.js`: base, recursos, início. `testes/ordem.mjs` confere que nada que roda na carga usa função ou variável de uma parte que vem depois.
- O fluxo "Comparar visual" tira foto das telas principais (tema claro e escuro) da versão anterior e da nova e falha se algum pixel mudar. Serve para limpezas e divisões que não deveriam mexer no visual.
- Se tudo passar no ramo principal, publica o site com as versões de cache geradas sozinhas (`ferramentas/versoes.mjs`): não precisa subir `?v=` nem o nome do cache à mão.
- Rodar aqui: `cd testes && npm ci && npm test`.

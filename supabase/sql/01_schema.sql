-- App Mercado (lista de compras da família) – tabelas no mesmo projeto do BZD, prefixo mc_
create table if not exists mc_meta (chave text primary key, valor text, ver bigint default 0);
create table if not exists mc_pessoas (id uuid primary key default gen_random_uuid(), nome text not null, codigo text unique not null, papel text not null default 'membro', ordem int default 0);
create table if not exists mc_listas (id uuid primary key default gen_random_uuid(), nome text not null, icone text default '🛒', ordem int default 0, padrao boolean default false, apagado boolean default false, atualizado_em timestamptz default now());
create table if not exists mc_itens (
  id uuid primary key, lista_id uuid references mc_listas(id), nome text not null, qtd text default '', categoria text default 'out', obs text default '',
  comprado boolean default false, comprado_em timestamptz, comprado_por text, preco numeric, aprovado boolean default true,
  criado_por text, criado_em timestamptz default now(), atualizado_em timestamptz default now(), apagado boolean default false);
create index if not exists mc_itens_lista on mc_itens(lista_id) where not apagado;
create table if not exists mc_produtos (chave text primary key, nome text not null, categoria text default 'out', vezes int default 0, ultima_compra date, intervalo int,
  despensa boolean default false, estoque text default 'tem', atualizado_em timestamptz default now());
create table if not exists mc_mercados (id uuid primary key default gen_random_uuid(), nome text not null, ordem_cat text[] default '{}', ordem int default 0, apagado boolean default false);
create table if not exists mc_precos (id bigserial primary key, chave text not null, nome text, mercado text, preco numeric not null, data date default (now() at time zone 'America/Sao_Paulo')::date, fonte text default 'app');
create index if not exists mc_precos_chave on mc_precos(chave, data desc);
create table if not exists mc_compras (id uuid primary key default gen_random_uuid(), data date default (now() at time zone 'America/Sao_Paulo')::date, mercado text, total numeric,
  itens jsonb default '[]', lista text, fonte text default 'app', por text, lancado_financas boolean default false, criado_em timestamptz default now());
create table if not exists mc_login_falhas (id bigserial primary key, ip text, em timestamptz default now());

alter table mc_meta enable row level security; alter table mc_pessoas enable row level security; alter table mc_listas enable row level security;
alter table mc_itens enable row level security; alter table mc_produtos enable row level security; alter table mc_mercados enable row level security;
alter table mc_precos enable row level security; alter table mc_compras enable row level security; alter table mc_login_falhas enable row level security;

create or replace function mc_bump() returns bigint language sql as $$
  update mc_meta set ver = ver + 1 where chave = 'ver' returning ver; $$;

insert into mc_meta(chave, valor, ver) values ('ver', null, 1) on conflict do nothing;
-- pessoas, códigos e token das finanças: arquivo local (não versionado)
insert into mc_listas(nome, icone, ordem, padrao) select * from (values ('Mercado','🛒',1,true), ('Atacadão – mês','📦',2,false), ('Feira','🥕',3,false), ('Farmácia','💊',4,false)) v
  where not exists (select 1 from mc_listas);
insert into mc_mercados(nome, ordem, ordem_cat) select * from (values
  ('Ultrabox',1,'{hort,pad,frios,acou,merc,mat,doce,beb,cong,limp,hig,pet,util,farm,out}'::text[]),
  ('Atacadão',2,'{merc,mat,beb,doce,limp,hig,frios,acou,cong,hort,pad,pet,util,farm,out}'::text[]),
  ('Mais Você',3,'{hort,pad,acou,frios,merc,mat,doce,beb,cong,limp,hig,pet,util,farm,out}'::text[]),
  ('Feira',4,'{hort,pad,frios,acou,merc,mat,doce,beb,cong,limp,hig,pet,util,farm,out}'::text[])) v
  where not exists (select 1 from mc_mercados);
select 'ok' as resultado, (select count(*) from mc_pessoas) pessoas, (select count(*) from mc_listas) listas, (select count(*) from mc_mercados) mercados;

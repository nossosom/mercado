// Servidor falso para os testes de tela: responde como a função "mercado" do Supabase, só com dados inventados.
// Nada aqui é dado real da família (este repositório é público).
// na comparação de visual as duas versões usam o mesmo "agora" (VISUAL_AGORA)
const hoje = new Date((Number(process.env.VISUAL_AGORA) * 1000 || Date.now()) - 3 * 3600e3);
const dia = (n) => new Date(hoje.getTime() + n * 86400e3).toISOString().slice(0, 10);
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const PESSOAS = {
  admin: { codigo: '9001', eu: { id: id(1), nome: 'Pessoa Admin', papel: 'admin' } },
  membro: { codigo: '9002', eu: { id: id(2), nome: 'Pessoa Membro', papel: 'membro' } },
  crianca: { codigo: '9003', eu: { id: id(3), nome: 'Pessoa Criança', papel: 'crianca' } },
};
const quem = (codigo) => Object.values(PESSOAS).find((p) => p.codigo === String(codigo || ''));

const LISTAS = [
  { id: id(11), nome: 'Mercado', icone: '🛒', ordem: 0, padrao: true },
  { id: id(12), nome: 'Farmácia', icone: '💊', ordem: 1, padrao: false },
];
const ITENS = [
  { id: id(21), lista_id: id(11), nome: 'Leite', qtd: '2', categoria: 'lat', obs: '', comprado: false, aprovado: true, criado_por: 'Pessoa Admin', criado_em: hoje.toISOString() },
  { id: id(22), lista_id: id(11), nome: 'Pão de forma', qtd: '', categoria: 'pad', obs: 'integral', comprado: true, comprado_por: 'Pessoa Membro', aprovado: true, criado_por: 'Pessoa Membro', criado_em: hoje.toISOString() },
  { id: id(23), lista_id: id(11), nome: 'Chocolate', qtd: '1', categoria: 'doc', obs: '', comprado: false, aprovado: false, criado_por: 'Pessoa Criança', criado_em: hoje.toISOString() },
];
const PRODUTOS = [
  { chave: 'leite', nome: 'Leite', categoria: 'lat', vezes: 12, ultima_compra: dia(-6), intervalo: 7, despensa: true, estoque: 'acabando' },
  { chave: 'arroz', nome: 'Arroz', categoria: 'mer', vezes: 4, ultima_compra: dia(-30), intervalo: 30, despensa: true, estoque: 'tem' },
];
const MERCADOS = [{ id: id(31), nome: 'Mercado Teste', ordem_cat: [], ordem: 0 }];
const PRECOS = [{ chave: 'leite', mercado: 'Mercado Teste', preco: 5.49, data: dia(-6) }];
const COMPRAS = [{ id: id(41), data: dia(-6), mercado: 'Mercado Teste', total: 123.45, lista: 'Mercado', fonte: 'app', por: 'Pessoa Admin', itens: [{ nome: 'Leite', qtd: '2', preco: 5.49 }], lancado_financas: false }];

export function responder(corpo, desconhecidas) {
  const a = corpo.acao;
  if (a === 'login') { const p = quem(corpo.codigo); return p ? [200, { eu: p.eu }] : [401, { erro: 'Código não encontrado' }]; }
  const p = quem(corpo.codigo);
  if (!p) return [401, { erro: 'Código inválido', sair: true }];
  const admin = p.eu.papel === 'admin';
  switch (a) {
    case 'ver': return [200, { ver: 1 }];
    case 'estado': return [200, { ver: 1, eu: p.eu, listas: LISTAS, itens: ITENS, produtos: PRODUTOS, mercados: MERCADOS,
      pessoas: Object.values(PESSOAS).map((x, i) => ({ ...x.eu, ordem: i, ...(admin ? { codigo: x.codigo } : {}) })), precos: PRECOS, padrao: null, cotacao: null }];
    case 'ops': return [200, { ok: true, ver: 2, erros: [] }];
    case 'compras': return [200, { compras: COMPRAS }];
    case 'precos': return [200, { precos: PRECOS }];
    case 'compra_fotos': return [200, { fotos: [] }];
    default: desconhecidas?.add(a); return [200, { ok: true }];
  }
}

export async function servidorFalso(page, desconhecidas = new Set()) {
  await page.route('**/functions/v1/**', async (route) => {
    const corpo = JSON.parse(route.request().postData() || '{}');
    const [status, json] = responder(corpo, desconhecidas);
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) });
  });
}

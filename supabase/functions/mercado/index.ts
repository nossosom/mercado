// Mercado – lista de compras da família (Supabase Edge Function "mercado")
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const GEMINI = Deno.env.get("GEMINI_API_KEY") || "";
let MODELO = "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const CATS: Record<string, string> = {
  hort: "Verduras e legumes (e ovos)", fruta: "Frutas", pad: "Padaria",
  lat: "Leites e laticínios (leite, iogurte, manteiga, requeijão, creme de leite)", frios: "Frios e queijos (queijo, presunto, mortadela, peito de peru)",
  acou: "Carnes (boi, porco, linguiça, bacon)", aves: "Aves (frango, peru)", peixe: "Peixes e frutos do mar",
  graos: "Grãos e cereais (arroz, feijão, lentilha, aveia, pipoca)", massa: "Massas (macarrão, lasanha, miojo)", oleo: "Óleos, azeites e vinagres",
  temp: "Temperos e condimentos (sal, pimenta, caldos, ervas, shoyu)", molho: "Molhos e enlatados (molho/extrato de tomate, maionese, ketchup, atum, milho, azeitona)",
  conf: "Confeitaria e farinhas (açúcar, farinhas, fermento, leite condensado, mistura para bolo, gelatina, chocolate em pó)", merc: "Mercearia (outros)",
  mat: "Café da manhã (café, achocolatado, cereal, geleia, mel, chá)", bisc: "Biscoitos e bolachas", doce: "Doces e sobremesas (chocolate, balas, sorvete)",
  snack: "Salgadinhos e petiscos (chips, batata palha, amendoim, castanhas)", beb: "Bebidas (água, refrigerante, suco)", alc: "Bebidas alcoólicas",
  cong: "Congelados", lav: "Lavanderia (sabão em pó/líquido/barra, amaciante, alvejante)", coz: "Limpeza da cozinha (detergente, esponja, desengordurante, palha de aço)",
  limp: "Limpeza da casa (água sanitária, desinfetante, multiuso, saco de lixo, vassoura)", papel: "Papéis e descartáveis (papel higiênico, papel toalha, guardanapo, alumínio, filme PVC, copos)",
  hig: "Higiene e beleza", bebe: "Bebê (fralda, lenço umedecido)", pet: "Pet", util: "Utilidades (pilhas, lâmpadas, velas, carvão)", farm: "Farmácia", out: "Outros",
};

export function chave(n: string) {
  let s = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  s = s.split(" ").map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.replace(/(oe|ae)s$/, "ao").replace(/s$/, "") : w)).join(" ");
  return s;
}
export function qtdNum(q: string) {
  const m = String(q || "").replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 1;
}
function hoje() { return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); }

async function gemini(prompt: string, imgs: { mime: string; b64: string }[] = []) {
  if (!GEMINI) throw new Error("Falta a chave GEMINI_API_KEY nos segredos do Supabase.");
  const G = "https://generativelanguage.googleapis.com/v1beta/models";
  let cands = [...new Set([MODELO, "gemini-flash-lite-latest", "gemini-flash-latest"].filter(Boolean))];
  try {
    const lm = await (await fetch(G + "?pageSize=200&key=" + GEMINI)).json();
    const fl = (lm.models || []).filter((x: any) => /flash/.test(x.name) && !/image|tts|live|audio|exp|preview|embed/.test(x.name) && (x.supportedGenerationMethods || []).includes("generateContent"))
      .map((x: any) => x.name.replace("models/", "")).sort((a: string, b: string) => (/lite/.test(b) ? 1 : 0) - (/lite/.test(a) ? 1 : 0));
    cands = [...new Set([...cands, ...fl])].slice(0, 6);
  } catch (_e) { /* segue com a lista padrão */ }
  const erros: string[] = [];
  let ultimo = "";
  for (const mod of cands) {
    let r: Response;
    try {
      r = await fetch(G + "/" + mod + ":generateContent?key=" + GEMINI, {
        signal: AbortSignal.timeout(35000), method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }, ...imgs.map((i) => ({ inline_data: { mime_type: i.mime || "image/jpeg", data: i.b64 } }))] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
      });
    } catch (_e) { ultimo = mod + ": demorou demais"; continue; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) { MODELO = mod; return JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text || "{}"); }
    ultimo = mod + ": " + (j.error?.message || r.status);
    erros.push(mod + ":" + r.status);
  }
  throw new Error("IA indisponível (" + erros.join(", ") + " · " + ultimo.slice(0, 120) + ")");
}

const bump = async () => { const { data } = await db.rpc("mc_bump"); return data; };
async function ver() { const { data } = await db.from("mc_meta").select("ver").eq("chave", "ver").single(); return data?.ver || 0; }

async function estado(eu: any) {
  const [v, l, i, p, m, ps, pr, mt] = await Promise.all([
    ver(),
    db.from("mc_listas").select("*").eq("apagado", false).order("ordem"),
    db.from("mc_itens").select("*").eq("apagado", false).order("criado_em"),
    db.from("mc_produtos").select("*").order("vezes", { ascending: false }).limit(1500),
    db.from("mc_mercados").select("*").eq("apagado", false).order("ordem"),
    db.from("mc_pessoas").select(eu.papel === "admin" ? "id,nome,papel,codigo,ordem" : "id,nome,papel,ordem").order("ordem"),
    db.from("mc_precos").select("chave,mercado,preco,data").gte("data", new Date(Date.now() - 400 * 86400e3).toISOString().slice(0, 10)).order("data", { ascending: false }).limit(4000),
    db.from("mc_meta").select("chave,valor").in("chave", ["compra_padrao", "cotacao_ifood"]),
  ]);
  const meta: Record<string, any> = {};
  for (const x of mt.data || []) { try { meta[x.chave] = JSON.parse(x.valor || "null"); } catch (_e) { /* ignora */ } }
  // último preço por produto+mercado
  const ult: Record<string, any> = {};
  for (const x of pr.data || []) { const k = x.chave + "|" + x.mercado; if (!ult[k]) ult[k] = x; }
  return { ver: v, eu, listas: l.data, itens: i.data, produtos: p.data, mercados: m.data, pessoas: ps.data, precos: Object.values(ult), padrao: meta.compra_padrao || null, cotacao: meta.cotacao_ifood || null };
}

async function aplicarOps(eu: any, ops: any[]) {
  const crianca = eu.papel === "crianca", admin = eu.papel === "admin";
  const agora = new Date().toISOString();
  const erros: string[] = [];
  for (const op of ops || []) {
   try {
    if (op.t === "item") {
      const it = op.d || {};
      if (!it.id) continue;
      const { data: atual } = await db.from("mc_itens").select("*").eq("id", it.id).maybeSingle();
      if (crianca) {
        if (atual && (atual.criado_por !== eu.nome || atual.aprovado)) { if (!("comprado" in it) || Object.keys(it).length > 3) continue; }
        if (!atual) { it.aprovado = false; }
        delete it.preco;
      }
      if (!atual) {
        if (!it.nome || !it.lista_id) continue;
        it.criado_por = eu.nome; if (it.aprovado === undefined) it.aprovado = true;
      }
      if ("aprovado" in it && it.aprovado && !admin && atual && !atual.aprovado) delete it.aprovado;
      if (it.comprado === true && !(atual && atual.comprado)) { it.comprado_em = agora; it.comprado_por = eu.nome; }
      if (it.comprado === false) { it.comprado_em = null; it.comprado_por = null; }
      const linha: any = { ...it, atualizado_em: agora };
      delete linha.criado_em;
      const { error } = atual ? await db.from("mc_itens").update(linha).eq("id", it.id) : await db.from("mc_itens").insert(linha);
      if (error) throw new Error("Item: " + error.message);
      const nome = it.nome || atual?.nome;
      if (nome && (it.categoria || !atual)) {
        const k = chave(nome);
        const { data: pd } = await db.from("mc_produtos").select("chave,categoria").eq("chave", k).maybeSingle();
        if (!pd) await db.from("mc_produtos").insert({ chave: k, nome, categoria: it.categoria || "out" });
        else if (it.categoria && op.catManual) await db.from("mc_produtos").update({ categoria: it.categoria, atualizado_em: agora }).eq("chave", k);
      }
    } else if (op.t === "item_del") {
      const { data: atual } = await db.from("mc_itens").select("criado_por,aprovado").eq("id", op.id).maybeSingle();
      if (!atual) continue;
      if (crianca && (atual.criado_por !== eu.nome || atual.aprovado)) continue;
      await db.from("mc_itens").update({ apagado: true, atualizado_em: agora }).eq("id", op.id);
    } else if (op.t === "lista" && !crianca) {
      const { data: ex } = await db.from("mc_listas").select("id").eq("id", op.d.id).maybeSingle();
      if (ex) await db.from("mc_listas").update({ ...op.d, atualizado_em: agora }).eq("id", op.d.id);
      else if (op.d.nome) await db.from("mc_listas").insert({ ...op.d, atualizado_em: agora });
    } else if (op.t === "lista_del" && admin) {
      await db.from("mc_listas").update({ apagado: true }).eq("id", op.id);
      await db.from("mc_itens").update({ apagado: true }).eq("lista_id", op.id);
    } else if (op.t === "produto" && !crianca) {
      const d = op.d || {}; if (!d.chave) continue;
      const { data: pd } = await db.from("mc_produtos").select("chave").eq("chave", d.chave).maybeSingle();
      if (pd) await db.from("mc_produtos").update({ ...d, atualizado_em: agora }).eq("chave", d.chave);
      else if (d.nome) await db.from("mc_produtos").insert({ ...d, atualizado_em: agora });
    } else if (op.t === "mercado" && admin) {
      const { data: ex } = await db.from("mc_mercados").select("id").eq("id", op.d.id).maybeSingle();
      if (ex) await db.from("mc_mercados").update(op.d).eq("id", op.d.id);
      else if (op.d.nome) await db.from("mc_mercados").insert(op.d);
    }
   } catch (e) { erros.push(String((e as Error).message || e)); }
  }
  return erros;
}

// fotos da nota fiscal: Storage privado "notas", pasta = id da compra
const BUCKET = "notas";
async function guardarFotos(id: string, imgs: any[]) {
  if (!imgs?.length) return 0;
  await db.storage.createBucket(BUCKET, { public: false }).catch(() => {});
  const { data: ex } = await db.storage.from(BUCKET).list(id);
  let n = 0;
  for (const [i, im] of imgs.slice(0, 6).entries()) {
    if (!im?.b64) continue;
    const bin = Uint8Array.from(atob(im.b64), (c) => c.charCodeAt(0));
    const { error } = await db.storage.from(BUCKET).upload(`${id}/${Date.now()}_${(ex || []).length + i}.jpg`, bin, { contentType: im.mime || "image/jpeg" });
    if (!error) n++;
  }
  return n;
}
async function fotosDaCompra(id: string) {
  const { data } = await db.storage.from(BUCKET).list(id, { sortBy: { column: "name", order: "asc" } });
  const paths = (data || []).filter((f: any) => f.name && !f.name.startsWith(".")).map((f: any) => `${id}/${f.name}`);
  if (!paths.length) return [];
  const { data: urls } = await db.storage.from(BUCKET).createSignedUrls(paths, 3600);
  return (urls || []).map((u: any) => u.signedUrl).filter(Boolean);
}

async function finalizar(eu: any, b: any) {
  if (eu.papel === "crianca") throw new Error("Só os adultos finalizam a compra.");
  const ids: string[] = b.ids || [];
  const { data: itens } = await db.from("mc_itens").select("*").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const lista = b.lista_id ? (await db.from("mc_listas").select("nome").eq("id", b.lista_id).maybeSingle()).data?.nome : "";
  const mercado = String(b.mercado || "").trim();
  const data = b.data || hoje();
  const reg: any[] = [];
  const precos: any[] = [];
  for (const it of itens || []) {
    const preco = it.preco != null ? Number(it.preco) : null;
    reg.push({ nome: it.nome, qtd: it.qtd, preco, total: preco != null ? Math.round(preco * qtdNum(it.qtd) * 100) / 100 : null });
    if (preco != null && preco > 0 && mercado) precos.push({ chave: chave(it.nome), nome: it.nome, mercado, preco, data, fonte: b.fonte || "app" });
  }
  for (const n of b.nota_itens || []) {
    if (n.preco_unit > 0 && mercado) precos.push({ chave: chave(n.corresponde || n.nome), nome: n.corresponde || n.nome, mercado, preco: n.preco_unit, data, fonte: "nota" });
  }
  const somaItens = reg.reduce((s, x) => s + (x.total || 0), 0);
  const total = Number(b.total) > 0 ? Number(b.total) : Math.round(somaItens * 100) / 100;
  const { data: compra, error } = await db.from("mc_compras").insert({
    data, mercado, total, itens: b.nota_itens?.length ? b.nota_itens : reg, lista, fonte: b.fonte || "app", por: eu.nome,
  }).select().single();
  if (error) throw new Error(error.message);
  if (precos.length) {
    const vist = new Set<string>();
    await db.from("mc_precos").insert(precos.filter((p) => { const k = p.chave + "|" + p.mercado; if (vist.has(k)) return false; vist.add(k); return true; }));
  }
  // frequência e despensa
  for (const it of itens || []) {
    const k = chave(it.nome);
    const { data: pd } = await db.from("mc_produtos").select("*").eq("chave", k).maybeSingle();
    if (!pd) { await db.from("mc_produtos").insert({ chave: k, nome: it.nome, categoria: it.categoria, vezes: 1, ultima_compra: data }); continue; }
    let intervalo = pd.intervalo;
    if (pd.ultima_compra) {
      const dias = Math.round((Date.parse(data) - Date.parse(pd.ultima_compra)) / 86400e3);
      if (dias >= 2) intervalo = intervalo ? Math.round(intervalo * 0.6 + dias * 0.4) : dias;
    }
    await db.from("mc_produtos").update({ vezes: (pd.vezes || 0) + 1, ultima_compra: data, intervalo, estoque: "tem", atualizado_em: new Date().toISOString() }).eq("chave", k);
  }
  if (ids.length) await db.from("mc_itens").update({ apagado: true, atualizado_em: new Date().toISOString() }).in("id", ids);
  return compra;
}

const NOTA_PROMPT = (lista: string[]) => `Você lê fotos de cupom fiscal / NFC-e de supermercado brasileiro.
Devolva JSON: {"mercado": nome fantasia do estabelecimento (curto, ex.: "Ultrabox", "Atacadão", "Mais Você") ou "", "data":"AAAA-MM-DD" ou "", "total": valor total pago (número),
"itens":[{"nome": nome legível em português (expanda abreviações: "LTE UHT INTEG PIRAC 1L" -> "Leite integral Piracanjuba 1L"), "qtd": número, "unidade":"un"|"kg"|"l", "preco_unit": número, "preco_total": número,
"corresponde": nome EXATO de um item desta lista de compras que seja o mesmo produto, ou null}]}.
Lista de compras: ${JSON.stringify(lista)}.
Use ponto decimal. Ignore descontos como itens separados (abata do item). Se não for um cupom, devolva {"itens":[],"erro":"não parece uma nota fiscal"}.`;

const PRODUTO_PROMPT = (lista: string[]) => `Você vê fotos tiradas no supermercado (Brasil): a embalagem de um produto e/ou a etiqueta de preço da gôndola.
Devolva JSON: {"nome": nome genérico e curto como numa lista de compras, com inicial maiúscula (ex.: "Detergente", "Leite integral", "Arroz", "Papel higiênico"),
"marca": marca do produto ou "", "detalhe": variação e tamanho/peso (ex.: "neutro 500 ml", "tipo 1 5 kg", "12 rolos folha dupla") ou "",
"preco": preço por unidade (ou por kg, se vendido a granel) em reais, número com ponto decimal, ou null se não aparecer preço,
"unidade": "un" ou "kg", "preco_obs": outro preço que apareça (ex.: "R$ 3,99 levando 3", "clube R$ 4,49") ou "",
"categoria": chave de ${JSON.stringify(CATS)},
"corresponde": nome EXATO de um item desta lista de compras que seja este produto (mesmo genérico, ex.: "Detergente" para um detergente Ypê) ou null,
"erro": "" ou uma frase curta se não der para identificar o produto}.
Lista de compras: ${JSON.stringify(lista.slice(0, 200))}.
Se houver preço normal e promocional para qualquer quantidade, use o promocional em "preco". Não invente preço que não esteja visível.`;

const IA_PROMPT = (texto: string, conhecidos: string[]) => `Você organiza uma lista de compras de supermercado de uma família de Brasília.
Transforme o texto (pode ser ditado por voz, uma mensagem de WhatsApp, uma receita ou um pedido como "coisas para churrasco para 10 pessoas") em itens.
Categorias (use a chave): ${JSON.stringify(CATS)}.
Produtos que a família já usa (prefira exatamente estes nomes quando for o mesmo produto): ${JSON.stringify(conhecidos.slice(0, 300))}.
Responda JSON: {"itens":[{"nome":"nome curto com inicial maiúscula, no singular quando fizer sentido (ex.: \\"Tomate\\", \\"Papel higiênico\\")","qtd":"quantidade com unidade se houver (\\"2\\", \\"1 kg\\", \\"500 g\\", \\"2 pacotes\\") ou \\"\\"","categoria":"chave","obs":"marca/detalhe ou \\"\\""}]}.
Número antes do item é quantidade de unidades ("2 leites" -> nome "Leite", qtd "2"); só use unidade (kg, g, l) se ela foi dita. Não invente itens que não foram pedidos, exceto quando o texto pedir ingredientes de uma receita ou itens para uma ocasião (aí liste o necessário com quantidades razoáveis).
Texto: """${texto.slice(0, 4000)}"""`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let b: any = {};
  try {
    if (req.method === "GET") b = Object.fromEntries(new URL(req.url).searchParams);
    else b = await req.json();
  } catch (_e) { return out({ erro: "Pedido inválido" }, 400); }
  const acao = b.acao || "";
  try {
    // ---- integração com a tarefa de finanças (token fixo) ----
    // cotação do iFood gravada pela tarefa agendada (mesmo token das finanças)
    if (acao === "cotacao_salvar" || acao === "padrao_ler") {
      const { data: t } = await db.from("mc_meta").select("valor").eq("chave", "fin_token").single();
      if (!b.token || b.token !== t?.valor) return out({ erro: "token inválido" }, 401);
      if (acao === "padrao_ler") { const { data } = await db.from("mc_meta").select("valor").eq("chave", "compra_padrao").maybeSingle(); return out({ padrao: data?.valor ? JSON.parse(data.valor) : null }); }
      await db.from("mc_meta").upsert({ chave: "cotacao_ifood", valor: JSON.stringify({ ...b.cotacao, em: new Date().toISOString() }) });
      return out({ ok: true, ver: await bump() });
    }

    if (acao === "fin_pendentes" || acao === "fin_marcar") {
      const { data: t } = await db.from("mc_meta").select("valor").eq("chave", "fin_token").single();
      if (!b.token || b.token !== t?.valor) return out({ erro: "token inválido" }, 401);
      if (acao === "fin_marcar") {
        const ids = String(b.ids || "").split(",").filter(Boolean);
        if (ids.length) await db.from("mc_compras").update({ lancado_financas: true }).in("id", ids);
        await bump();
        return out({ ok: true, marcadas: ids.length });
      }
      const { data } = await db.from("mc_compras").select("id,data,mercado,total,lista,fonte,por,itens").eq("lancado_financas", false).order("data");
      return out({ compras: data });
    }

    if (acao === "login") {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "?";
      const desde = new Date(Date.now() - 15 * 60e3).toISOString();
      const { count } = await db.from("mc_login_falhas").select("id", { count: "exact", head: true }).eq("ip", ip).gte("em", desde);
      if ((count || 0) >= 10) return out({ erro: "Muitas tentativas. Espere 15 minutos." }, 429);
      const { data: p } = await db.from("mc_pessoas").select("id,nome,papel").eq("codigo", String(b.codigo || "").trim()).maybeSingle();
      if (!p) { await db.from("mc_login_falhas").insert({ ip }); return out({ erro: "Código não encontrado" }, 401); }
      return out({ eu: p });
    }

    const { data: eu } = await db.from("mc_pessoas").select("id,nome,papel").eq("codigo", String(b.codigo || "")).maybeSingle();
    if (!eu) return out({ erro: "Código inválido", sair: true }, 401);

    if (acao === "ver") return out({ ver: await ver() });
    if (acao === "estado") return out(await estado(eu));

    if (acao === "ops") {
      const erros = await aplicarOps(eu, b.ops);
      const v = await bump();
      return out({ ok: true, ver: v, erros });
    }

    if (acao === "ia") {
      const { data: pr } = await db.from("mc_produtos").select("nome").order("vezes", { ascending: false }).limit(300);
      const r = await gemini(IA_PROMPT(String(b.texto || ""), (pr || []).map((x: any) => x.nome)));
      const itens = (r.itens || []).filter((x: any) => x && x.nome).map((x: any) => ({
        nome: String(x.nome).slice(0, 80), qtd: String(x.qtd || "").slice(0, 30), obs: String(x.obs || "").slice(0, 120), categoria: CATS[x.categoria] ? x.categoria : "out",
      }));
      return out({ itens });
    }

    if (acao === "produto_foto") {
      const imgs = (b.imgs || []).slice(0, 3).map((i: any) => ({ mime: i.mime, b64: i.b64 }));
      if (!imgs.length) throw new Error("Mande a foto do produto.");
      const r = await gemini(PRODUTO_PROMPT((b.lista || []).map((x: any) => String(x))), imgs);
      const preco = typeof r.preco === "number" ? r.preco : (r.preco ? Number(String(r.preco).replace(",", ".")) || null : null);
      return out({
        nome: String(r.nome || "").slice(0, 80), marca: String(r.marca || "").slice(0, 60), detalhe: String(r.detalhe || "").slice(0, 80),
        preco, unidade: r.unidade === "kg" ? "kg" : "un", preco_obs: String(r.preco_obs || "").slice(0, 80),
        categoria: CATS[r.categoria] ? r.categoria : "out", corresponde: r.corresponde || null, erro: r.erro || "",
      });
    }

    if (acao === "nota") {
      const imgs = (b.imgs || []).slice(0, 4).map((i: any) => ({ mime: i.mime, b64: i.b64 }));
      if (!imgs.length) throw new Error("Mande a foto da nota.");
      const r = await gemini(NOTA_PROMPT(b.lista || []), imgs);
      return out(r);
    }

    if (acao === "padrao_salvar" && eu.papel === "admin") {
      const itens = (b.itens || []).filter((x: any) => x && x.nome).slice(0, 150).map((x: any) => ({ nome: String(x.nome).slice(0, 80), qtd: String(x.qtd || "").slice(0, 20), categoria: CATS[x.categoria] ? x.categoria : "out" }));
      await db.from("mc_meta").upsert({ chave: "compra_padrao", valor: JSON.stringify(itens) });
      return out({ ok: true, ver: await bump() });
    }
    if (acao === "compra_fotos") return out({ fotos: await fotosDaCompra(String(b.id || "")) });
    if (acao === "compra_foto_add" && eu.papel !== "crianca") {
      const n = await guardarFotos(String(b.id || ""), (b.imgs || []).map((i: any) => ({ mime: i.mime, b64: i.b64 })));
      return out({ ok: true, n, fotos: await fotosDaCompra(String(b.id || "")) });
    }

    if (acao === "finalizar") {
      const compra: any = await finalizar(eu, b);
      if (b.imgs?.length) { try { compra.fotos = await guardarFotos(compra.id, b.imgs); } catch (_e) { /* a compra fica salva mesmo sem a foto */ } }
      const v = await bump();
      return out({ ok: true, compra, ver: v });
    }

    if (acao === "compras") {
      const { data } = await db.from("mc_compras").select("*").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(200);
      return out({ compras: data });
    }
    if (acao === "compra_del" && eu.papel === "admin") {
      await db.from("mc_compras").delete().eq("id", b.id);
      return out({ ok: true });
    }
    if (acao === "precos") {
      const { data } = await db.from("mc_precos").select("*").eq("chave", chave(b.nome || b.chave || "")).order("data", { ascending: false }).limit(60);
      return out({ precos: data });
    }

    if (acao === "pessoa" && eu.papel === "admin") {
      const d = b.d || {};
      if (d.codigo && !/^\d{4,8}$/.test(d.codigo)) throw new Error("Código: 4 a 8 números.");
      if (d.id) await db.from("mc_pessoas").update(d).eq("id", d.id);
      else {
        if (!d.codigo) d.codigo = String(Math.floor(1000 + Math.random() * 9000));
        const { error } = await db.from("mc_pessoas").insert(d);
        if (error) throw new Error(/duplicate/.test(error.message) ? "Esse código já existe." : error.message);
      }
      await bump();
      return out(await estado(eu));
    }
    if (acao === "pessoa_del" && eu.papel === "admin") {
      if (b.id === eu.id) throw new Error("Você não pode apagar a si mesmo.");
      await db.from("mc_pessoas").delete().eq("id", b.id);
      return out(await estado(eu));
    }

    return out({ erro: "Ação desconhecida ou sem permissão: " + acao }, 400);
  } catch (e) {
    return out({ erro: String((e as Error).message || e) }, 500);
  }
});

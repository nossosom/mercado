// Mercado · foto do produto, compartilhar, despensa, gastos, compra do mês e exportar (parte do app; as partes dividem as mesmas variáveis globais)
// ---------- foto do produto: IA lê marca, tamanho e preço da embalagem/etiqueta ----------
function pegarFoto(){return new Promise(ok=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.setAttribute('capture','environment');f.multiple=true;f.className='hide';
  f.onchange=()=>{ok(f.files&&f.files.length?f.files:null);f.remove()};document.body.appendChild(f);f.click()})}
async function lerProduto(files,nomes){if(!navigator.onLine)throw new Error('sem internet');const imgs=await lerImgs([...files].slice(0,3));const r=await api('produto_foto',{imgs,lista:nomes});if(r.erro&&!r.nome)throw new Error(r.erro);return r}
const obsFoto=r=>[r.marca,r.detalhe].filter(Boolean).join(' ').slice(0,120);
async function fotoProduto(){const files=await pegarFoto();if(!files)return;const L=lista();if(!L)return;
  const abertos=S.itens.filter(i=>i.lista_id===L.id&&!i.comprado);
  sheet('<h2>📷 Lendo o produto…</h2><p class="mu"><span class="spin"></span> Identificando produto, marca e preço</p>');
  let r;try{r=await lerProduto(files,abertos.map(i=>i.nome))}catch(e){fechar();toast('Não consegui ler a foto: '+e.message);return}
  const it=(r.corresponde&&abertos.find(i=>chave(i.nome)===chave(r.corresponde)))||jaNaLista(r.nome,L.id);
  let cat=refinar(it?.categoria||r.categoria,it?.nome||r.nome);const pod=!KID();
  const s=sheet('<h2>📷 '+(it?'Está na lista: '+esc(it.nome):'Produto novo')+'</h2>'+
    '<div class="f"><label>Item</label><input id="fN" value="'+esc(it?.nome||r.nome)+'"></div>'+
    '<div class="f"><label>Marca / detalhe</label><input id="fO" value="'+esc(obsFoto(r)||it?.obs||'')+'"></div>'+
    (pod?'<div class="f"><label>Preço '+(r.unidade==='kg'?'por kg':'por unidade')+'</label><input id="fP" inputmode="decimal" value="'+(r.preco!=null?String(r.preco).replace('.',','):'')+'" placeholder="não vi preço na foto"></div>'+(r.preco_obs?'<p class="mu">🏷️ '+esc(r.preco_obs)+'</p>':''):'')+
    (it?'':'<div class="f"><label>Corredor</label><select id="fC">'+CATS.map(c=>'<option value="'+c[0]+'"'+(c[0]===cat?' selected':'')+'>'+c[1]+' '+c[2]+'</option>').join('')+'</select></div>')+
    '<button class="btn" id="fOk">'+(MODO&&pod?'🛒 Pôr no carrinho':it?'Salvar no item':'＋ Adicionar à lista')+'</button><button class="btn sec2" id="fOut">📷 Tirar outra foto</button>');
  s.querySelector('#fOut').onclick=()=>{fechar();fotoProduto()};
  s.querySelector('#fOk').onclick=()=>{const nome=s.querySelector('#fN').value.trim()||r.nome;const obs=s.querySelector('#fO').value.trim();const pr=pod?num(s.querySelector('#fP').value):null;
    const d=it?{id:it.id,nome,obs}:{id:uid(),lista_id:L.id,nome,qtd:'',obs,categoria:s.querySelector('#fC').value,...(KID()?{aprovado:false}:{})};
    if(pr!=null)d.preco=pr;if(MODO&&pod)d.comprado=true;fazer({t:'item',d});fechar();if(navigator.vibrate)navigator.vibrate(15);
    toast(nome+(obs?' · '+obs:'')+(pr!=null?' · '+brl(pr):'')+(MODO&&pod?' no carrinho':it?' atualizado':' adicionado'))}}
// botão 📷 dentro de uma tela (editar item / preço rápido): preenche marca e preço sem sair dela
async function fotoNoCampo(btn,nome,fObs,fPreco,depois){const files=await pegarFoto();if(!files)return;const t0=btn.textContent;btn.disabled=true;btn.innerHTML='<span class="spin"></span> Lendo a foto…';
  try{const r=await lerProduto(files,[nome]);const o=obsFoto(r);if(o&&fObs)fObs.value=o;if(r.preco!=null&&fPreco)fPreco.value=String(r.preco).replace('.',',');
    toast(r.preco!=null||o?'Li: '+[o,r.preco!=null?brl(r.preco):''].filter(Boolean).join(' · ')+(r.preco_obs?' ('+r.preco_obs+')':''):'Não achei marca nem preço na foto');if(depois)depois(r,o)}
  catch(e){toast('Não consegui ler a foto: '+e.message)}btn.disabled=false;btn.textContent=t0}

function finalizar(){const L=lista();const ok=S.itens.filter(i=>i.lista_id===L.id&&i.comprado&&i.aprovado);const t=totais();let NOTA=null,NIMGS=null;
  if(!navigator.onLine)return toast('Sem internet: finalize quando a conexão voltar (o carrinho fica salvo).');
  const merc=MODO?.mercado||S.mercados[0]?.nome||'';
  const s=sheet('<h2>✅ Finalizar compra</h2><p class="mu">'+ok.length+' itens no carrinho'+(t.car?' · somando '+brl(t.car):'')+'</p>'+
    '<button class="btn sec2" id="fNota">📷 Ler nota fiscal (foto do cupom)</button><input type="file" id="fArq" accept="image/*" capture="environment" multiple class="hide"><div id="fRes"></div>'+
    '<div class="f"><label>Mercado</label><input id="fM" list="mercs" value="'+esc(merc)+'"><datalist id="mercs">'+S.mercados.map(m=>'<option value="'+esc(m.nome)+'">').join('')+'</datalist></div>'+
    '<div class="row"><div class="f"><label>Total pago</label><input id="fT" inputmode="decimal" value="'+(t.car?t.car.toFixed(2).replace('.',','):'')+'"></div><div class="f"><label>Data</label><input id="fD" type="date" value="'+new Date(Date.now()-108e5).toISOString().slice(0,10)+'"></div></div>'+
    '<p class="mu">Vai para o histórico, atualiza os preços, a despensa e entra nas finanças da casa.</p><button class="btn" id="fOk">Concluir compra</button><button class="btn dg" id="fLimpa">Só limpar o carrinho (sem registrar)</button>');
  s.querySelector('#fNota').onclick=()=>s.querySelector('#fArq').click();
  s.querySelector('#fArq').onchange=async e=>{if(!e.target.files.length)return;const r=s.querySelector('#fRes');r.innerHTML='<p><span class="spin"></span> Lendo a nota…</p>';
    try{const imgs=await lerImgs(e.target.files);NIMGS=imgs;const n=await api('nota',{imgs,lista:ok.map(i=>i.nome)});if(n.erro)throw new Error(n.erro);NOTA=n;
      if(n.mercado)s.querySelector('#fM').value=n.mercado;if(n.total)s.querySelector('#fT').value=Number(n.total).toFixed(2).replace('.',',');if(n.data)s.querySelector('#fD').value=n.data;
      const cor=(n.itens||[]).filter(x=>x.corresponde).length;
      r.innerHTML='<div class="card">🧾 <b>'+(n.itens||[]).length+' itens lidos</b> · total '+brl(n.total)+'<br><span class="mu">'+cor+' batem com a lista; os preços vão para o histórico.</span><details><summary class="mu">ver itens</summary>'+(n.itens||[]).map(x=>'<div class="mu">'+esc(x.nome)+' — '+(x.qtd||1)+' × '+brl(x.preco_unit)+'</div>').join('')+'</details></div>'}
    catch(err){r.innerHTML='<p style="color:var(--rd)">'+esc(err.message)+'</p>'}};
  s.querySelector('#fOk').onclick=async e=>{const b=e.target;b.disabled=true;b.innerHTML='<span class="spin"></span> Salvando…';
    try{await flush();const r=await api('finalizar',{ids:ok.map(i=>i.id),lista_id:L.id,mercado:s.querySelector('#fM').value.trim(),total:num(s.querySelector('#fT').value),data:s.querySelector('#fD').value,fonte:NOTA?'nota':'app',nota_itens:NOTA?.itens||[],imgs:NIMGS||[]});
      MODO=null;ls.set('modo',null);if(WL){WL.release().catch(()=>{});WL=null}fechar();await sync();toast('Compra registrada: '+brl(r.compra.total)+' 🎉')}
    catch(err){b.disabled=false;b.textContent='Concluir compra';toast(err.message)}};
  s.querySelector('#fLimpa').onclick=()=>{if(!confirm('Tirar os '+ok.length+' itens do carrinho sem registrar a compra?'))return;fazer(...ok.map(i=>({t:'item_del',id:i.id})));fechar()}}

// ---------- compartilhar ----------
function compartilhar(){const L=lista();const ab=S.itens.filter(i=>i.lista_id===L.id&&i.aprovado&&!i.comprado);if(!ab.length)return toast('A lista está vazia');
  const g={};for(const i of ab)(g[i.categoria||'out']=g[i.categoria||'out']||[]).push(i);
  let t='🛒 *'+L.nome+'* ('+ab.length+' itens)\n';for(const c of ordemCat())if(g[c]){t+='\n*'+CAT[c].ic+' '+CAT[c].nome+'*\n'+g[c].map(i=>'▫️ '+i.nome+(i.qtd?' — '+i.qtd:'')+(i.obs?' ('+i.obs+')':'')).join('\n')+'\n'}
  t+='\n📲 '+location.origin+location.pathname;
  if(navigator.share)navigator.share({text:t}).catch(()=>{});else open('https://wa.me/?text='+encodeURIComponent(t))}

// ---------- despensa ----------
function rDespensa(){const M=$('#main');const ps=S.produtos.filter(p=>p.despensa);let h='';
  if(!ps.length){h='<div class="vazio"><div>🏠</div><b>Controle o que tem em casa</b><p>Marque <b>Acabou</b> e o item entra sozinho na lista. Marque <b>Acabando</b> e ele aparece nas sugestões.</p><button class="btn" id="dB">Adicionar os básicos ('+BASICOS.length+')</button></div>'}
  else{const n={acabou:ps.filter(p=>p.estoque==='acabou').length,acabando:ps.filter(p=>p.estoque==='acabando').length};
    h+='<div class="kpi" style="margin-top:6px"><div class="card"><b>'+ps.length+'</b><span>itens controlados</span></div><div class="card"><b style="color:#b45309">'+n.acabando+'</b><span>acabando</span></div><div class="card"><b style="color:var(--rd)">'+n.acabou+'</b><span>acabou</span></div></div>';
    const g={};for(const p of ps)(g[p.categoria||'out']=g[p.categoria||'out']||[]).push(p);
    for(const c of ordemCat())if(g[c])h+='<div class="sec">'+CAT[c].ic+' '+CAT[c].nome+'</div><div class="box dsp">'+g[c].sort((a,b)=>a.nome.localeCompare(b.nome)).map(p=>'<div class="it" data-k="'+esc(p.chave)+'"><div class="tx"><b>'+esc(p.nome)+'</b>'+(p.ultima_compra?'<small>comprado '+p.ultima_compra.split('-').reverse().slice(0,2).join('/')+(p.intervalo?' · dura ~'+p.intervalo+' dias':'')+'</small>':'')+'</div><div class="est3">'+['tem','acabando','acabou'].map(e=>'<button data-e="'+e+'" class="'+e+(p.estoque===e?' on':'')+'">'+{tem:'Tem',acabando:'Acabando',acabou:'Acabou'}[e]+'</button>').join('')+'</div></div>').join('')+'</div>';
    h+='<p class="mu" style="text-align:center">Toque no nome para tirar da despensa.</p>'}
  M.innerHTML=h;
  const b=$('#dB');if(b)b.onclick=()=>fazer(...BASICOS.map(n=>{const p=prod(n);return{t:'produto',d:{chave:chave(n),nome:p?.nome||n,categoria:p?.categoria||catDic(n)||'out',despensa:true,estoque:'tem'}}}));
  M.querySelectorAll('[data-k]').forEach(r=>{const p=S.produtos.find(x=>x.chave===r.dataset.k);
    r.querySelectorAll('[data-e]').forEach(bt=>bt.onclick=()=>{const e=bt.dataset.e;const ops=[{t:'produto',d:{chave:p.chave,estoque:e}}];
      const pad=S.listas.find(l=>l.padrao)||S.listas[0];
      if(e==='acabou'&&pad&&!jaNaLista(p.nome,pad.id)){ops.push({t:'item',d:{id:uid(),lista_id:pad.id,nome:p.nome,qtd:'',obs:'',categoria:p.categoria}});toast(p.nome+' foi para a lista '+pad.nome)}
      fazer(...ops)});
    r.querySelector('.tx').onclick=()=>{if(confirm('Tirar “'+p.nome+'” da despensa?'))fazer({t:'produto',d:{chave:p.chave,despensa:false}})}})}

// ---------- gastos e preços ----------
// ---------- compra do mês: quantidades padrão (base: compra Ultrabox de 09/12/2026) + cotação do iFood ----------
const PADRAO0=[['Arroz 5kg','1'],['Feijão preto 1kg','2'],['Macarrão 500g','1'],['Óleo de soja 900ml','3'],['Sal refinado 1kg','1'],['Extrato de tomate 400g','8'],['Leite condensado','4'],['Mistura para bolo de chocolate','3'],['Batata palha','2'],['Biscoito Bauducco','6'],
  ['Leite integral 1L','4'],['Queijo parmesão ralado','6'],['Refrigerante 1,5L','3'],['Coca-Cola 310ml','1'],['Tomate','1,5 kg'],['Cebola','1 kg'],['Batata','1,7 kg'],['Cenoura','1,3 kg'],['Banana','1,2 kg'],
  ['Limpador multiuso','6'],['Detergente 500ml','6'],['Limpador Veja','2'],['Desinfetante','1'],['Desengordurante','1'],['Sabão líquido','1'],['Sabão em pó','1'],['Sabão em barra','1'],['Esponja para lavar louça','2'],['Saco para lixo','2'],['Inseticida','3'],
  ['Papel toalha','3'],['Guardanapo','6'],['Papel alumínio','2'],['Papel filme PVC','1']].map(([nome,qtd])=>({nome,qtd,categoria:catDic(nome)||'out'}));
function compraMes(){let P=JSON.parse(JSON.stringify(S.padrao&&S.padrao.length?S.padrao:PADRAO0));const L=lista();const cot=S.cotacao;
  const s=sheet('<h2>📦 Compra do mês</h2><p class="mu">Quantidades padrão da casa. Ajuste e ponha tudo na lista de uma vez.</p>'+(cot?'<div id="mCot"></div>':'')+'<div class="box" id="mIt"></div>'+
    '<div class="row"><input id="mNovo" placeholder="＋ item (ex.: 2 Café 500g)"><button class="btn sec2" id="mAdd" style="flex:0 0 64px">＋</button></div>'+
    '<button class="btn" id="mLista"></button>'+(ADM()?'<button class="btn sec2" id="mSalva">💾 Salvar como padrão</button>':''));
  const des=()=>{const ord=ordemCat();P.sort((a,b)=>ord.indexOf(a.categoria)-ord.indexOf(b.categoria)||a.nome.localeCompare(b.nome));
    s.querySelector('#mIt').innerHTML=P.map((x,i)=>'<div class="cp"><div class="tx"><b>'+(CAT[x.categoria]||CAT.out).ic+' '+esc(x.nome)+'</b></div><input data-q="'+i+'" value="'+esc(x.qtd)+'" style="width:74px;text-align:center"><button class="ib" data-x="'+i+'">✕</button></div>').join('');
    s.querySelectorAll('[data-q]').forEach(e=>e.oninput=()=>{P[+e.dataset.q].qtd=e.value.trim()});
    s.querySelectorAll('[data-x]').forEach(e=>e.onclick=()=>{P.splice(+e.dataset.x,1);des()});
    const ja=P.filter(x=>jaNaLista(x.nome,L?.id)).length;s.querySelector('#mLista').textContent='🛒 Pôr na lista '+(L?L.nome:'')+' ('+(P.length-ja)+' itens'+(ja?', '+ja+' já estão':'')+')'};des();
  s.querySelector('#mAdd').onclick=()=>{const v=s.querySelector('#mNovo').value.trim();if(!v)return;const{nome,qtd}=parseLinha(v);P.push({nome,qtd,categoria:catDe(nome)});s.querySelector('#mNovo').value='';des()};
  s.querySelector('#mLista').onclick=()=>{addItens(P.map(x=>({nome:x.nome,qtd:x.qtd,categoria:refinar(x.categoria,x.nome)})));fechar()};
  const sv=s.querySelector('#mSalva');if(sv)sv.onclick=async()=>{sv.disabled=true;try{await api('padrao_salvar',{itens:P});S.padrao=P;salvar();toast('Padrão salvo')}catch(e){toast(e.message)}sv.disabled=false};
  if(cot){const lj=(cot.lojas||[]).slice().sort((a,b)=>(a.total+(a.taxa||0))-(b.total+(b.taxa||0)));
    s.querySelector('#mCot').innerHTML='<div class="sec">🔎 Cotação no iFood <span class="ct">'+new Date(cot.em||cot.data).toLocaleDateString('pt-BR')+'</span></div><div class="box">'+lj.map((l,i)=>'<div class="cp"><div class="tx"><b>'+(i===0?'🏆 ':'')+esc(l.nome)+'</b><small>'+brl(l.total)+' + entrega '+brl(l.taxa||0)+(l.prazo?' · '+esc(l.prazo):'')+(l.faltam?' · faltam '+l.faltam:'')+'</small></div><a class="lnk" target="_blank" href="'+esc(l.url||'https://www.ifood.com.br/mercados')+'">abrir ›</a></div>').join('')+'</div>'}}

let COMPRAS=null;
// ---------- exportar compra: texto, planilha (CSV) e PDF com a nota ----------
const dataBR=d=>String(d||'').split('-').reverse().join('/');
const nomeArq=(c,tipo,ext)=>(tipo+' '+(c.mercado||'mercado')+' '+c.data).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w .-]/g,'').replace(/\s+/g,' ').trim()+'.'+ext;
const itTot=x=>Number(x.preco_total??x.total??0)||0,itUn=x=>x.preco_unit??x.preco??null;
function relTexto(c){return '🧾 *Compra '+(c.mercado||'')+'* · '+dataBR(c.data)+'\n'+(c.itens||[]).map(x=>'▫️ '+x.nome+(x.qtd?' — '+x.qtd:'')+(itTot(x)?' · '+brl(itTot(x)):'')).join('\n')+'\n\n*Total: '+brl(c.total)+'*'+(c.por?'\nPor '+c.por:'')}
function relCSV(c){const n=v=>v==null||v===''?'':String(Number(v).toFixed(2)).replace('.',',');const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
  return ['Data;Mercado;Item;Qtd;Preço unit.;Total',...(c.itens||[]).map(x=>[dataBR(c.data),q(c.mercado),q(x.nome),q(x.qtd??''),n(itUn(x)),n(itTot(x))].join(';')),';;;;Total da compra;'+n(c.total)].join('\r\n')}
async function compartilharArquivos(files,titulo){if(navigator.canShare&&navigator.canShare({files})){try{await navigator.share({files,title:titulo});return}catch(e){if(e.name==='AbortError')return}}
  for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove()}toast('Arquivo salvo em Downloads')}
function carregarJS(src){return new Promise((ok,er)=>{if(document.querySelector('script[src="'+src+'"]'))return ok();const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>er(new Error('sem internet'));document.head.appendChild(e)})}
async function relPDF(c,fotos){await carregarJS('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');await carregarJS('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  const doc=new jspdf.jsPDF({unit:'mm',format:'a4'});const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
  doc.setFillColor(22,163,74);doc.rect(0,0,W,24,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Compra · '+(c.mercado||'Mercado'),14,11);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(dataBR(c.data)+(c.lista?' · lista '+c.lista:'')+(c.por?' · por '+c.por:''),14,18);doc.setTextColor(30);
  const b=v=>v==null||v===''?'':brl(Number(v));
  doc.autoTable({startY:30,head:[['Item','Qtd','Preço unit.','Total']],body:(c.itens||[]).map(x=>[x.nome,String(x.qtd??''),b(itUn(x)),b(itTot(x)||null)]),foot:[['Total da compra','','',brl(c.total)]],
    theme:'striped',headStyles:{fillColor:[22,163,74]},footStyles:{fillColor:[240,240,240],textColor:20,fontStyle:'bold'},styles:{fontSize:10,cellPadding:2.2},columnStyles:{1:{halign:'center',cellWidth:22},2:{halign:'right',cellWidth:30},3:{halign:'right',cellWidth:30}}});
  for(const[i,u]of(fotos||[]).entries()){const bl=await (await fetch(u)).blob();const du=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(bl)});
    const im=await new Promise(r=>{const x=new Image();x.onload=()=>r(x);x.src=du});doc.addPage();doc.setFontSize(12);doc.setFont('helvetica','bold');doc.text('Nota fiscal'+(fotos.length>1?' ('+(i+1)+'/'+fotos.length+')':''),14,14);
    const k=Math.min((W-28)/im.width,(H-28)/im.height);doc.addImage(du,'JPEG',(W-im.width*k)/2,20,im.width*k,im.height*k)}
  const pg=doc.getNumberOfPages();for(let i=1;i<=pg;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(140);doc.text('App Mercado · página '+i+' de '+pg,W-14,H-6,{align:'right'})}
  await compartilharArquivos([new File([doc.output('blob')],nomeArq(c,'Compra','pdf'),{type:'application/pdf'})],'Compra '+(c.mercado||''))}
async function rHist(){const M=$('#main');if(!COMPRAS)M.innerHTML='<div class="vazio"><span class="spin"></span></div>';
  try{COMPRAS=(await api('compras')).compras||[]}catch(e){if(!COMPRAS){M.innerHTML='<div class="vazio">'+esc(e.message)+'</div>';return}}
  if(VIEW!=='hist')return;const mes=new Date(Date.now()-108e5).toISOString().slice(0,7);const ant=new Date(new Date(mes+'-15').getTime()-30*864e5).toISOString().slice(0,7);
  const soma=m=>COMPRAS.filter(c=>c.data.startsWith(m)).reduce((s,c)=>s+Number(c.total||0),0);
  let h='<div class="kpi" style="margin-top:6px"><div class="card"><b>'+brl(soma(mes))+'</b><span>neste mês</span></div><div class="card"><b>'+brl(soma(ant))+'</b><span>mês passado</span></div></div>';
  // comparar a lista atual entre mercados
  const L=lista();const ab=S.itens.filter(i=>i.lista_id===L?.id&&i.aprovado&&!i.comprado);
  if(ab.length){const cmp=S.mercados.map(m=>{let t=0,n=0;for(const i of ab){const p=S.precos.find(x=>x.chave===chave(i.nome)&&x.mercado===m.nome);if(p){t+=p.preco*qtdNum(i.qtd);n++}}return{m:m.nome,t,n}}).filter(x=>x.n).sort((a,b)=>b.n-a.n||a.t-b.t);
    if(cmp.length)h+='<div class="sec">💡 Onde a lista “'+esc(L.nome)+'” sai mais barata</div><div class="box">'+cmp.map(x=>'<div class="cp"><div class="tx"><b>'+esc(x.m)+'</b><small>'+x.n+' de '+ab.length+' itens com preço conhecido</small></div><b>'+brl(x.t)+'</b></div>').join('')+'</div>'}
  h+='<div class="sec">🔎 Preço de um produto</div><div class="addrow"><input id="hB" placeholder="ex.: café, leite, picanha" list="hpl"><datalist id="hpl">'+S.produtos.slice(0,400).map(p=>'<option value="'+esc(p.nome)+'">').join('')+'</datalist><button class="ib go" id="hBk">🔎</button></div>';
  h+='<div class="sec">🧾 Compras <span class="ct"><button class="lnk" id="hNota">📷 lançar nota avulsa</button></span></div>';
  h+=COMPRAS.length?'<div class="box">'+COMPRAS.slice(0,80).map(c=>'<div class="cp" data-c="'+c.id+'"><div class="tx"><b>'+esc(c.mercado||'—')+'</b> '+(c.fonte==='nota'?'🧾':'')+'<small>'+c.data.split('-').reverse().join('/')+' · '+esc(c.lista||'')+' · '+esc(c.por||'')+' · '+(c.itens||[]).length+' itens</small></div><div style="text-align:right"><b>'+brl(c.total)+'</b><br>'+(c.lancado_financas?'<span class="tag">💰 nas finanças</span>':'<span class="tag am">a lançar</span>')+'</div></div>').join('')+'</div>':'<p class="mu" style="text-align:center">Nenhuma compra registrada ainda. Ao terminar no mercado, toque em <b>Finalizar compra</b>.</p>';
  M.innerHTML=h;
  const busca=()=>{const v=$('#hB').value.trim();if(v)historicoPreco(v)};$('#hBk').onclick=busca;$('#hB').onkeydown=e=>{if(e.key==='Enter')busca()};
  $('#hNota').onclick=()=>{VIEW='lista';render();const L=lista();if(!S.itens.some(i=>i.lista_id===L.id&&i.comprado)){toast('Lançando compra avulsa')}finalizar()};
  M.querySelectorAll('[data-c]').forEach(r=>r.onclick=()=>{const c=COMPRAS.find(x=>x.id===r.dataset.c);
    const s=sheet('<h2>'+esc(c.mercado||'Compra')+' · '+brl(c.total)+'</h2><p class="mu">'+c.data.split('-').reverse().join('/')+' · '+esc(c.por||'')+' · '+(c.lancado_financas?'💰 lançada nas finanças':'aguardando lançar nas finanças')+'</p>'+
      '<div class="sec">📤 Exportar</div><div class="row"><button class="btn sec2" id="cPdf">📄 PDF</button><button class="btn sec2" id="cCsv">📊 Planilha</button><button class="btn sec2" id="cTxt">💬 Texto</button></div>'+
      '<div class="sec">🧾 Nota fiscal</div><div id="cFotos"><p class="mu"><span class="spin"></span> Procurando fotos da nota…</p></div>'+
      '<div class="sec">🛒 Itens ('+(c.itens||[]).length+')</div><div class="box">'+(c.itens||[]).map(x=>'<div class="cp"><div class="tx"><b>'+esc(x.nome)+'</b><small>'+esc(x.qtd||'')+(x.preco_unit||x.preco?' × '+brl(x.preco_unit||x.preco):'')+'</small></div><b>'+brl(x.preco_total||x.total)+'</b></div>').join('')+'</div>'+(ADM()?'<button class="btn dg" id="cX">Apagar compra</button>':''));
    let FOTOS=[];const desFotos=()=>{const e=s.querySelector('#cFotos');if(!e)return;e.innerHTML=(FOTOS.length?'<div class="fotos">'+FOTOS.map((u,i)=>'<img src="'+esc(u)+'" data-i="'+i+'" alt="Nota '+(i+1)+'">').join('')+'</div><button class="btn sec2" id="cNsh">📤 Enviar foto da nota</button>':'<p class="mu">Sem foto da nota nesta compra.</p>')+(KID()?'':'<button class="btn sec2" id="cNadd">📷 Anexar foto da nota</button>');
      e.querySelectorAll('img').forEach(im=>im.onclick=()=>open(im.src,'_blank'));
      const sh=e.querySelector('#cNsh');if(sh)sh.onclick=async()=>{sh.disabled=true;try{const fs=await Promise.all(FOTOS.map(async(u,i)=>new File([await (await fetch(u)).blob()],nomeArq(c,'nota'+(FOTOS.length>1?'-'+(i+1):''),'jpg'),{type:'image/jpeg'})));await compartilharArquivos(fs,'Nota fiscal · '+(c.mercado||'')+' · '+dataBR(c.data))}catch(err){toast('Não consegui enviar: '+err.message)}sh.disabled=false};
      const ad=e.querySelector('#cNadd');if(ad)ad.onclick=async()=>{const files=await pegarFoto();if(!files)return;ad.disabled=true;ad.innerHTML='<span class="spin"></span> Enviando…';try{const r=await api('compra_foto_add',{id:c.id,imgs:await lerImgs(files)});FOTOS=r.fotos||[];toast('Foto da nota anexada')}catch(err){toast(err.message)}desFotos()}};
    api('compra_fotos',{id:c.id}).then(r=>{FOTOS=r.fotos||[];desFotos()}).catch(()=>{FOTOS=[];desFotos()});
    s.querySelector('#cTxt').onclick=()=>{const t=relTexto(c);if(navigator.share)navigator.share({text:t}).catch(()=>{});else open('https://wa.me/?text='+encodeURIComponent(t))};
    s.querySelector('#cCsv').onclick=()=>compartilharArquivos([new File(['\ufeff'+relCSV(c)],nomeArq(c,'compra','csv'),{type:'text/csv'})],'Compra '+(c.mercado||''));
    s.querySelector('#cPdf').onclick=async e=>{const b=e.currentTarget;b.disabled=true;b.innerHTML='<span class="spin"></span>';try{await relPDF(c,FOTOS)}catch(err){toast('Não consegui gerar o PDF: '+err.message)}b.disabled=false;b.textContent='📄 PDF'};
    const x=s.querySelector('#cX');if(x)x.onclick=async()=>{if(!confirm('Apagar esta compra do histórico?'))return;await api('compra_del',{id:c.id});COMPRAS=COMPRAS.filter(y=>y.id!==c.id);fechar();rHist()}})}


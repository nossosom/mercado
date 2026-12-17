// Mercado – lista de compras da família (offline primeiro, sincroniza a cada poucos segundos) · primeira parte: base, sincronização, telas e modo mercado (as outras partes app-*.js vêm depois, na ordem do index.html)
const API='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/mercado';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const brl=v=>v==null||isNaN(v)?'':'R$ '+Number(v).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const num=s=>{const n=parseFloat(String(s||'').replace(/[^\d,.-]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));return isNaN(n)?null:n};
const qtdNum=q=>{const m=String(q||'').replace(',','.').match(/(\d+(?:\.\d+)?)/);return m?Number(m[1]):1};
const uid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c=='x'?r:r&3|8).toString(16)});
const ls={get:(k,d)=>{try{const v=localStorage.getItem('mc_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('mc_'+k,JSON.stringify(v))}catch(e){}}};

let COD=ls.get('cod',''),S=ls.get('S',null)||{itens:[],listas:[],produtos:[],mercados:[],pessoas:[],precos:[],ver:0};
let OPS=ls.get('ops',[]),LISTA=ls.get('lista',''),MODO=ls.get('modo',null),VIEW='lista',FLUSH=false,WL=null;
const EMB=new URLSearchParams(location.search).has('embed');if(EMB)document.documentElement.classList.add('embed');
const EU=()=>S.eu||{};const ADM=()=>EU().papel==='admin';const KID=()=>EU().papel==='crianca';

async function api(acao,d={}){const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao,codigo:COD,...d})});const j=await r.json().catch(()=>({erro:'Sem resposta do servidor'}));if(j.sair){sair();throw new Error(j.erro)}if(j.erro)throw new Error(j.erro);return j}
function salvar(){ls.set('S',S);ls.set('ops',OPS)}
function status(){const e=$('#st');if(!navigator.onLine){e.textContent='Sem internet · salvo no celular'+(OPS.length?' ('+OPS.length+')':'');e.classList.remove('hide')}else if(OPS.length>0&&FLUSH){e.textContent='Enviando…';e.classList.remove('hide')}else e.classList.add('hide')}

// ---------- operações (aplica na hora no celular e envia quando der) ----------
function aplicarLocal(op){
  if(op.t==='item'){const d=op.d;let it=S.itens.find(x=>x.id===d.id);
    if(!it){if(!d.nome)return;it={id:d.id,qtd:'',obs:'',categoria:'out',comprado:false,aprovado:!KID(),criado_por:EU().nome,criado_em:new Date().toISOString()};S.itens.push(it)}
    Object.assign(it,d);if(d.comprado===true&&!it.comprado_por)it.comprado_por=EU().nome;if(d.apagado)S.itens=S.itens.filter(x=>x.id!==d.id)}
  else if(op.t==='item_del')S.itens=S.itens.filter(x=>x.id!==op.id);
  else if(op.t==='lista'){const l=S.listas.find(x=>x.id===op.d.id);l?Object.assign(l,op.d):S.listas.push({ordem:99,...op.d})}
  else if(op.t==='lista_del'){S.listas=S.listas.filter(x=>x.id!==op.id);S.itens=S.itens.filter(x=>x.lista_id!==op.id)}
  else if(op.t==='produto'){const p=S.produtos.find(x=>x.chave===op.d.chave);p?Object.assign(p,op.d):S.produtos.push({vezes:0,estoque:'tem',...op.d})}
  else if(op.t==='mercado'){const m=S.mercados.find(x=>x.id===op.d.id);m?Object.assign(m,op.d):S.mercados.push(op.d)}
}
function fazer(...ops){for(const o of ops){aplicarLocal(o);OPS.push(o)}salvar();render();flush()}
async function flush(){if(FLUSH||!OPS.length||!navigator.onLine||!COD)return;FLUSH=true;status();const lote=OPS.slice(0,60);
  try{const r=await api('ops',{ops:lote});OPS=OPS.slice(lote.length);salvar();FLUSH=false;if(OPS.length)return flush();await sync()}catch(e){FLUSH=false;status()}}
async function sync(){if(!COD||!navigator.onLine)return;try{const e=await api('estado');S=e;for(const o of OPS)aplicarLocal(o);salvar();render();migrarCats()}catch(e){}status()}
// v2 dos corredores: leva itens e produtos antigos para os corredores novos (1x por aparelho, só quem pode editar)
function migrarCats(){if(ls.get('catv',1)>=2||KID()||!S.eu)return;ls.set('catv',2);const ops=[];
  for(const p of S.produtos){const c=refinar(p.categoria,p.nome);if(c!==(p.categoria||'out'))ops.push({t:'produto',d:{chave:p.chave,categoria:c}})}
  for(const i of S.itens){if(i.comprado)continue;const c=refinar(i.categoria,i.nome);if(c!==(i.categoria||'out'))ops.push({t:'item',d:{id:i.id,categoria:c}})}
  if(ops.length){fazer(...ops);toast('Organizei '+ops.length+' itens nos corredores novos')}}
setInterval(async()=>{if(document.hidden||!navigator.onLine||!COD)return;if(OPS.length)return flush();try{const r=await api('ver');if(r.ver!==S.ver)sync()}catch(e){}},4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){flush();sync();if(MODO)travarTela()}});
addEventListener('online',()=>{flush();status()});addEventListener('offline',status);

// ---------- ajudantes ----------
const lista=()=>S.listas.find(l=>l.id===LISTA)||S.listas.find(l=>l.padrao)||S.listas[0];
const prod=n=>S.produtos.find(p=>p.chave===chave(n));
const catDe=n=>refinar(prod(n)?.categoria||catDic(n)||'out',n);
function ordemCat(){const m=S.mercados.find(x=>x.nome===MODO?.mercado)||S.mercados[0];const o=(m&&m.ordem_cat&&m.ordem_cat.length?m.ordem_cat:CATS.map(c=>c[0]));return expandirOrdem(o)}
function ultPreco(n,merc){const k=chave(n);const ps=S.precos.filter(p=>p.chave===k);if(!ps.length)return null;const m=merc&&ps.find(p=>p.mercado===merc);return m||ps.sort((a,b)=>b.data>a.data?1:-1)[0]}
function parseLinha(t){t=t.trim().replace(/\s+/g,' ');let q='',n=t,m;
  const U='(kg|g|gr|l|lt|ml|un|und|pct|pcte|pacotes?|cx|caixas?|dz|d[uú]zias?|latas?|garrafas?|fardos?|bandejas?|potes?|ma[cç]os?|unidades?)';
  if(m=t.match(new RegExp('^(\\d+(?:[.,]\\d+)?)\\s*'+U+'?\\s+(?:de\\s+)?(.+)$','i'))){q=m[1]+(m[2]?' '+m[2]:'');n=m[3]}
  else if(m=t.match(new RegExp('^(.+?)\\s+(?:x\\s*)?(\\d+(?:[.,]\\d+)?)\\s*'+U+'?$','i'))){n=m[1];q=m[2]+(m[3]?' '+m[3]:'')}
  else if(m=t.match(/^(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|meia d[uú]zia|uma d[uú]zia)\s+(?:de\s+)?(.+)$/i)){q={um:'1',uma:'1',dois:'2',duas:'2','três':'3',tres:'3',quatro:'4',cinco:'5',seis:'6','meia dúzia':'6','meia duzia':'6','uma dúzia':'12','uma duzia':'12'}[m[1].toLowerCase()]||m[1];n=m[2]}
  if(q&&qtdNum(q)>1&&!/\b(kg|g|l|ml)\b/i.test(q))n=n.split(' ').map(w=>w.length>4&&/[aeo]s$/i.test(w)&&!/[ãõ]es$/i.test(w)?w.slice(0,-1):w).join(' ');n=n.charAt(0).toUpperCase()+n.slice(1);const p=prod(n);if(p)n=p.nome;return{nome:n,qtd:q}}
function jaNaLista(n,lid){const k=chave(n);return S.itens.find(i=>i.lista_id===(lid||lista()?.id)&&chave(i.nome)===k&&!i.comprado)}
function addItens(arr,lid){const L=lid||lista()?.id;if(!L)return;const ops=[];let rep=0;
  for(const x of arr){if(!x.nome)continue;const ja=jaNaLista(x.nome,L);if(ja){rep++;if(x.qtd&&x.qtd!==ja.qtd)ops.push({t:'item',d:{id:ja.id,qtd:x.qtd}});continue}
    ops.push({t:'item',d:{id:uid(),lista_id:L,nome:x.nome,qtd:x.qtd||'',obs:x.obs||'',categoria:refinar(x.categoria||catDe(x.nome),x.nome),...(KID()?{aprovado:false}:{})}})}
  if(ops.length)fazer(...ops);if(navigator.vibrate)navigator.vibrate(8);
  toast((arr.length-rep)+' '+(arr.length-rep===1?'item adicionado':'itens adicionados')+(rep?' · '+rep+' já estava'+(rep>1?'m':'')+' na lista':'')+(KID()?' · aguardando aprovação':''))}
let TT;function toast(msg,acao,fn){clearTimeout(TT);let t=$('.toast');if(t)t.remove();t=document.createElement('div');t.className='toast';t.innerHTML='<span>'+esc(msg)+'</span>'+(acao?'<button>'+esc(acao)+'</button>':'');document.body.appendChild(t);if(acao)t.querySelector('button').onclick=()=>{t.remove();fn()};TT=setTimeout(()=>t.remove(),acao?5000:2600)}
function sheet(html,onOpen){fechar();const bg=document.createElement('div');bg.className='bg';bg.innerHTML='<div class="sheet"><div class="gr"></div>'+html+'</div>';bg.onclick=e=>{if(e.target===bg)fechar()};document.body.appendChild(bg);history.pushState({s:1},'');if(onOpen)onOpen(bg.firstChild);return bg.firstChild}
function fechar(){const b=$('.bg');if(b){b.remove();return true}return false}
addEventListener('popstate',()=>{if(!fechar()&&VIEW!=='lista'){ir('lista')}});

// ---------- telas ----------
function render(){if(!COD){$('#login').classList.remove('hide');$('#app').classList.add('hide');return}
  $('#login').classList.add('hide');$('#app').classList.remove('hide');
  const L=lista();if(L&&LISTA!==L.id){LISTA=L.id;ls.set('lista',LISTA)}
  $('#titulo').innerHTML=VIEW==='lista'?esc(L?.icone||'🛒')+' '+esc(L?.nome||'Lista'):{despensa:'🏠 Despensa',hist:'📊 Gastos e preços',mais:'⚙️ Mais'}[VIEW];
  $('#listas').classList.toggle('hide',VIEW!=='lista');$('#addbar').classList.toggle('hide',VIEW!=='lista'&&VIEW!=='despensa');
  $('#bMerc').classList.toggle('hide',VIEW!=='lista'||KID());$('#bShare').classList.toggle('hide',VIEW!=='lista');
  $('#add').placeholder=VIEW==='despensa'?'Adicionar à despensa…':'Adicionar item… (ex.: 2 leites, pão)';
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===VIEW));
  $('#nav').querySelector('[data-v=despensa]').classList.toggle('hide',KID());
  renderListas();renderMbar();
  ({lista:rLista,despensa:rDespensa,hist:rHist,mais:rMais})[VIEW]();status()}
function renderListas(){const ab=l=>S.itens.filter(i=>i.lista_id===l.id&&!i.comprado&&(i.aprovado||i.criado_por===EU().nome||ADM())).length;
  $('#listas').innerHTML=S.listas.map(l=>'<button class="chip'+(l.id===LISTA?' on':'')+'" data-l="'+l.id+'">'+esc(l.icone)+' '+esc(l.nome)+(ab(l)?'<span class="n">'+ab(l)+'</span>':'')+'</button>').join('')+(KID()?'':'<button class="chip" data-l="+">＋ Lista</button><button class="chip" data-l="mes">📦 Compra do mês</button>');
  $('#listas').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{if(b.dataset.l==='+')return editLista();if(b.dataset.l==='mes')return compraMes();LISTA=b.dataset.l;ls.set('lista',LISTA);render();scrollTo(0,0)})}
function totais(){const L=lista();const its=S.itens.filter(i=>i.lista_id===L?.id&&i.aprovado);let car=0,falta=0,semP=0;
  for(const i of its){const q=qtdNum(i.qtd);if(i.comprado){if(i.preco!=null)car+=i.preco*q;else{const u=ultPreco(i.nome,MODO?.mercado);if(u)car+=u.preco*q}}else{const u=ultPreco(i.nome,MODO?.mercado);if(u)falta+=u.preco*q;else semP++}}
  return{car,falta,semP,nC:its.filter(i=>i.comprado).length}}
function renderMbar(){const e=$('#mbar');if(!MODO||VIEW!=='lista'){e.innerHTML='';return}const t=totais();
  e.innerHTML='<div class="mbar"><div class="sp">No <b style="font-size:14px">'+esc(MODO.mercado)+'</b><br>Carrinho <b>'+brl(t.car)+'</b>'+(t.falta?' · falta ~'+brl(t.falta):'')+'</div><button id="bFin">Finalizar</button><button class="x" id="bSai">✕</button></div>';
  $('#bFin').onclick=finalizar;$('#bSai').onclick=()=>{MODO=null;ls.set('modo',null);if(WL){WL.release().catch(()=>{});WL=null}render()}}

function linha(i,ped){const u=!i.comprado&&ultPreco(i.nome,MODO?.mercado);const q=qtdNum(i.qtd);
  const sub=[i.obs,(i.criado_por&&i.criado_por!==EU().nome?i.criado_por:''),i.comprado&&i.comprado_por&&i.comprado_por!==EU().nome?'✓ '+i.comprado_por:''].filter(Boolean).join(' · ');
  const pr=i.preco!=null?'<span class="pr">'+brl(i.preco*q)+(q!==1?'<br><small style="font-weight:500">'+brl(i.preco)+'/un</small>':'')+'</span>':(u?'<span class="pr est">~'+brl(u.preco*q)+'</span>':'');
  if(ped)return'<div class="it" data-id="'+i.id+'"><div class="tx"><b>'+esc(i.nome)+'</b>'+(i.qtd?'<span class="q">'+esc(i.qtd)+'</span>':'')+'<small>🙋 '+esc(i.criado_por||'')+(i.obs?' · '+esc(i.obs):'')+'</small></div>'+(ADM()?'<button class="bt no" data-rec>Recusar</button><button class="bt ok" data-apr>Aprovar</button>':'<span class="tag am">aguardando</span>')+'</div>';
  return'<div class="it'+(i.comprado?' ok':'')+'" data-id="'+i.id+'"><button class="ck">'+(i.comprado?'✓':'')+'</button><div class="tx"><b>'+esc(i.nome)+'</b>'+(i.qtd?'<span class="q">'+esc(i.qtd)+'</span>':'')+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+pr+'</div>'}

function sugestoes(L){const naL=new Set(S.itens.filter(i=>i.lista_id===L.id&&!i.comprado).map(i=>chave(i.nome)));const hj=Date.now();const out=[];
  for(const p of S.produtos){if(naL.has(p.chave))continue;
    if(p.despensa&&p.estoque==='acabou')out.push({p,c:'al',t:'acabou',o:0});
    else if(p.despensa&&p.estoque==='acabando')out.push({p,c:'am',t:'acabando',o:1});
    else if(p.intervalo&&p.ultima_compra&&p.vezes>=2){const d=(hj-Date.parse(p.ultima_compra))/864e5;if(d>=p.intervalo*.85)out.push({p,c:'am',t:'costuma acabar',o:2})}}
  const fr=S.produtos.filter(p=>!naL.has(p.chave)&&p.vezes>0&&!out.find(o=>o.p===p)).slice(0,14).map(p=>({p,c:'',o:3}));
  return[...out.sort((a,b)=>a.o-b.o),...fr].slice(0,24)}

function rLista(){const L=lista();const M=$('#main');if(!L){M.innerHTML='<div class="vazio"><div>🛒</div>Carregando…</div>';return}
  const its=S.itens.filter(i=>i.lista_id===L.id);const ped=its.filter(i=>!i.aprovado);const ab=its.filter(i=>i.aprovado&&!i.comprado);const ok=its.filter(i=>i.aprovado&&i.comprado);
  let h='';const sg=KID()?[]:sugestoes(L);
  if(sg.length)h+='<div class="sec">⚡ Toque para adicionar</div><div class="sug">'+sg.map(s=>'<button class="'+s.c+'" data-sg="'+esc(s.p.chave)+'">'+(s.t?(s.c==='al'?'🔴 ':'🟡 '):'＋ ')+esc(s.p.nome)+'</button>').join('')+'</div>';
  if(ped.length)h+='<div class="sec">🙋 Pedidos <span class="ct">'+ped.length+'</span></div><div class="box ped">'+ped.map(i=>linha(i,1)).join('')+'</div>';
  if(!ab.length&&!ok.length&&!ped.length)h+='<div class="vazio"><div>🧺</div><b>Lista vazia</b><p>Digite, fale 🎤 ou cole uma mensagem/receita ✨<br>Ex.: “2 leites, pão francês e detergente”</p></div>';
  const ord=ordemCat();const g={};for(const i of ab)(g[i.categoria||'out']=g[i.categoria||'out']||[]).push(i);
  for(const c of ord)if(g[c]){const C=CAT[c]||CAT.out;h+='<div class="sec">'+C.ic+' '+C.nome+' <span class="ct">'+g[c].length+'</span></div><div class="box'+(MODO?' big':'')+'">'+g[c].sort((a,b)=>a.nome.localeCompare(b.nome)).map(i=>linha(i)).join('')+'</div>'}
  if(ok.length){const t=totais();h+='<div class="sec">🛒 No carrinho <span class="ct">'+ok.length+(t.car?' · '+brl(t.car):'')+'</span></div><div class="box">'+ok.sort((a,b)=>(b.comprado_em||'')>(a.comprado_em||'')?1:-1).map(i=>linha(i)).join('')+'</div>';
    if(!KID())h+='<button class="btn" id="bFin2">✅ Finalizar compra ('+ok.length+')</button>'}
  else if(ab.length&&!MODO&&!KID()){const t=totais();if(t.falta)h+='<p class="mu" style="text-align:center;margin-top:14px">Estimativa: ~'+brl(t.falta)+(t.semP?' + '+t.semP+' sem preço':'')+'</p>'}
  M.innerHTML=h;
  M.querySelectorAll('[data-sg]').forEach(b=>b.onclick=()=>{const p=S.produtos.find(x=>x.chave===b.dataset.sg);addItens([{nome:p.nome,categoria:p.categoria}])});
  M.querySelectorAll('.it').forEach(r=>{const i=S.itens.find(x=>x.id===r.dataset.id);if(!i)return;
    const ck=r.querySelector('.ck');if(ck)ck.onclick=e=>{e.stopPropagation();marcar(i)};
    const a=r.querySelector('[data-apr]');if(a)a.onclick=e=>{e.stopPropagation();fazer({t:'item',d:{id:i.id,aprovado:true}})};
    const rc=r.querySelector('[data-rec]');if(rc)rc.onclick=e=>{e.stopPropagation();fazer({t:'item_del',id:i.id})};
    r.onclick=()=>editItem(i)});
  const f2=$('#bFin2');if(f2)f2.onclick=finalizar}

function marcar(i){const v=!i.comprado;if(navigator.vibrate)navigator.vibrate(v?15:5);fazer({t:'item',d:{id:i.id,comprado:v}});
  if(v&&MODO&&!KID())precoRapido(i)}
function precoRapido(i){const u=ultPreco(i.nome,MODO?.mercado);const q=qtdNum(i.qtd);
  const s=sheet('<h2>'+esc(i.nome)+(i.qtd?' · '+esc(i.qtd):'')+'</h2><div class="f"><label>Preço '+(q!==1||/kg|g\b/i.test(i.qtd)?'por unidade/kg':'')+' (opcional)</label><input id="pp" inputmode="decimal" placeholder="'+(u?brl(u.preco).replace('R$ ',''):'0,00')+'"></div>'+
    (u?'<p class="mu">Última vez: '+brl(u.preco)+' no '+esc(u.mercado)+' ('+u.data.split('-').reverse().slice(0,2).join('/')+')</p>':'')+
    '<button class="btn sec2" id="pFoto">📷 Foto do produto/etiqueta</button><div class="row"><button class="btn sec2" id="pPular">Pular</button>'+(u?'<button class="btn sec2" id="pMesmo">Mesmo preço</button>':'')+'<button class="btn" id="pOk">OK</button></div>');
  const inp=s.querySelector('#pp');setTimeout(()=>inp.focus(),250);
  const ok=v=>{if(v!=null)fazer({t:'item',d:{id:i.id,preco:v}});fechar()};
  s.querySelector('#pPular').onclick=()=>fechar();
  s.querySelector('#pFoto').onclick=e=>fotoNoCampo(e.currentTarget,i.nome,null,inp,(r,o)=>{if(o)fazer({t:'item',d:{id:i.id,obs:o}})});if(u)s.querySelector('#pMesmo').onclick=()=>ok(u.preco);
  s.querySelector('#pOk').onclick=()=>ok(num(inp.value));inp.onkeydown=e=>{if(e.key==='Enter')ok(num(inp.value))}}

function editItem(i){if(KID()&&(i.aprovado||i.criado_por!==EU().nome)){marcar(i);return}
  const p=prod(i.nome);let cat=i.categoria||'out';
  const s=sheet('<h2>Editar item</h2><div class="f"><label>Item</label><input id="eN" value="'+esc(i.nome)+'"></div>'+
   '<div class="f"><label>Quantidade</label><div class="step"><button data-d="-1">−</button><input id="eQ" value="'+esc(i.qtd)+'" placeholder="ex.: 2, 1 kg"><button data-d="1">＋</button></div></div>'+
   '<div class="f"><label>Detalhe / marca</label><input id="eO" value="'+esc(i.obs)+'" placeholder="ex.: Piracanjuba, sem lactose"></div>'+
   (KID()?'':'<div class="f"><label>Preço por unidade/kg</label><input id="eP" inputmode="decimal" value="'+(i.preco!=null?String(i.preco).replace('.',','):'')+'" placeholder="opcional"></div>')+
   '<div class="f"><label>Corredor</label><div class="cats">'+CATS.map(c=>'<button data-c="'+c[0]+'" class="'+(c[0]===cat?'on':'')+'">'+c[1]+' '+c[2]+'</button>').join('')+'</div></div>'+
   (KID()?'':'<div class="tg"><span>🏠 Item da despensa (controlar estoque)</span><button class="sw'+(p?.despensa?' on':'')+'" id="eD"></button></div>')+
   (KID()?'':'<div class="f"><label>Mover para lista</label><select id="eL">'+S.listas.map(l=>'<option value="'+l.id+'"'+(l.id===i.lista_id?' selected':'')+'>'+esc(l.icone+' '+l.nome)+'</option>').join('')+'</select></div>')+
   '<button class="btn sec2" id="eF">📷 Ler marca e preço pela foto</button><button class="btn" id="eS">Salvar</button>'+(KID()?'':'<button class="btn sec2" id="eH">📈 Histórico de preços</button>')+'<button class="btn dg" id="eX">Excluir item</button>');
  s.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{cat=b.dataset.c;s.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x===b))});
  s.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const e=s.querySelector('#eQ');const m=e.value.match(/^(\d+(?:[.,]\d+)?)(.*)$/);const n=Math.max(0,(m?num(m[1]):e.value?1:0)+Number(b.dataset.d));e.value=n?String(n).replace('.',',')+(m?m[2]:''):''});
  const dsp=s.querySelector('#eD');if(dsp)dsp.onclick=()=>dsp.classList.toggle('on');
  s.querySelector('#eS').onclick=()=>{const d={id:i.id,nome:s.querySelector('#eN').value.trim()||i.nome,qtd:s.querySelector('#eQ').value.trim(),obs:s.querySelector('#eO').value.trim(),categoria:cat};
    if(!KID()){d.preco=num(s.querySelector('#eP').value);d.lista_id=s.querySelector('#eL').value}
    const ops=[{t:'item',d,catManual:cat!==i.categoria}];
    if(dsp){const on=dsp.classList.contains('on');if(on!==!!p?.despensa)ops.push({t:'produto',d:{chave:chave(d.nome),nome:d.nome,categoria:cat,despensa:on}})}
    fazer(...ops);fechar()};
  const hb=s.querySelector('#eH');if(hb)hb.onclick=()=>historicoPreco(i.nome);
  s.querySelector('#eF').onclick=e=>fotoNoCampo(e.currentTarget,i.nome,s.querySelector('#eO'),s.querySelector('#eP'));
  s.querySelector('#eX').onclick=()=>{fechar();fazer({t:'item_del',id:i.id});toast('“'+i.nome+'” excluído','Desfazer',()=>fazer({t:'item',d:{...i,apagado:false}}))}}

async function historicoPreco(nome){const s=sheet('<h2>📈 '+esc(nome)+'</h2><div id="hp"><span class="spin"></span> carregando…</div>');
  try{const r=await api('precos',{nome});const ps=r.precos||[];if(!ps.length){s.querySelector('#hp').innerHTML='<p class="mu">Ainda sem preços. Marque o preço no carrinho ou leia a nota fiscal ao finalizar.</p>';return}
    const pm={};for(const p of ps)(pm[p.mercado]=pm[p.mercado]||[]).push(p);const min=Math.min(...ps.map(p=>+p.preco));
    s.querySelector('#hp').innerHTML=Object.entries(pm).map(([m,a])=>'<div class="card"><b>'+esc(m)+'</b> · último <b>'+brl(a[0].preco)+'</b>'+(+a[0].preco===min?' <span class="tag">mais barato</span>':'')+'<div class="mu">'+a.slice(0,8).map(p=>p.data.split('-').reverse().slice(0,2).join('/')+' '+brl(p.preco)).join(' · ')+'</div></div>').join('')}
  catch(e){s.querySelector('#hp').textContent=e.message}}

function editLista(l){const nova=!l;l=l||{id:uid(),nome:'',icone:'🛒'};const ics=['🛒','📦','🥕','💊','🎉','🍖','🏖️','🧹','🍼','🐾','🎂','🏠'];
  const s=sheet('<h2>'+(nova?'Nova lista':'Editar lista')+'</h2><div class="f"><label>Nome</label><input id="lN" value="'+esc(l.nome)+'" placeholder="ex.: Churrasco sábado"></div><div class="f"><label>Ícone</label><div class="cats">'+ics.map(c=>'<button data-i="'+c+'" class="'+(c===l.icone?'on':'')+'" style="font-size:20px">'+c+'</button>').join('')+'</div></div><button class="btn" id="lS">Salvar</button>'+(!nova&&ADM()?'<button class="btn dg" id="lX">Excluir lista</button>':''));
  let ic=l.icone;s.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ic=b.dataset.i;s.querySelectorAll('[data-i]').forEach(x=>x.classList.toggle('on',x===b))});
  s.querySelector('#lS').onclick=()=>{const nm=s.querySelector('#lN').value.trim();if(!nm)return;fazer({t:'lista',d:{id:l.id,nome:nm,icone:ic,ordem:l.ordem??S.listas.length+1}});LISTA=l.id;ls.set('lista',LISTA);fechar();render()};
  const x=s.querySelector('#lX');if(x)x.onclick=()=>{if(confirm('Excluir a lista “'+l.nome+'” e os itens dela?')){fazer({t:'lista_del',id:l.id});LISTA='';fechar();render()}}}

// ---------- modo mercado e finalizar ----------
async function travarTela(){try{if('wakeLock'in navigator)WL=await navigator.wakeLock.request('screen')}catch(e){}}
function modoMercado(){const s=sheet('<h2>🛒 Em qual mercado você está?</h2><p class="mu">Ordeno a lista pelos corredores dele, a tela não apaga e você pode anotar os preços.</p>'+S.mercados.map(m=>'<button class="btn sec2" data-m="'+esc(m.nome)+'">'+esc(m.nome)+'</button>').join('')+'<div class="f"><label>Outro</label><input id="mO" placeholder="Nome do mercado"></div><button class="btn" id="mOk">Começar</button>');
  const go=n=>{if(!n)return;MODO={mercado:n};ls.set('modo',MODO);travarTela();fechar();render();toast('Bom mercado! Toque no ○ ao pegar cada item')};
  s.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>go(b.dataset.m));s.querySelector('#mOk').onclick=()=>go(s.querySelector('#mO').value.trim())}

async function lerImgs(files){const out=[];for(const f of[...files].slice(0,4)){const img=await new Promise((ok,er)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=er;i.src=URL.createObjectURL(f)});
  const k=Math.min(1,1800/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  out.push({mime:'image/jpeg',b64:c.toDataURL('image/jpeg',.82).split(',')[1]})}return out}


// Mercado – lista de compras da família (offline primeiro, sincroniza a cada poucos segundos)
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

// ---------- mais ----------
function rMais(){const M=$('#main');const link=c=>location.origin+location.pathname+'?c='+c;
  let h='<div class="card">👤 <b>'+esc(EU().nome)+'</b> · '+({admin:'administra',crianca:'pede itens (você aprova)',membro:'adiciona e marca itens'}[EU().papel]||'')+'</div>';
  if(ADM()){h+='<div class="sec">👨‍👩‍👧‍👧 Pessoas e códigos</div><div class="box">'+S.pessoas.map(p=>'<div class="cp" data-p="'+p.id+'"><div class="tx"><b>'+esc(p.nome)+'</b><small>código '+esc(p.codigo)+' · '+({admin:'admin',crianca:'pede itens',membro:'membro'}[p.papel])+'</small></div><button class="lnk" data-lk="'+esc(p.codigo)+'" data-n="'+esc(p.nome)+'">enviar acesso</button></div>').join('')+'<div class="cp"><button class="lnk" id="pNovo">＋ Adicionar pessoa</button></div></div>';
    h+='<div class="sec">🏪 Mercados e ordem dos corredores</div><div class="box">'+S.mercados.map(m=>'<div class="cp" data-m="'+m.id+'"><div class="tx"><b>'+esc(m.nome)+'</b><small>'+(m.ordem_cat||[]).slice(0,5).map(c=>CAT[c]?.ic).join(' ')+' …</small></div><span class="mu">editar ›</span></div>').join('')+'<div class="cp"><button class="lnk" id="mNovo">＋ Adicionar mercado</button></div></div>'}
  h+='<div class="sec">📝 Listas</div><div class="box">'+S.listas.map(l=>'<div class="cp" data-li="'+l.id+'"><div class="tx"><b>'+esc(l.icone+' '+l.nome)+'</b>'+(l.padrao?'<small>lista principal (recebe o que acabou na despensa)</small>':'')+'</div>'+(KID()?'':'<span class="mu">editar ›</span>')+'</div>').join('')+'</div>';
  if(!EMB)h+='<div class="sec">📲 Instalar no celular</div><div class="card mu"><b>Android:</b> menu ⋮ do Chrome › <b>Instalar app</b>.<br><b>iPhone:</b> Safari › botão Compartilhar › <b>Adicionar à Tela de Início</b>.<br>Funciona sem internet dentro do mercado; sincroniza quando a conexão volta.</div>';
  h+='<button class="btn sec2" id="bSync">🔄 Sincronizar agora</button>'+(EMB?'':'<button class="btn dg" id="bSair">Sair deste celular</button>')+'<p class="mu" style="text-align:center">Mercado · v1</p>';
  M.innerHTML=h;
  M.querySelectorAll('[data-lk]').forEach(b=>b.onclick=e=>{e.stopPropagation();const t='🛒 Lista de compras da família\nToque para entrar ('+b.dataset.n+'): '+link(b.dataset.lk)+'\nDepois instale: menu › Adicionar à tela inicial.';if(navigator.share)navigator.share({text:t}).catch(()=>{});else open('https://wa.me/?text='+encodeURIComponent(t))});
  M.querySelectorAll('[data-p]').forEach(r=>r.onclick=()=>editPessoa(S.pessoas.find(p=>p.id===r.dataset.p)));
  M.querySelectorAll('[data-m]').forEach(r=>r.onclick=()=>editMercado(S.mercados.find(p=>p.id===r.dataset.m)));
  M.querySelectorAll('[data-li]').forEach(r=>r.onclick=()=>{if(!KID())editLista(S.listas.find(l=>l.id===r.dataset.li))});
  const pn=$('#pNovo');if(pn)pn.onclick=()=>editPessoa();const mn=$('#mNovo');if(mn)mn.onclick=()=>editMercado();
  $('#bSync').onclick=async()=>{await flush();await sync();toast('Tudo sincronizado ✓')};
  if($('#bSair'))$('#bSair').onclick=()=>{if(confirm('Sair deste celular?'))sair()}}
function editPessoa(p){const nova=!p;p=p||{nome:'',codigo:'',papel:'membro'};
  const s=sheet('<h2>'+(nova?'Nova pessoa':esc(p.nome))+'</h2><div class="f"><label>Nome</label><input id="pN" value="'+esc(p.nome)+'"></div><div class="f"><label>Código (4 a 8 números)</label><input id="pC" inputmode="numeric" value="'+esc(p.codigo)+'" placeholder="em branco = automático"></div><div class="f"><label>Permissão</label><select id="pP">'+[['admin','Admin (tudo)'],['membro','Membro (adiciona, marca, finaliza)'],['crianca','Pede itens (precisa aprovação)']].map(o=>'<option value="'+o[0]+'"'+(o[0]===p.papel?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div><button class="btn" id="pS">Salvar</button>'+(!nova?'<button class="btn dg" id="pX">Remover acesso</button>':''));
  s.querySelector('#pS').onclick=async e=>{e.target.disabled=true;try{S=await api('pessoa',{d:{...(p.id?{id:p.id}:{}),nome:s.querySelector('#pN').value.trim(),codigo:s.querySelector('#pC').value.trim()||undefined,papel:s.querySelector('#pP').value}});salvar();fechar();render()}catch(err){toast(err.message);e.target.disabled=false}};
  const x=s.querySelector('#pX');if(x)x.onclick=async()=>{if(!confirm('Remover o acesso de '+p.nome+'?'))return;try{S=await api('pessoa_del',{id:p.id});salvar();fechar();render()}catch(err){toast(err.message)}}}
function editMercado(m){const nova=!m;m=m||{id:uid(),nome:'',ordem:S.mercados.length+1,ordem_cat:CATS.map(c=>c[0])};let ord=expandirOrdem(m.ordem_cat&&m.ordem_cat.length?m.ordem_cat:CATS.map(c=>c[0]));
  const s=sheet('<h2>'+(nova?'Novo mercado':esc(m.nome))+'</h2><div class="f"><label>Nome</label><input id="mN" value="'+esc(m.nome)+'"></div><div class="f"><label>Ordem dos corredores (como você anda no mercado)</label><div class="box" id="mOrd"></div></div><button class="btn" id="mS">Salvar</button>'+(!nova?'<button class="btn dg" id="mX">Excluir mercado</button>':''));
  const desenha=()=>{s.querySelector('#mOrd').innerHTML=ord.map((c,i)=>'<div class="cp"><div class="tx"><b>'+CAT[c].ic+' '+CAT[c].nome+'</b></div><button class="ib" data-u="'+i+'">↑</button><button class="ib" data-dn="'+i+'">↓</button></div>').join('');
    s.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{const i=+b.dataset.u;if(i>0){[ord[i-1],ord[i]]=[ord[i],ord[i-1]];desenha()}});
    s.querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>{const i=+b.dataset.dn;if(i<ord.length-1){[ord[i+1],ord[i]]=[ord[i],ord[i+1]];desenha()}})};desenha();
  s.querySelector('#mS').onclick=()=>{const nm=s.querySelector('#mN').value.trim();if(!nm)return;fazer({t:'mercado',d:{id:m.id,nome:nm,ordem:m.ordem,ordem_cat:ord}});fechar()};
  const x=s.querySelector('#mX');if(x)x.onclick=()=>{if(confirm('Excluir o mercado '+m.nome+'?')){fazer({t:'mercado',d:{id:m.id,nome:m.nome,apagado:true}});S.mercados=S.mercados.filter(y=>y.id!==m.id);fechar();render()}}}

// ---------- adicionar: texto, autocompletar, voz e IA ----------
async function adicionarTexto(t,forcarIA){t=t.trim();if(!t)return;
  if(VIEW==='despensa'){const{nome}=parseLinha(t);fazer({t:'produto',d:{chave:chave(nome),nome,categoria:catDe(nome),despensa:true,estoque:'tem'}});return}
  const multi=forcarIA||/[,;\n]|\s+e\s+|\s+mais\s+/i.test(t)||t.split(' ').length>5;
  if(!multi){addItens([parseLinha(t)]);return}
  if(navigator.onLine){const b=$('#bAdd');b.innerHTML='<span class="spin"></span>';
    try{const r=await api('ia',{texto:t});if(r.itens?.length){addItens(r.itens);return}}catch(e){toast('IA indisponível, separei pelo texto')}finally{b.textContent='+'}}
  addItens(t.split(/[,;\n]|\s+e\s+|\s+mais\s+/i).map(x=>x.trim()).filter(Boolean).map(parseLinha))}
function autocompletar(){const v=$('#add').value.trim();const box=$('#acbox');if(v.length<2||/[,;]/.test(v)){box.innerHTML='';return}
  const k=chave(v);const vis=new Set();const op=[];
  for(const p of S.produtos)if(p.chave.includes(k)&&!vis.has(p.chave)){vis.add(p.chave);op.push({n:p.nome,c:p.categoria,s:p.vezes?p.vezes+'×':''})}
  for(const w of Object.keys(DIC))if(op.length<7&&w.startsWith(k)&&!vis.has(chave(w))){vis.add(chave(w));op.push({n:w.charAt(0).toUpperCase()+w.slice(1),c:DIC[w],s:''})}
  box.innerHTML=op.length?'<div class="ac">'+op.slice(0,6).map((o,i)=>'<button data-i="'+i+'">'+CAT[o.c||'out'].ic+' '+esc(o.n)+'<small>'+o.s+'</small></button>').join('')+'</div>':'';
  box.querySelectorAll('[data-i]').forEach(b=>b.onmousedown=b.ontouchstart=e=>{e.preventDefault();const o=op[+b.dataset.i];const{qtd}=parseLinha(v);$('#add').value='';box.innerHTML='';
    if(VIEW==='despensa')fazer({t:'produto',d:{chave:chave(o.n),nome:o.n,categoria:o.c,despensa:true,estoque:'tem'}});else addItens([{nome:o.n,qtd:/^\d/.test(v)?qtd:'',categoria:o.c}])})}
function enviar(){const v=$('#add').value;$('#add').value='';$('#acbox').innerHTML='';adicionarTexto(v)}
let REC=null;function voz(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast('Use o microfone do teclado 🎤 para ditar');$('#add').focus();return}
  if(REC){REC.stop();return}REC=new SR();REC.lang='pt-BR';REC.interimResults=true;REC.continuous=false;let final='';
  $('#bMic').classList.add('rec');REC.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;$('#add').value=t;final=t};
  REC.onend=()=>{$('#bMic').classList.remove('rec');REC=null;if(final.trim()){$('#add').value='';adicionarTexto(final,final.split(' ').length>2)}};
  REC.onerror=e=>{toast(e.error==='not-allowed'?'Permita o microfone para este app':'Não entendi, tente de novo')};REC.start();toast('Pode falar… ex.: “dois leites, pão e detergente”')}
function textoLivre(){const s=sheet('<h2>✨ Colar ou escrever livre</h2><p class="mu">Cole uma mensagem do WhatsApp, uma receita, ou peça algo como “churrasco para 12 pessoas”. A IA separa os itens e os corredores.</p><div class="f"><textarea id="tl" rows="7" placeholder="ex.: ingredientes para strogonoff de frango para 6 pessoas"></textarea></div><button class="btn" id="tlOk">Separar e adicionar</button>');
  setTimeout(()=>s.querySelector('#tl').focus(),250);
  s.querySelector('#tlOk').onclick=async e=>{const t=s.querySelector('#tl').value.trim();if(!t)return;e.target.disabled=true;e.target.innerHTML='<span class="spin"></span> Lendo…';fechar();await adicionarTexto(t,true)}}

// ---------- entrar ----------
async function entrar(c){c=String(c||'').trim();if(!c)return;$('#lerr').textContent='';$('#entrar').disabled=true;
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:'login',codigo:c})}).then(r=>r.json());if(r.erro)throw new Error(r.erro);
    COD=c;ls.set('cod',c);S.eu=r.eu;salvar();render();await sync()}catch(e){$('#lerr').textContent=e.message}$('#entrar').disabled=false}
function sair(){COD='';S={itens:[],listas:[],produtos:[],mercados:[],pessoas:[],precos:[],ver:0};OPS=[];ls.set('cod','');salvar();render()}
function ir(v){VIEW=v;render();scrollTo(0,0)}

$('#entrar').onclick=()=>entrar($('#cod').value);$('#cod').onkeydown=e=>{if(e.key==='Enter')entrar($('#cod').value)};
$('#add').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enviar()}};$('#add').oninput=autocompletar;$('#add').onblur=()=>setTimeout(()=>$('#acbox').innerHTML='',150);
$('#bAdd').onclick=enviar;$('#bMic').onclick=voz;$('#bIA').onclick=textoLivre;$('#bFoto').onclick=fotoProduto;$('#bMerc').onclick=()=>MODO?finalizar():modoMercado();$('#bShare').onclick=compartilhar;
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(VIEW!==b.dataset.v&&b.dataset.v!=='lista')history.pushState({v:1},'');ir(b.dataset.v)});
if(EMB)$('header').insertBefore($('#nav'),$('#listas'));
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
(function(){const q=new URLSearchParams(location.search);const c=q.get('c');if(c){history.replaceState(null,'',location.pathname);if(c!==COD)return entrar(c)}
  // atalho do Android: Compartilhar texto → Mercado
  const tx=q.get('text')||q.get('title');if(tx&&COD){history.replaceState(null,'',location.pathname);render();adicionarTexto(tx,true);sync();return}
  if(MODO)travarTela();render();sync()})();

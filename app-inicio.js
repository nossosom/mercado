// Mercado · aba Mais, adicionar (texto, voz e IA), entrar e início (parte do app; as partes dividem as mesmas variáveis globais)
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

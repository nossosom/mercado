// Corredores e dicionário de produtos comuns (categoriza na hora, mesmo sem internet)
// v2 (dez/2026): corredores mais detalhados. As chaves antigas continuam valendo (hort, frios, acou, merc, mat, doce, beb, limp, hig, util…)
const CATS=[
['hort','🥬','Verduras e legumes'],['fruta','🍎','Frutas'],['pad','🥖','Padaria'],
['lat','🥛','Leites e laticínios'],['frios','🧀','Frios e queijos'],
['acou','🥩','Carnes'],['aves','🍗','Aves'],['peixe','🐟','Peixes e frutos do mar'],
['graos','🍚','Grãos e cereais'],['massa','🍝','Massas'],['oleo','🫒','Óleos, azeites e vinagres'],['temp','🧂','Temperos e condimentos'],
['molho','🍅','Molhos e enlatados'],['conf','🧁','Confeitaria e farinhas'],['merc','🥫','Mercearia (outros)'],
['mat','☕','Café da manhã'],['bisc','🍪','Biscoitos'],['doce','🍫','Doces e sobremesas'],['snack','🥨','Salgadinhos e petiscos'],
['beb','🥤','Bebidas'],['alc','🍺','Bebidas alcoólicas'],['cong','🧊','Congelados'],
['lav','👕','Lavanderia'],['coz','🍽️','Limpeza da cozinha'],['limp','🧽','Limpeza da casa'],['papel','🧻','Papéis e descartáveis'],
['hig','🧴','Higiene e beleza'],['bebe','👶','Bebê'],['pet','🐾','Pet'],['util','🔌','Utilidades'],['farm','💊','Farmácia'],['out','📦','Outros']];
const CAT=Object.fromEntries(CATS.map(c=>[c[0],{ic:c[1],nome:c[2]}]));
// corredor novo → corredor(es) antigo(s) de onde ele saiu (para reorganizar itens antigos e a ordem dos mercados)
const PAI={fruta:['hort'],lat:['frios','merc'],aves:['acou'],peixe:['acou'],graos:['merc','mat'],massa:['merc'],oleo:['merc'],temp:['merc'],molho:['merc'],conf:['merc','frios','mat'],
  bisc:['mat','doce'],snack:['doce','merc'],alc:['beb'],lav:['limp'],coz:['limp'],papel:['util','limp','hig'],bebe:['hig'],limp:['util'],hig:['farm']};
const FILHOS={};for(const[f,ps]of Object.entries(PAI)){const p=ps[0];(FILHOS[p]=FILHOS[p]||[]).push(f)}
const DIC_TXT={
hort:'tomate,cebola,alho,batata,batata doce,batata inglesa,cenoura,beterraba,abobrinha,abobora,chuchu,pepino,pimentao,berinjela,quiabo,jilo,mandioca,aipim,macaxeira,inhame,alface,rucula,agriao,couve,repolho,brocolis,couve flor,espinafre,cheiro verde,salsinha,cebolinha,coentro,hortela,manjericao,gengibre,ovo,ovos,cogumelo,milho verde,vagem,rabanete,mix de folhas,salada,verdura,verduras,legume,legumes,folhas,alho poro,batata baroa,mandioquinha',
fruta:'fruta,frutas,limao,laranja,tangerina,mexerica,poncan,banana,maca,pera,uva,mamao,melao,melancia,abacaxi,manga,morango,kiwi,abacate,maracuja,goiaba,coco verde,ameixa,pessego,caqui,acerola,caju,pitaya,mirtilo,framboesa,lima',
pad:'pao,pao frances,pao de sal,pao de forma,pao integral,pao de queijo,bisnaguinha,bolo,rosca,croissant,sonho,broa,pao de hamburguer,pao de hot dog,sanduiche,pao sirio,pao de leite,baguete,torta',
lat:'leite,leite integral,leite desnatado,leite semidesnatado,leite em po,leite sem lactose,iogurte,danone,manteiga,margarina,requeijao,cream cheese,creme de leite,nata,coalhada,leite fermentado,yakult,petit suisse,danoninho,bebida lactea,chantilly',
frios:'queijo,mussarela,muçarela,queijo minas,queijo prato,queijo coalho,parmesao,ricota,catupiry,provolone,gorgonzola,presunto,peito de peru,mortadela,salame,blanquet,apresuntado,frios,salsichao',
acou:'carne,carne moida,patinho,acem,alcatra,picanha,maminha,fraldinha,costela,contra file,file mignon,musculo,cupim,linguica,linguica toscana,calabresa,bacon,salsicha,porco,carne de porco,lombo,pernil,bisteca,hamburguer,almondega,figado,carne seca,charque,costelinha,paleta,cordeiro,carne de sol',
aves:'frango,peito de frango,coxa,sobrecoxa,asa,coxinha da asa,file de frango,frango inteiro,coracao de frango,moela,chester,peru,frango a passarinho',
peixe:'peixe,tilapia,file de tilapia,salmao,sardinha fresca,camarao,merluza,pescada,bacalhau,polvo,lula,marisco,file de peixe,tambaqui,pintado',
graos:'arroz,arroz integral,arroz parboilizado,feijao,feijao preto,feijao carioca,feijao branco,feijao fradinho,lentilha,grao de bico,ervilha seca,aveia,granola,chia,quinoa,linhaca,canjica,pipoca,milho de pipoca,soja',
massa:'macarrao,espaguete,penne,parafuso,lasanha,miojo,macarrao instantaneo,massa,massa de lasanha,talharim,nhoque,capeletti,ravioli,massa de pastel,massa de pizza',
oleo:'oleo,oleo de soja,azeite,azeite de oliva,vinagre,oleo de girassol,oleo de coco,oleo de milho,banha',
temp:'sal,sal grosso,tempero,caldo knorr,caldo de galinha,caldo de carne,sazon,colorau,urucum,pimenta,pimenta do reino,oregano,cominho,canela,louro,paprica,curry,acafrao,cravo,noz moscada,alho em po,tempero baiano,chimichurri,ervas finas,glutamato,amaciante de carne,shoyu,molho ingles',
molho:'molho de tomate,extrato de tomate,polpa de tomate,catchup,ketchup,maionese,mostarda,molho barbecue,molho de pimenta,atum,sardinha,sardinha em lata,milho,milho em lata,ervilha,seleta,palmito,azeitona,leite de coco,pepino em conserva,champignon,feijoada pronta,salsicha em lata',
conf:'acucar,acucar mascavo,acucar refinado,acucar cristal,farinha,farinha de trigo,farinha de mandioca,farinha de rosca,farofa,fuba,polvilho,amido de milho,maizena,fermento,fermento biologico,bicarbonato,leite condensado,mistura para bolo,massa para bolo,massa de bolo,chocolate em po,cacau,coco ralado,gelatina,pudim,granulado,confeito,essencia de baunilha,tapioca,goma,creme de leite fresco,cobertura de chocolate',
merc:'sopa,sopa instantanea,pure de batata,farinha lactea,maionese pronta',
mat:'cafe,cafe em po,capsula,capsula de cafe,achocolatado,nescau,toddy,cereal,sucrilhos,geleia,mel,cha,adocante,torrada,torrada integral,manteiga de amendoim,cafe soluvel,cuscuz,flocao,mucilon',
bisc:'biscoito,bolacha,biscoito agua e sal,cream cracker,biscoito de maizena,rosquinha,biscoito recheado,wafer,cookies,biscoito integral,biscoito de polvilho,club social,torradinha',
doce:'chocolate,bombom,bala,chiclete,pirulito,doce de leite,goiabada,sorvete,paçoca,pacoca,nutella,brigadeiro,barra de cereal,pe de moleque,doce,sobremesa,marshmallow,caixa de bombom,ovo de pascoa',
snack:'salgadinho,batata chips,batata palha,amendoim,castanha,castanha de caju,mix de castanhas,ruffles,doritos,cheetos,pringles,amendoim japones,torresmo,chips,snack',
beb:'agua,agua mineral,agua com gas,galao de agua,refrigerante,refri,coca,coca cola,guarana,fanta,sprite,suco,suco de caixinha,suco em po,tang,energetico,isotonico,gatorade,agua de coco,cha gelado,refresco,suco concentrado',
alc:'cerveja,cerveja lata,vinho,whisky,vodka,cachaca,gin,rum,tequila,espumante,licor,chopp,heineken,skol,brahma,amstel,smirnoff,ice',
cong:'pizza congelada,lasanha congelada,nuggets,empanado,batata frita congelada,batata congelada,polpa de fruta,polpa,acai,gelo,hamburguer congelado,pao de queijo congelado,legumes congelados,sorvete pote,lanche congelado,coxinha congelada,salgado congelado,pastel congelado,picole',
lav:'sabao em po,sabao liquido,sabao em barra,sabao de coco,amaciante,tira manchas,vanish,alvejante,omo,ype sabao,lava roupas,lava roupa,anil,prendedor,prendedor de roupa,pregador,cesto de roupa,goma para roupa,passa facil',
coz:'detergente,esponja,esponja de aco,bombril,palha de aco,desengordurante,lava louca,lava loucas,pano de prato,saco de pia,limpa forno,veja cozinha,pasta de brilho,sabao para louca',
limp:'agua sanitaria,cloro,desinfetante,veja,limpador,multiuso,limpa vidro,lustra moveis,alcool,alcool liquido,alcool em gel,pano de chao,flanela,vassoura,rodo,pa de lixo,luva,luva de limpeza,inseticida,baygon,raid,odorizador,bom ar,pedra sanitaria,limpa piso,cera,saco de lixo,saco para lixo,saco de lixo do banheiro,lixeira,escova sanitaria,mop,balde,limpa porcelanato,tira limo,removedor,harpic,pinho sol',
papel:'papel toalha,guardanapo,guardanapo de papel,papel higienico,lenco de papel,papel aluminio,papel filme,filme pvc,papel manteiga,copo descartavel,prato descartavel,talher descartavel,saco zip,saco plastico,saquinho,marmita descartavel,canudo,palito,palito de dente,forminha,saco para freezer',
hig:'sabonete,sabonete liquido,shampoo,xampu,condicionador,creme de cabelo,creme para pentear,pasta de dente,creme dental,escova de dente,fio dental,enxaguante,enxaguante bucal,desodorante,absorvente,algodao,cotonete,hastes,protetor solar,hidratante,aparelho de barbear,gilete,espuma de barbear,esmalte,acetona,removedor de esmalte,creme,perfume,repelente,gel de cabelo,tintura,maquiagem,demaquilante,sabonete intimo,protetor diario',
bebe:'fralda,fralda descartavel,lenco umedecido,pomada de assadura,talco,papinha,leite infantil,mamadeira,chupeta,shampoo infantil',
pet:'racao,racao de gato,racao de cachorro,areia de gato,areia sanitaria,petisco,sache,tapete higienico,osso,brinquedo pet,antipulgas',
util:'pilha,bateria,lampada,vela,fosforo,isqueiro,forma de gelo,carvao,fita adesiva,durex,sacola,acendedor,extensao,carregador,pote,pote plastico,caneta,caderno,cola,tesoura',
farm:'remedio,dipirona,paracetamol,ibuprofeno,band aid,curativo,soro fisiologico,termometro,vitamina,dorflex,neosaldina,antialergico,pomada,gaze,esparadrapo,soro,teste de gravidez,preservativo,camisinha'};
const DIC={};for(const[c,t]of Object.entries(DIC_TXT))for(const w of t.split(','))DIC[w.trim()]=c;
const BASICOS=['Arroz','Feijão','Café','Leite','Açúcar','Óleo','Sal','Macarrão','Ovos','Manteiga','Pão de forma','Molho de tomate','Papel higiênico','Detergente','Sabão em pó','Amaciante','Água sanitária','Pasta de dente','Sabonete','Shampoo','Saco de lixo','Esponja','Papel toalha','Farinha de trigo','Achocolatado','Biscoito'];
function chave(n){let s=String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();return s.split(' ').map(w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.replace(/(oe|ae)s$/,'ao').replace(/s$/,''):w).join(' ')}
function catDic(nome){const k=String(nome||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();if(DIC[k])return DIC[k];const ck=chave(k);if(DIC[ck])return DIC[ck];const ws=k.split(' ');for(let n=Math.min(3,ws.length);n>=1;n--){const p=ws.slice(0,n).join(' ');if(DIC[p])return DIC[p];if(DIC[chave(p)])return DIC[chave(p)]}for(const w of ws){if(w.length>3&&DIC[w])return DIC[w];if(w.length>3&&DIC[chave(w)])return DIC[chave(w)]}return null}
// Leva um item de um corredor antigo/genérico para o corredor mais detalhado (ex.: Mercearia → Grãos), sem desfazer escolhas manuais entre corredores diferentes
function refinar(cat,nome){cat=CAT[cat]?cat:'out';const d=catDic(nome);if(!d||d===cat)return cat;if(cat==='out'||(PAI[d]||[]).includes(cat))return d;return cat}
// Expande a ordem de corredores salva no mercado: corredor novo entra logo depois do corredor de onde saiu
function expandirOrdem(o){const r=[];const add=c=>{if(CAT[c]&&!r.includes(c))r.push(c)};for(const c of o){add(c);for(const f of FILHOS[c]||[])if(!o.includes(f))add(f)}for(const c of CATS.map(x=>x[0]))add(c);return r}

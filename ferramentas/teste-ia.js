/* Teste da IA e da recepção do Conhecimento Solar (t185): saudação por visitante, dias simulados, perguntas, contexto, IA com motor falso, Sol 2.0, botões.
   Uso: NODE_PATH=<node_modules com puppeteer-core> BASE=http://127.0.0.1:8811/ OUT=/workspace/screens-cs-ia node ferramentas/teste-ia.js */
const puppeteer=require('puppeteer-core');const fs=require('fs');
const BASE=process.env.BASE||'http://127.0.0.1:8811/';const OUT=process.env.OUT||'/workspace/screens-cs-ia';fs.mkdirSync(OUT,{recursive:true});
const sl=ms=>new Promise(r=>setTimeout(r,ms));const R=[];
function ok(nome,cond,info){R.push({nome,ok:!!cond});console.log((cond?'OK   ':'FALHA')+' '+nome+(info!=null&&(!cond||process.env.V)?'  -> '+String(info).slice(0,400):''))}
const IGN=/contador-conhecimento-solar|abacus|ERR_FAILED|status of 403|ERR_INTERNET|net::ERR/;
const TZ='America/Sao_Paulo';
const IDI={pt:'pt-BR',en:'en-US',es:'es-ES'};
async function nova(ctx,{lang='pt',quando=null,pre=null}={}){
 const p=await ctx.newPage();await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await p.emulateTimezone(TZ);await p.setBypassServiceWorker(true);
 p.erros=[];p.on('pageerror',e=>p.erros.push('PE '+e.message));
 p.on('console',m=>{const t=m.text();if(m.type()==='error'&&!IGN.test(t))p.erros.push('CE '+t.slice(0,200))});
 p.on('response',r=>{if(r.status()>=400&&!IGN.test(r.url()))p.erros.push(r.status()+' '+r.url())});
 await p.evaluateOnNewDocument((lang,idi,quando,pre)=>{
  try{Object.defineProperty(navigator,'language',{get:()=>idi});Object.defineProperty(navigator,'languages',{get:()=>[idi]})}catch(e){}
  try{if(!localStorage.getItem('portalAceito'))localStorage.setItem('portalAceito',String(Date.now()));if(!localStorage.getItem('ms-lang'))localStorage.setItem('ms-lang',lang);localStorage.setItem('ms-voz-escolha-feita','1')}catch(e){}
  if(pre){try{for(const k in pre)if(!localStorage.getItem(k))localStorage.setItem(k,pre[k])}catch(e){}}
  if(quando){const R0=Date,off=quando-R0.now();const F=function(...a){return a.length?new R0(...a):new R0(R0.now()+off)};F.prototype=R0.prototype;F.now=()=>R0.now()+off;F.UTC=R0.UTC;F.parse=R0.parse;window.Date=F}
 },lang,IDI[lang],quando,pre);
 return p}
const quandoBR=(s)=>new Date(s+'-03:00').getTime(); /* 'AAAA-MM-DDTHH:MM' no horário de Brasília */
async function abre(p,url){await p.goto(BASE+(url||''),{waitUntil:'networkidle2',timeout:120000}).catch(()=>{});await sl(1800);await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelectorAll('.voz-pick-bg,#voz-card-1').forEach(e=>e.hidden=true)})}
const chat=p=>p.evaluate(()=>[...document.querySelectorAll('#conversa > *')].map(x=>x.textContent.replace(/[🔊⭐↗♥]/g,'').trim()));
async function toca(p,ms){const n=(await chat(p)).length;await p.evaluate(()=>document.getElementById('sol').click());await sl(1500);await p.waitForFunction('!SOL.ocupado()',{timeout:60000}).catch(()=>{});await sl(600);return (await chat(p)).slice(n)}
async function pergunta(p,q,ms){const n=(await chat(p)).length;await p.click('#texto');await p.type('#texto',q);await p.keyboard.press('Enter');await sl(ms||1800);return (await chat(p)).slice(n)}
const tudo=a=>a.join(' | ');
(async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--lang=pt-BR']});
 /* ===== A) visitante em PT, vários dias (fuso de Brasília) ===== */
 let cx=await b.createBrowserContext();
 let p=await nova(cx,{quando:quandoBR('2026-12-05T09:00')});await abre(p);
 let c=await chat(p);
 ok('A1 primeira vez de todas: acolhida com apresentação do app',c.length===1&&/Bom dia/.test(c[0])&&/Conhecimento Solar/.test(c[0])&&/toque no Sol/i.test(c[0]),tudo(c));
 await p.screenshot({path:OUT+'/10-depois-primeira-visita.png'});
 const g1=c[0];
 await p.reload({waitUntil:'networkidle2'});await sl(1500);let c2=await chat(p);
 ok('A2 recarregar no mesmo dia não repete a saudação',c2.length===c.length,tudo(c2));
 let t1=await toca(p,9000);
 ok('A3 primeiro toque no Sol: não repete "Bom dia." e se apresenta',!t1.some(x=>/^[^:]*:\s*Bom dia\.$/.test(x))&&t1.some(x=>/Eu sou/.test(x)),tudo(t1));
 await p.screenshot({path:OUT+'/11-depois-toque1.png'});
 let t2=await toca(p,6000);
 ok('A4 segundo toque no mesmo dia: curto, sem nova apresentação nem "como você está"',t2.length>=1&&t2.length<=3&&!t2.some(x=>/Eu sou (a|o)|Como você está|como está/.test(x)),tudo(t2));
 ok('A5 sem erros no console (A)',!p.erros.length,p.erros.join(' | '));
 await p.close();
 /* 23:30 de Brasília = 02:30 UTC do dia seguinte: ainda é o mesmo dia */
 p=await nova(cx,{quando:quandoBR('2026-12-05T23:30')});await abre(p);c2=await chat(p);
 ok('A6 23h30 de Brasília (já é outro dia em UTC) continua sendo o mesmo dia: sem nova saudação',c2.length===1,tudo(c2));
 await p.close();
 p=await nova(cx,{quando:quandoBR('2026-12-06T08:00')});await abre(p);c2=await chat(p);
 ok('A7 dia seguinte: nova saudação curta de retorno (não a de primeira vez)',c2.length===2&&/Bom dia/.test(c2[1])&&!/toque no Sol/i.test(c2[1])&&c2[1]!==g1,tudo(c2.slice(1)));
 await p.screenshot({path:OUT+'/12-depois-dia-seguinte.png'});
 let t3=await toca(p,8000);
 ok('A8 primeiro toque do dia: sem "Bom dia." repetido e sem reapresentação',!t3.some(x=>/^[^:]*:\s*Bom dia\.$/.test(x))&&!t3.some(x=>/Eu sou (a|o) /.test(x)&&!/Águia Primordial\. /.test(x)),tudo(t3));
 await p.close();
 p=await nova(cx,{quando:quandoBR('2026-12-06T16:00')});await abre(p);c2=await chat(p);
 ok('A9 mesmo dia, tarde: sem nova saudação',c2.length===c2.length&&!/Boa tarde/.test(c2[c2.length-1]),tudo(c2.slice(-1)));
 const nA9=c2.length;await p.close();
 p=await nova(cx,{quando:quandoBR('2026-12-14T19:00')});await abre(p);c2=await chat(p);
 ok('A10 volta depois de 8 dias: menciona a ausência',c2.length===nA9+1&&/8 dias/.test(c2[c2.length-1])&&/Boa noite/.test(c2[c2.length-1]),tudo(c2.slice(-1)));
 await p.screenshot({path:OUT+'/13-depois-volta-8-dias.png'});
 await p.close();
 const dias=[];for(let d=15;d<=18;d++){p=await nova(cx,{quando:quandoBR('2026-12-'+d+'T10:00')});await abre(p);const k=await chat(p);dias.push(k[k.length-1]);await p.close()}
 ok('A11 quatro dias seguidos: nenhuma saudação igual à anterior',dias.every((x,i)=>i===0||x!==dias[i-1]),tudo(dias));
 ok('A12 dias seguidos: reconhece a constância',dias.some(x=>/dia seguido/.test(x)),tudo(dias));
 await cx.close();
 /* ===== B) quem já usava o app antes (dados antigos) não é "primeira vez" ===== */
 cx=await b.createBrowserContext();
 p=await nova(cx,{quando:quandoBR('2026-12-05T10:00'),pre:{'ms-sol-v1':JSON.stringify({viuSol:true,dias:6,ultimoDia:'2026-12-03',ultimoTema:'Meditação',nome:'Ana'})}});await abre(p);c=await chat(p);
 ok('B1 usuário antigo: saudação de retorno com o último tema, sem "primeira vez"',c.length>=1&&/Meditação/.test(c[c.length-1])&&!/toque no Sol/i.test(c[c.length-1]),tudo(c));
 await p.close();await cx.close();
 /* ===== C) EN e ES, Jervis ===== */
 for(const [lg,re,re2] of [['en',/Good (morning|afternoon|evening)/,/Welcome|Conhecimento Solar/],['es',/Buen(os|as) (días|tardes|noches)/,/Conhecimento Solar/]]){
  cx=await b.createBrowserContext();p=await nova(cx,{lang:lg,quando:quandoBR('2026-12-05T09:00')});await abre(p);c=await chat(p);
  ok('C '+lg+' primeira vez no idioma certo',c.length===1&&re.test(c[0])&&re2.test(c[0])&&!/Bom dia|toque no Sol/i.test(c[0]),tudo(c));
  await p.screenshot({path:OUT+'/14-depois-primeira-'+lg+'.png'});await p.close();
  p=await nova(cx,{lang:lg,quando:quandoBR('2026-12-06T09:00')});await abre(p);c=await chat(p);
  ok('C '+lg+' dia seguinte no idioma certo',c.length===2&&re.test(c[1])&&!/Bom dia/.test(c[1]),tudo(c));await p.close();await cx.close()}
 cx=await b.createBrowserContext();p=await nova(cx,{quando:quandoBR('2026-12-05T09:00'),pre:{'ms-voz-v1':'sigma'}});await abre(p);c=await chat(p);
 ok('C jervis: a primeira acolhida cita Jervis',c.length===1&&/Jervis/.test(c[0]),tudo(c));
 let o=await pergunta(p,'oi',1500);ok('C jervis: "oi" no mesmo dia sem novo bom dia',o.length>=1&&!/Bom dia/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'bom dia',1500);ok('C "bom dia" digitado é respondido com bom dia',o.length>=1&&/Bom dia/.test(tudo(o)),tudo(o));
 await p.close();await cx.close();
 /* ===== D) perguntas ao Portal: identidade, ajuda, contexto, variação ===== */
 cx=await b.createBrowserContext();p=await nova(cx,{quando:quandoBR('2026-12-05T09:00')});await abre(p);await sl(2500);
 o=await pergunta(p,'oi',1200);ok('D1 "oi" no mesmo dia: sem "Bom dia" repetido',o.length>=1&&!/Bom dia/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'quem é você?');ok('D2 "quem é você?" é respondido (não recusado)',o.length>=1&&/Sou|Eu sou/.test(tudo(o))&&!/não vou inventar/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'o que você faz?');ok('D3 "o que você faz?" explica o app',/lições/.test(tudo(o))&&!/não vou inventar|não tenho/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'por onde começo?');ok('D4 "por onde começo?" sugere lições com botões',o.length>=1&&/Um bom começo|Sem pressa|Escolha|escolha/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'é de graça?');ok('D5 "é de graça?" responde sobre custo',/gratuit/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'o que é o Radar Águia Solar?');ok('D6 pergunta de app responde sobre o Radar',/Radar/.test(tudo(o)),tudo(o));
 const ra=tudo(o);
 o=await pergunta(p,'e como funciona isso?');ok('D7 seguimento "isso" continua no Radar',/Radar/.test(tudo(o))&&!/English|Homem Cinza/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'não entendi');ok('D8 "não entendi" resume em vez de responder outra coisa',/Radar/.test(tudo(o)),tudo(o));
 o=await pergunta(p,'quem foi Hermes Trismegisto?',2500);const h1=tudo(o);ok('D9 lição do Hermes abre',/Hermes/.test(h1),h1);
 o=await pergunta(p,'e o que ele ensinou?',2500);const h2=tudo(o);
 ok('D10 "e o que ele ensinou?" continua em Hermes (não vira outro assunto) e não repete o mesmo texto',/Hermes|Corpus|princípio|Renascimento|Kybalion/i.test(h2)&&!/Jesus/.test(h2.slice(0,500))&&h2.slice(0,200)!==h1.slice(0,200),h2);
 const rec=[];for(const q of ['qual a capital da França?','qual a capital da Itália?','qual o preço do bitcoin?','quem ganhou a copa de 2022?']){const r=await pergunta(p,q,1300);rec.push((r[r.length-1]||'').split('O mais próximo')[0].slice(0,90))}
 ok('D11 recusas fora do tema variam (nunca a mesma duas vezes seguidas)',rec.every((x,i)=>i===0||x!==rec[i-1])&&rec.every(x=>/(não|nada|base|fonte|fora)/i.test(x)),rec.join(' || '));
 await p.screenshot({path:OUT+'/15-depois-conversa.png'});
 ok('D12 sem erros no console (D)',!p.erros.length,p.erros.join(' | '));
 /* IA com motor falso: histórico curto e prompt sem nova saudação */
 await p.evaluate(()=>{window.__msgs=[];const fake={chat:{completions:{create:function(a){window.__msgs.push(a.messages);return Promise.resolve({choices:[{message:{content:'O Corpus Hermeticum reúne textos atribuídos a Hermes Trismegisto. (Lição: «Hermes Trismegisto») ❓ O que isso muda em você?'}}]})}}},interruptGenerate:function(){}};MestreSolar.motorIA=function(){return fake};localStorage.setItem('ms-ia-sol-v1',JSON.stringify({ligada:true}))});
 o=await pergunta(p,'Quem escreveu o Corpus Hermeticum e por quê?',3500);
 await pergunta(p,'E isso muda algo na prática?',3500);
 const ms=await p.evaluate(()=>window.__msgs);
 ok('D13 IA: chamou o motor duas vezes',ms.length>=2,ms.length);
 if(ms.length>=2){const m2=ms[1];ok('D14 IA: a 2ª chamada leva o histórico (pergunta e resposta anteriores)',m2.length>=4&&m2[1].role==='user'&&/Corpus/.test(m2[1].content)&&m2[2].role==='assistant',JSON.stringify(m2.map(x=>x.role+':'+x.content.slice(0,40))));
  ok('D15 IA: prompt manda não cumprimentar de novo e variar',/NÃO cumprimente/.test(m2[0].content)&&/Varie/.test(m2[0].content)&&/Visita:/.test(m2[0].content),m2[0].content.slice(0,300))}
 await p.close();await cx.close();
 /* ===== E) Sol 2.0 (/sol/) ===== */
 cx=await b.createBrowserContext();
 const sol=async(q,l)=>{const pg=await nova(cx,{quando:quandoBR(q),lang:l||'pt'});await pg.goto(BASE+'sol/',{waitUntil:'networkidle2'});await sl(2500);await pg.evaluate(()=>document.getElementById('hud')&&document.getElementById('hud').click());await sl(1500);const t=await pg.evaluate(()=>[...document.querySelectorAll('#conversa *,.conversa *,#leg,.legenda')].map(x=>x.textContent).join(' | ').slice(0,600));return {pg,t}};
 let s1=await sol('2026-12-05T09:00');ok('E1 Sol 2.0 primeira vez: apresenta-se',/Sol 2\.0/.test(s1.t),s1.t);await s1.pg.screenshot({path:OUT+'/16-depois-sol2-primeira.png'});await s1.pg.close();
 let s2=await sol('2026-12-05T09:30');ok('E2 Sol 2.0 mesmo dia: sem novo bom dia',!/Bom dia/.test(s2.t)&&/Estou aqui|escuta|próxima|Pronto/.test(s2.t),s2.t);await s2.pg.close();
 let s3=await sol('2026-12-06T09:00');ok('E3 Sol 2.0 dia seguinte: saudação de volta',/Bom dia/.test(s3.t)&&/de novo|de volta|hoje/.test(s3.t),s3.t);await s3.pg.close();
 await cx.close();
 /* ===== F) botões principais em 390px ===== */
 cx=await b.createBrowserContext();p=await nova(cx);await abre(p);
 const bots=await p.evaluate(()=>[...document.querySelectorAll('button,.aba,[role=button],a.ms2-sol2')].filter(e=>e.offsetParent&&e.getBoundingClientRect().width>0).map(e=>(e.id||e.className||e.textContent||'').toString().trim().slice(0,30)));
 ok('F1 tela inicial tem os botões principais',bots.length>=8,bots.length);
 for(const sel of ['#b-som','.aba[data-folha="f-temas"]','#mic']){const ex=await p.$(sel);if(ex){await ex.click().catch(()=>{});await sl(500);await p.keyboard.press('Escape')}}
 for(const l of ['EN','ES','PT']){await p.evaluate(l=>{const b=[...document.querySelectorAll('button,a')].find(x=>x.textContent.trim()===l&&x.offsetParent);b&&b.click()},l);await sl(2200)}
 ok('F2 alternar idiomas sem erros',!p.erros.length,p.erros.join(' | '));
 await p.screenshot({path:OUT+'/17-depois-final-pt.png'});await p.close();await cx.close();
 await b.close();
 const f=R.filter(x=>!x.ok);console.log('\nRESUMO:',R.length-f.length+'/'+R.length,'ok');if(f.length){console.log('FALHAS:');f.forEach(x=>console.log(' -',x.nome))}
 process.exit(f.length?1:0);
})();

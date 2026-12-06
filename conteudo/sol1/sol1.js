/*! SOL1 — o Sol da tela principal do Conhecimento Solar.
 * Base unificada offline (lições + apps embutidos), memória pessoal só no aparelho, visual reativo à voz (Web Audio),
 * volume de voz e música, painel/paleta de comandos, segurar o Sol para falar (push-to-talk) e interromper a fala.
 * Segurança: nenhum texto de entrada ou da base vai para innerHTML (tudo textContent); dados salvos validados. ES5. */
(function (W, D) {
  "use strict";
  if (W.SOL1) return;
  var LS = null; try { LS = W.localStorage; } catch (e) {}
  var KP = "ms-sol1-perfil-v1", KV = "ms-sol1-som-v1", KQ = "ms-sol1-visual-v1";
  var RM = false; try { RM = W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function lsg(k) { try { var v = LS && LS.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lss(k, v) { try { LS && LS.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lg() { var l = (W.MSI && MSI.lang) || "pt"; return /^(pt|en|es)$/.test(l) ? l : "pt"; }
  function tx(pt, en, es) { var l = lg(); return l === "en" ? en : l === "es" ? es : pt; }
  function el(tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function MS() { return W.MestreSolar; }
  function clamp(v, a, b) { v = Number(v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }

  /* ---------------- texto e busca (BM25, mesmo núcleo do Sol 2.0) ---------------- */
  function nz(s) { s = String(s || "").toLowerCase(); try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {} return s.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim(); }
  var STOP = {}; ("passa passar manda mandar dar faz fazer ver mostra mostre give show a o as os um uma uns umas de do da dos das no na nos nas em por para pra com sem que qual quais quem e ou se sao foi era eh me te lhe voce voces vc eu tu ele ela eles elas isso isto esse essa este esta aquilo como onde quando porque pq sobre ao aos mais muito muita ja so tem ha ser estar fala fale diga conte explique explica saber sabe quero queria gostaria pode poderia significa existe existem seu sua meu minha the of to in on for with about is are was were be what who which how why when where do does did tell me you your i my an and or it this that from by as at can could please el la los las un una del al es fue quien cual donde por con sin mi su lo le y eso esto ese dime puedes app aplicativo aplicacion").split(" ").forEach(function (w) { STOP[w] = 1; });
  function toks(s) { return nz(s).split(" ").filter(function (w) { return w && !STOP[w] && w.length > 1; }); }
  function st(w) { return w.length > 5 ? w.slice(0, 5) : w; }
  var KB = null, IDX = null, KBL = "", carregando = null;
  function carrega(l) {
    l = l || lg(); if (KB && KBL === l) return Promise.resolve(KB);
    if (carregando && carregando.l === l) return carregando.p;
    var p = fetch("conteudo/sol1/kb-" + l + ".json", { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (k) { if (!k || !k.licoes || !k.apps) throw new Error("kb"); KB = k; KBL = l; indexa(); carregando = null; return k; })
      .catch(function (e) { carregando = null; throw e; });
    carregando = { l: l, p: p }; return p;
  }
  function indexa() {
    var docs = [], df = {}, tot = 0;
    function doc(o, campos) { var tf = {}; campos.forEach(function (c) { toks(c[0]).forEach(function (t) { var s = st(t); tf[s] = (tf[s] || 0) + c[1]; }); });
      var len = 0; for (var k in tf) { len += tf[k]; df[k] = (df[k] || 0) + 1; } tot += len;
      o.tf = tf; o.len = len; docs.push(o); }
    KB.licoes.forEach(function (e, ix) { doc({ k: "l", ix: ix, fr: (e.p || []).map(nz).filter(function (p) { return p.length > 3; }), tn: nz(e.t) },
      [[e.t, 3], [(e.p || []).join(" "), 2.5], [KB.grupos[e.g] || "", 0.8], [e.r, 1], [e.a || "", 0.45]]); });
    KB.apps.forEach(function (e, ix) { var tn = nz(e.t); doc({ k: "a", ix: ix, fr: (e.p || []).map(nz).filter(function (p) { return p.length > 3; }), tn: /·/.test(e.t) ? "" : tn, cur: !/·/.test(e.t) && !!(e.p && e.p.length) },
      [[e.t, 2.2], [(e.p || []).join(" "), 2.5], [e.app, 1.6], [e.r, 1]]); });
    IDX = { docs: docs, df: df, N: docs.length, avg: tot / docs.length };
  }
  function busca(q, extra) {
    var qt = toks(q).map(st), qn = " " + nz(q) + " ", res = [], I = IDX, k1 = 1.3, b = 0.72, PW = {};
    qt.forEach(function (t) { PW[t] = 1; }); if (extra) toks(extra).map(st).forEach(function (t) { if (!PW[t]) PW[t] = 0.35; });
    var uq = qt.filter(function (t, i) { return qt.indexOf(t) === i; }), todos = Object.keys(PW);
    I.docs.forEach(function (d) {
      var s = 0, hit = 0; todos.forEach(function (t) { var f = d.tf[t]; if (!f) return; if (PW[t] === 1) hit++; var idf = Math.log(1 + (I.N - I.df[t] + 0.5) / (I.df[t] + 0.5)); s += PW[t] * idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / I.avg)); });
      if (s <= 0) return; var cob = hit / Math.max(1, uq.length), fr = 0; s *= 0.5 + 0.5 * cob;
      d.fr.forEach(function (p) { if (qn.indexOf(" " + p + " ") >= 0) { s += 4 + 1.5 * p.split(" ").length; fr = 1; } });
      if (d.tn && d.tn.length > 3 && qn.indexOf(" " + d.tn + " ") >= 0) { s += 6; fr = 1; }
      if (d.cur) s *= 1.12;
      res.push({ d: d, s: s, cob: cob, fr: fr });
    });
    res.sort(function (a, b) { return b.s - a.s; }); return res;
  }
  function fraco(top, q) { if (!top) return true; if (top.fr) return top.s < 3; var n = toks(q).length; return top.s < 3.4 || (n >= 2 && top.cob < 0.6) || (n >= 4 && top.cob < 0.7); }
  function docDe(r) { return r.d.k === "l" ? KB.licoes[r.d.ix] : KB.apps[r.d.ix]; }

  /* ---------------- memória pessoal (só no aparelho) ---------------- */
  var NOME_OK = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' .-]{0,29}$/;
  function limpaNome(n) { n = String(n || "").replace(/[\u0000-\u001f<>{}\[\]\\\/@#$%^&*=+|~`"]/g, "").replace(/\s+/g, " ").trim().slice(0, 30); n = n.replace(/[.!?,;:]+$/, ""); if (!NOME_OK.test(n)) return ""; return n.split(" ").map(function (w) { return w ? w.charAt(0).toUpperCase() + w.slice(1) : w; }).join(" "); }
  function perfil() {
    var p = lsg(KP); if (!p || typeof p !== "object" || Array.isArray(p)) p = {};
    var o = { v: 1, tom: /^(direto|acolhedor|normal)$/.test(p.tom) ? p.tom : "normal", interesses: {}, ultimo: null, n: clamp(p.n || 0, 0, 1e6) };
    if (p.interesses && typeof p.interesses === "object") Object.keys(p.interesses).slice(0, 60).forEach(function (k) { if (typeof k === "string" && k.length < 90) o.interesses[k] = clamp(p.interesses[k], 0, 1e5); });
    if (p.ultimo && typeof p.ultimo === "object" && typeof p.ultimo.t === "string") o.ultimo = { t: p.ultimo.t.slice(0, 120), app: String(p.ultimo.app || "").slice(0, 60), ts: clamp(p.ultimo.ts, 0, 9e15) };
    return o;
  }
  function salvaPerfil(o) { lss(KP, o); }
  function nome() { var a = lsg("ms-sol-nome-v1") || {}, b = lsg("jarvis-pessoa-v1") || {}; var n = (a && typeof a.nome === "string" && a.nome) || (b && typeof b.nome === "string" && b.nome) || ""; return limpaNome(n); }
  function gravaNome(n) { n = limpaNome(n); if (!n) return ""; var a = lsg("ms-sol-nome-v1"); if (!a || typeof a !== "object") a = {}; a.nome = n; lss("ms-sol-nome-v1", a);
    var b = lsg("jarvis-pessoa-v1"); if (!b || typeof b !== "object") b = {}; b.nome = n; lss("jarvis-pessoa-v1", b); return n; }
  function esquece() { try { LS.removeItem(KP); } catch (e) {} var a = lsg("ms-sol-nome-v1"); if (a && typeof a === "object") { delete a.nome; lss("ms-sol-nome-v1", a); } var b = lsg("jarvis-pessoa-v1"); if (b && typeof b === "object") { delete b.nome; lss("jarvis-pessoa-v1", b); } }
  function anota(titulo, area) { var p = perfil(); p.n++; if (area) p.interesses[area] = (p.interesses[area] || 0) + 1; p.ultimo = { t: String(titulo || "").slice(0, 120), app: String(area || "").slice(0, 60), ts: Date.now() }; salvaPerfil(p); }
  function favoritos(n) { var p = perfil(); return Object.keys(p.interesses).sort(function (a, b) { return p.interesses[b] - p.interesses[a]; }).slice(0, n || 3); }
  /* usa o nome com naturalidade: no máximo 1 a cada 3 respostas, nunca se o texto já tem o nome */
  var usoNome = 0;
  function personaliza(t) { var n = nome(); usoNome++; if (!n || usoNome % 3 !== 1 || nz(t).indexOf(nz(n)) >= 0) return t; return n.split(" ")[0] + ", " + t.charAt(0).toLowerCase() + t.slice(1); }

  /* ---------------- conversa: o que o Sol 1 trata ---------------- */
  var PASSA = /^(?:ajuda|comandos|menu|temas|mitos|fontes?|qual a fonte|legenda|sobre|aviso|briefing|ouvir|pausar|continuar|proxima|parar|me guie|medit|quebrar a matrix|caminho|sou (?:catolic|evangelic|espirit|ateu|agnostic|umband|budist|judeu|muculman)|bom dia|boa tarde|boa noite|ensinamento do dia|pergunta do dia|uma frase|feliz aniversario|abr[ei]\w*|open|abrir|wikipedia|pesquis|traduz)|(?:clima|previsao|tempo em|noticia|news|weather|forecast|hoje na historia|today in history|que horas|horas sao|quanto (?:e|da|eh)|calcul|o que significa|significado d|e verdade que|is it true|es verdad que|me chamo|meu nome e|my name is|me llamo|moro em|gosto de|prefiro tom|caixa de pandora|crimes da igreja|contradic|atrocidad)/;
  var PERG = /\?|^(?:quem|o que|oque|qual|quais|como|onde|quando|por que|porque|pra que|para que|quanto|quantos|quantas|existe|e verdade|explique|explica|me fale|fale sobre|conte|what|who|how|where|when|why|which|is|are|does|do|can|tell me|explain|que|quien|cual|cuales|como|donde|cuando|por que|cuanto|cuantos|explica|hablame)\b/;
  var RX = {
    chama: /^(?:me chame de|pode me chamar de|quero ser chamad[oa] de|me chama de|call me|you can call me|llamame|puedes llamarme)\s+(.{1,40})$/,
    chamaO: /^\s*(?:me chame de|pode me chamar de|quero ser chamad[oa] de|me chama de|call me|you can call me|ll[aá]mame|puedes llamarme)\s+(.{1,40}?)\s*[.!]?\s*$/i,
    perfil: /^(?:o que voce (?:sabe|lembra) (?:sobre|de) mim|meu perfil|minha memoria|what do you (?:know|remember) about me|my profile|que sabes de mi|que recuerdas de mi|mi perfil)\s*$/,
    esquece: /^(?:esquec\w* (?:tudo sobre mim|meu perfil|meu nome|de mim|meus dados)|apag\w* (?:meu perfil|minha memoria|meus dados)|forget (?:me|my name|my data|my profile)|olvida\w* (?:mi nombre|mis datos|mi perfil)|olvidame)\s*$/,
    tom: /(?:tom|seja|fale (?:de forma|de um jeito|comigo de forma)?|be|se)\s*(direto|direta|objetivo|objetiva|acolhedor|acolhedora|carinhoso|carinhosa|normal|direct|warm|calido|calida)\b/,
    painel: /^(?:painel|painel do sol|paleta|comandos do sol|volume|ajustar volume|volume da musica|volume da voz|command palette|panel|sun panel)\s*$/
  };
  var pular = 0;
  function trata(texto) {
    try {
      if (pular) { pular = 0; return false; }
      var q = String(texto || "").trim(); if (!q || q.length > 400) return false;
      var qn = nz(q);
      if (RX.chama.test(qn)) { var mo = q.match(RX.chamaO), n = gravaNome(mo ? mo[1] : ""); return diz(n ? tx("Combinado, vou te chamar de " + n + ". Fica guardado só neste aparelho.", "Deal, I will call you " + n + ". It stays only on this device.", "Hecho, te llamaré " + n + ". Queda guardado solo en este dispositivo.") : tx("Não consegui entender esse nome. Use só letras, até 30.", "I could not read that name. Use letters only, up to 30.", "No entendí ese nombre. Usa solo letras, hasta 30."), null, [[tx("Meu perfil", "My profile", "Mi perfil"), function () { abrePainel("perfil"); }]]); }
      if (RX.perfil.test(qn)) return diz(resumoPerfil(), null, [[tx("Editar perfil", "Edit profile", "Editar perfil"), function () { abrePainel("perfil"); }]]);
      if (RX.esquece.test(qn)) { esquece(); return diz(tx("Pronto. Apaguei o seu nome, o tom e os temas que eu lembrava. Nada disso saiu do seu aparelho.", "Done. I erased your name, tone and the topics I remembered. None of it ever left your device.", "Listo. Borré tu nombre, el tono y los temas que recordaba. Nada salió de tu dispositivo.")); }
      var mt = qn.match(RX.tom); if (mt && /tom|seja|fale|be |se /.test(qn) && qn.split(" ").length <= 7) { var p = perfil(); p.tom = /diret|objetiv|direct/.test(mt[1]) ? "direto" : /acolhed|carinh|warm|calid/.test(mt[1]) ? "acolhedor" : "normal"; salvaPerfil(p); return false; /* o Sol antigo também guarda e responde */ }
      if (RX.painel.test(qn)) { abrePainel(/volume/.test(qn) ? "som" : ""); return true; }
      var ca = ctxApp();
      if (ca) {
        if (FU.mais.test(qn)) { eco(q); return maisApp(ca); }
        if (FU.naoentendi.test(qn)) { eco(q); return simplesApp(ca); }
        if (FU.exemplo.test(qn)) { eco(q); return exemploApp(ca); }
      } else {
        var lc = iaLigada() ? "" : licaoCtx();
        if (lc && FU.mais.test(qn)) return legado("fale mais", q);
        if (lc && FU.exemplo.test(qn)) return legado("fale mais", q);
        if (lc && FU.naoentendi.test(qn)) { eco(q); return diz(tx("Sem problema. Posso resumir «" + lc + "» em poucas palavras, aprofundar com mais camadas, ou abrir outro tema.", "No problem. I can summarise «" + lc + "» in a few words, go deeper with more layers, or open another theme.", "Sin problema. Puedo resumir «" + lc + "» en pocas palabras, profundizar con más capas, o abrir otro tema."), null, [[tx("Resumir", "Summarise", "Resumir"), function () { envia(tx("resumir", "summarise", "resumir")); }], [tx("Aprofundar", "Go deeper", "Profundizar"), function () { envia(tx("fale mais", "go deeper", "profundiza")); }], [tx("Outro tema", "Another theme", "Otro tema"), function () { envia(tx("temas", "themes", "temas")); }]]); }
        if (!iaLigada() && (FU.naoentendi.test(qn) || FU.exemplo.test(qn))) { eco(q); return esclarece(); }
      }
      for (var ik in IN) if (IN.hasOwnProperty(ik) && IN[ik].test(qn)) { eco(q); return intencao(ik); }
      if (!PASSA.test(qn) && !(iaLigada() && !ca) && ehSeguimento(qn, q)) { if (!KB || KBL !== lg()) { carrega().catch(function () {}); return false; } return seguimento(q, qn, ca); }
      if (PASSA.test(qn)) return false;
      if (!KB || KBL !== lg()) { carrega().catch(function () {}); return false; }
      var rs = busca(q), top = rs[0];
      if (!fraco(top, q)) {
        var e = docDe(top);
        if (top.d.k === "a") { eco(q); respondeApp(e, q, rs); return true; }
        /* se a pessoa ligou uma IA no aparelho (Chrome/IA Livre/Ollama), perguntas sobre lições vão para ela */
        if ((PERG.test(qn) || /\?\s*$/.test(q)) && iaLigada()) return false;
        var id = W.MSX && MSX.id ? MSX.id(e.t) : null;
        if (id && MS() && MS().abrirPorId) { eco(q); anota(e.t, KB.grupos[e.g]); estado("pensando"); MS().abrirPorId(id); return true; }
        return false;
      }
      /* fraco: se não parece pergunta, ou se uma IA no aparelho foi ligada pelo usuário, deixa o caminho antigo */
      if (!PERG.test(qn)) return false;
      try { if (W.IASOL && IASOL.camada && IASOL.camada() !== "c") return false; } catch (e2) {}
      try { var h = MS() && MS().buscar && MS().buscar(q, 1); if (h && h[0] && h[0].score >= 50) return false; } catch (e3) {}
      eco(q); recusa(q, rs); return true;
    } catch (err) { return false; }
  }
  function resumoPerfil() {
    var n = nome(), p = perfil(), f = favoritos(3), tom = { direto: tx("direto", "direct", "directo"), acolhedor: tx("acolhedor", "warm", "cálido"), normal: tx("normal", "normal", "normal") }[p.tom];
    var s = n ? tx("Você pediu para ser chamado de " + n + ". ", "You asked to be called " + n + ". ", "Pediste que te llame " + n + ". ") : tx("Ainda não sei como você quer ser chamado. Diga: me chame de, e o seu nome. ", "I do not know what to call you yet. Say: call me, and your name. ", "Aún no sé cómo llamarte. Di: llámame, y tu nombre. ");
    s += tx("Tom: " + tom + ". ", "Tone: " + tom + ". ", "Tono: " + tom + ". ");
    if (f.length) s += tx("Temas que você mais explora: " + f.join(", ") + ". ", "Topics you explore most: " + f.join(", ") + ". ", "Temas que más exploras: " + f.join(", ") + ". ");
    if (p.ultimo) s += tx("Paramos em: " + p.ultimo.t + ". ", "We stopped at: " + p.ultimo.t + ". ", "Paramos en: " + p.ultimo.t + ". ");
    return s + tx("Tudo fica só neste aparelho.", "Everything stays on this device only.", "Todo queda solo en este dispositivo.");
  }
  function frasesDe(t) { return String(t).replace(/([.!?])\s+/g, "$1\u0001").split("\u0001").filter(function (x) { return x.length > 2; }); }
  function respondeApp(e, q, rs) {
    var texto = e.r;
    if (!e.c) { /* trecho longo: as frases que mais respondem à pergunta, na ordem original */
      var qt = toks(q).map(st), fs = frasesDe(texto), sc = fs.map(function (f, i) { var ft = toks(f).map(st), s = 0; qt.forEach(function (t) { if (ft.indexOf(t) >= 0) s++; }); return { i: i, s: s - i * 0.01 }; });
      var esc = sc.slice().sort(function (a, b) { return b.s - a.s; }).slice(0, 3).sort(function (a, b) { return a.i - b.i; }).map(function (x) { return fs[x.i]; });
      texto = esc.join(" ") || fs.slice(0, 3).join(" ");
      texto = tx("No " + e.app + ": ", "From " + e.app + ": ", "En " + e.app + ": ") + texto;
    }
    if (e.lg === "pt" && lg() !== "pt") texto = tx("", "(This part of the app is in Portuguese.) ", "(Esta parte de la app está en portugués.) ") + texto;
    anota(e.t.replace(/ · \d+$/, ""), e.app);
    var botoes = [];
    if (e.tab) botoes.push([tx("Abrir " + e.app, "Open " + e.app, "Abrir " + e.app), function () { abreAba(e.tab); }]);
    var links = e.u && /^https:\/\//.test(e.u) ? [{ url: e.u, texto: "↗ " + tx("Abrir em nova aba", "Open in a new tab", "Abrir en nueva pestaña") }] : [];
    if (!e.c) botoes.push(["➕ " + tx("Mais", "More", "Más"), function () { envia(tx("mais", "more", "más")); }]);
    var rel = []; rs.slice(1, 8).forEach(function (r) { var d = docDe(r); var t = d.t.replace(/ · \d+$/, ""); if (r.s > rs[0].s * 0.5 && rel.indexOf(t) < 0 && t !== e.t.replace(/ · \d+$/, "") && rel.length < 3) rel.push(t); });
    rel.forEach(function (t) { botoes.push([t, function () { envia(t); }]); });
    var fsAll = frasesDe(e.r), usadas = [];
    if (e.c) fsAll.forEach(function (_, i) { usadas.push(i); });
    else { var nq = toks(q).map(st); fsAll.forEach(function (f, i) { var ft = toks(f).map(st), n0 = 0; nq.forEach(function (t) { if (ft.indexOf(t) >= 0) n0++; }); if (texto.indexOf(f) >= 0) usadas.push(i); }); }
    diz(personaliza(texto), links, botoes, e.app);
    CTX = { d: e, fs: fsAll, usadas: usadas, rs: rs, n: chatN(), ts: Date.now() };
  }
  function recusa(q, rs) {
    var perto = []; rs.slice(0, 6).forEach(function (r) { var t = docDe(r).t.replace(/ · \d+$/, ""); if (perto.indexOf(t) < 0 && perto.length < 3) perto.push(t); });
    var t = V("recusa", [
      ["Isso não está no conteúdo do Conhecimento Solar nem nos apps que ele guarda, então não vou inventar.", "That is not in the content of Conhecimento Solar or in the apps it holds, so I will not make it up.", "Eso no está en el contenido de Conhecimento Solar ni en las apps que guarda, así que no voy a inventarlo."],
      ["Aí eu não tenho base nenhuma. Prefiro admitir do que inventar uma resposta.", "I have no basis for that. I would rather admit it than invent an answer.", "Ahí no tengo ninguna base. Prefiero admitirlo antes que inventar una respuesta."],
      ["Esse assunto está fora do que o Portal estuda, e eu só falo do que tem fonte.", "That subject is outside what the Portal studies, and I only speak of what has a source.", "Ese tema está fuera de lo que estudia el Portal, y solo hablo de lo que tiene fuente."],
      ["Não achei isso nas lições nem nos apps. Melhor dizer que não sei do que chutar.", "I did not find that in the lessons or the apps. Better to say I do not know than to guess.", "No encontré eso en las lecciones ni en las apps. Mejor decir que no sé que adivinar."],
      ["Sobre isso não tenho nada confiável aqui dentro.", "I have nothing reliable on that in here.", "Sobre eso no tengo nada confiable aquí dentro."]]);
    if (perto.length) t += " " + tx("O mais próximo que eu tenho:", "The closest I have:", "Lo más cercano que tengo:") + " " + perto.join("; ") + ".";
    var bt = perto.map(function (x) { return [x, function () { envia(x); }]; });
    bt.push(["🌐 " + tx("Buscar na Wikipédia (internet)", "Search Wikipedia (internet)", "Buscar en Wikipedia (internet)"), function () { pular = 1; envia(q); }]);
    diz(t, null, bt, null, true);
    CTX = null;
  }
  /* ---------------- contexto, intenções do app e variação (MSVISITANTE / t185) ---------------- */
  var CTX = null, RODIZIO = {};
  function chatN() { var c = D.getElementById("conversa"); return c ? c.children.length : -1; }
  function ctxApp() { return CTX && CTX.d && Date.now() - CTX.ts < 15 * 60000 && chatN() === CTX.n ? CTX : null; }
  function V(chave, lista) { /* escolhe uma variante sem repetir a anterior; lista = [[pt,en,es],...] */
    var u = RODIZIO[chave], i = 0; if (lista.length > 1) { do { i = Math.floor(Math.random() * lista.length); } while (i === u); } RODIZIO[chave] = i;
    var x = lista[i]; return tx(x[0], x[1], x[2]);
  }
  function guiaNome() { try { if (W.MSVisitante) return W.MSVisitante.guia(); } catch (e) {} return "Águia Primordial"; }
  function eco(q) { try { if (MS() && MS().eco) MS().eco(q); } catch (e) {} }
  function ultimoTema() { try { var c = JSON.parse((LS && LS.getItem("ms-sol-v1")) || "null"); return c && typeof c.ultimoTema === "string" ? c.ultimoTema.slice(0, 90) : ""; } catch (e) { return ""; } }
  var IN = {
    quem: /^(?:quem e (?:voce|vc|tu)|quem es (?:voce|tu)|qual (?:e )?(?:o )?seu nome|como (?:voce )?se chama|voce e (?:um |uma )?(?:ia|robo|bot|inteligencia artificial|pessoa|humano|humana|real)|who are you|what are you|what is your name|are you (?:an? )?(?:ai|bot|robot|human|real)|quien eres|que eres|como te llamas|eres (?:una? )?(?:ia|robot|bot|humano|humana))$/,
    faz: /^(?:o que (?:voce|vc) (?:faz|sabe|pode fazer)|o que (?:eu )?posso fazer(?: aqui)?|como (?:voce )?(?:pode|podes) (?:me )?ajudar|o que (?:tem|ha) (?:aqui|no app|no portal)|para que serve(?: o app| isso| aqui| o portal)?|pra que serve(?: o app| isso| aqui)?|como (?:eu )?(?:uso|usar|funciona)(?: o app| o portal| isso| aqui)?|como funciona o (?:app|portal|conhecimento solar)|what can you do|what can i do(?: here)?|how (?:do i use|does (?:this|it|the app) work)|what is this(?: app)?|que puedes hacer|que puedo hacer(?: aqui)?|para que sirve(?: esto| la app)?|como funciona (?:la app|esto)|como se usa)$/,
    comecar: /^(?:por onde (?:eu )?(?:comeco|comecar|devo comecar)|onde (?:eu )?(?:comeco|comecar|devo comecar)|me (?:recomende|recomenda|sugira|sugere|indique)(?: algo| um tema| uma licao| alguma coisa)?|(?:o que|qual) (?:voce )?(?:recomenda|sugere|indica)|(?:uma )?sugestao|(?:o que|qual licao) (?:eu )?(?:devo|posso) (?:ler|ouvir|estudar|ver)(?: primeiro)?|where (?:do i|should i) start|what should i (?:read|listen to|study)|recommend (?:me )?something|suggest (?:me )?something|any suggestions?|por donde (?:empiezo|comienzo)|recomiendame algo|sugiereme algo|que me recomiendas)$/,
    gratis: /^(?:(?:o app |isso |o portal )?e (?:de graca|gratis|gratuito)|(?:tem|existe) (?:algum )?(?:custo|cobranca|preco)|quanto custa|precisa pagar|e pago|is (?:it|this|the app) (?:free|paid)|how much (?:does it cost|is it)|does it cost anything|es (?:gratis|gratuito|de pago)|cuanto cuesta|hay que pagar)$/,
    dados: /^(?:(?:voces |o app )?(?:guarda|guardam|coleta|coletam) (?:meus )?dados|meus dados (?:estao|ficam) (?:seguros|salvos)|e seguro|privacidade|do you (?:store|collect|keep) (?:my )?data|is it safe|privacy|guardas mis datos|es seguro|privacidad)$/
  };
  var FU = {
    mais: /^(?:e )?(?:me )?(?:fale|fala|conte|conta|diga|explique|explica|detalhe|aprofunde|continue|continua|prossiga|siga)(?: (?:me|mais|melhor|isso|disso|sobre isso|de novo|de outro jeito|com outras palavras|um pouco mais|mais um pouco))*$|^(?:mais|e depois|e entao|e agora|quero saber mais|saber mais|mais detalhes|tell me more|more|go on|say more|explain(?: it)?(?: better| more| again)?|more details|cuentame mas|dime mas|sigue|explica(?:lo)? mejor|mas detalles)$/,
    naoentendi: /^(?:nao entendi(?: nada)?|nao compreendi|nao ficou claro|como assim|pode repetir|repete|repita|i (?:do not|dont|did not|didnt) understand|what do you mean|no entendi|no comprendi|como asi|repite)$/,
    exemplo: /^(?:(?:me )?(?:de|da) (?:um )?exemplo|(?:um )?exemplo|give (?:me )?an example|an example|example|dame un ejemplo|un ejemplo|ejemplo)$/
  };
  var PRON = /\b(?:ele|ela|eles|elas|isso|disso|dele|dela|deles|delas|nisso|nele|nela|esse|essa|him|her|it|this|that|they|them|its|eso|esto|ella|ellos|ello)\b/g;
  var PERGW = /^(?:e |and |y |o que|como|por que|porque|quando|onde|qual|quem|what|how|why|when|where|who|which|que |cual|quien|donde|cuando|por que)/;
  function ehSeguimento(qn, q) { return qn.split(" ").length <= 8 && qn.search(PRON) >= 0 && toks(q).length <= 3 && PERGW.test(qn); }
  function amostra(n, excluir) { /* n lições de temas diferentes, ao acaso */
    var out = [], gs = []; if (!KB) return out; for (var i = 0; i < KB.grupos.length; i++) gs.push(i);
    gs.sort(function () { return Math.random() - 0.5; });
    for (var j = 0; j < gs.length && out.length < n; j++) {
      var c = KB.licoes.filter(function (e) { return e.g === gs[j] && e.t !== excluir; });
      if (c.length) out.push(c[Math.floor(Math.random() * c.length)].t);
    }
    return out;
  }
  function chipsDe(lista) { return lista.map(function (t) { return [t, function () { envia(t); }]; }); }
  function intencao(k) {
    var g = guiaNome(), nL = KB ? KB.licoes.length : 0, nT = KB ? KB.grupos.length : 0, pf = perfil(), ult = pf.ultimo && pf.ultimo.t, bt = [], t;
    var cnt = nL ? tx(" das " + nL + " lições do Portal (" + nT + " temas)", " of the " + nL + " lessons of the Portal (" + nT + " themes)", " de las " + nL + " lecciones del Portal (" + nT + " temas)") : tx(" das lições do Portal", " of the Portal lessons", " de las lecciones del Portal");
    if (k === "quem") {
      t = V("quem", [
        ["Eu sou " + g + ", a voz do Conhecimento Solar. Não sou uma pessoa: sou um assistente que responde só com o que está nas lições e nos apps daqui, e que diz quando não sabe.", "I am " + g + ", the voice of Conhecimento Solar. I am not a person: I am an assistant that answers only from the lessons and apps in here, and says so when I do not know.", "Soy " + g + ", la voz de Conhecimento Solar. No soy una persona: soy un asistente que responde solo con lo que hay en las lecciones y apps de aquí, y dice cuando no sabe."],
        ["Sou " + g + ". Respondo aqui do seu aparelho, com as lições do Portal e sempre com selo de verdade e fonte. Só vou à internet quando você pedir.", "I am " + g + ". I answer from your device, with the Portal lessons and always with a truth seal and a source. I only go online when you ask.", "Soy " + g + ". Respondo desde tu dispositivo, con las lecciones del Portal y siempre con sello de verdad y fuente. Solo voy a internet cuando lo pides."]]);
      bt = [[tx("O que você faz?", "What can you do?", "¿Qué puedes hacer?"), function () { envia(tx("o que você faz?", "what can you do?", "¿qué puedes hacer?")); }]];
    } else if (k === "faz") {
      t = V("faz", [
        ["Eu abro e conto qualquer uma" + cnt + ", explico os apps da família Solar, faço um quiz, guio uma respiração e lembro onde você parou. Experimente: «Quem foi Hermes Trismegisto?»", "I open and tell any one" + cnt + ", explain the Solar family apps, run a quiz, guide a breathing pause and remember where you stopped. Try: «Who was Hermes Trismegistus?»", "Abro y cuento cualquiera" + cnt + ", explico las apps de la familia Solar, hago un quiz, guío una respiración y recuerdo dónde te quedaste. Prueba: «¿Quién fue Hermes Trismegisto?»"],
        ["Aqui você pode perguntar sobre história, fé, ciência e consciência" + cnt + ". Também explico os apps (Radar Águia Solar, Águia Primordial English, Homem Cinza, Solara GPS), conduzo um quiz e retomo de onde parou.", "Here you can ask about history, faith, science and consciousness" + cnt + ". I also explain the apps (Radar Águia Solar, Águia Primordial English, Homem Cinza, Solara GPS), run a quiz and resume where you stopped.", "Aquí puedes preguntar sobre historia, fe, ciencia y conciencia" + cnt + ". También explico las apps (Radar Águia Solar, Águia Primordial English, Homem Cinza, Solara GPS), conduzco un quiz y retomo donde te quedaste."]]);
      bt = [[tx("📚 Ver temas", "📚 See themes", "📚 Ver temas"), function () { envia(tx("temas", "themes", "temas")); }], [tx("🎲 Surpreenda-me", "🎲 Surprise me", "🎲 Sorpréndeme"), function () { envia(tx("surpreenda-me", "surprise me", "sorpréndeme")); }], [tx("🧠 Quiz", "🧠 Quiz", "🧠 Quiz"), function () { envia("quiz"); }]];
      if (ult) bt.push([tx("▶ Continuar de onde parei", "▶ Continue where I stopped", "▶ Continuar donde me quedé"), function () { envia(tx("continuar de onde parei", "continue where i stopped", "continuar donde lo deje")); }]);
    } else if (k === "comecar") {
      var am = amostra(3, ult), lista = (ult ? [ult] : []).concat(am).slice(0, 3);
      t = ult ? V("com1", [["Você parou em «" + ult + "». Quer continuar daí ou abrir algo novo?", "You stopped at «" + ult + "». Continue from there or open something new?", "Te quedaste en «" + ult + "». ¿Seguimos desde ahí o abrimos algo nuevo?"], ["Dá para retomar «" + ult + "», ou provar um tema diferente. Escolha:", "You can resume «" + ult + "», or try a different theme. Choose:", "Puedes retomar «" + ult + "», o probar un tema distinto. Elige:"]])
        : V("com2", [["Um bom começo: toque em uma destas lições. Se preferir, diga «surpreenda-me» e eu escolho por você.", "A good start: tap one of these lessons. Or say «surprise me» and I will pick for you.", "Un buen comienzo: toca una de estas lecciones. O di «sorpréndeme» y elijo por ti."], ["Sem pressa. Estas três abrem caminhos bem diferentes; escolha a que chamar mais a sua atenção:", "No rush. These three open very different paths; pick the one that calls you most:", "Sin prisa. Estas tres abren caminos muy distintos; elige la que más te llame:"]]);
      bt = chipsDe(lista);
    } else if (k === "gratis") {
      t = V("gratis", [["O acesso ao Conhecimento Solar é gratuito e não pede cadastro. Quem quiser pode apoiar o projeto de forma voluntária, sem nenhuma obrigação.", "Access to Conhecimento Solar is free and needs no sign-up. Anyone who wishes can support the project voluntarily, with no obligation.", "El acceso a Conhecimento Solar es gratuito y no pide registro. Quien quiera puede apoyar el proyecto de forma voluntaria, sin ninguna obligación."], ["Pode usar à vontade: é gratuito e sem cadastro. Apoiar o projeto é opcional.", "Use it freely: it is free and needs no sign-up. Supporting the project is optional.", "Úsalo con libertad: es gratuito y sin registro. Apoyar el proyecto es opcional."]]);
    } else {
      t = V("dados", [["O seu nome, as conversas e o que você explora ficam só neste aparelho. O contador de acessos é anônimo, sem dados pessoais. Para apagar, diga «esquecer tudo sobre mim».", "Your name, conversations and what you explore stay on this device only. The visit counter is anonymous, with no personal data. To erase, say «forget everything about me».", "Tu nombre, las conversaciones y lo que exploras quedan solo en este dispositivo. El contador de visitas es anónimo, sin datos personales. Para borrar, di «olvida todo sobre mí»."]]);
    }
    CTX = null; return diz(t, null, bt);
  }
  function respDoc(ca, texto, botoes) {
    var ok = diz(personaliza(texto), null, botoes, ca.d.app); ca.n = chatN(); ca.ts = Date.now(); return ok;
  }
  function proximas(ca, n) { var out = []; for (var i = 0; i < ca.fs.length && out.length < n; i++) if (ca.usadas.indexOf(i) < 0) out.push(i); return out; }
  function maisApp(ca) {
    var ix = proximas(ca, 3), bt = [];
    if (!ix.length) {
      var rel = []; (ca.rs || []).slice(1, 6).forEach(function (r) { var t = docDe(r).t.replace(/ · \d+$/, ""); if (rel.indexOf(t) < 0 && rel.length < 3) rel.push(t); });
      bt = chipsDe(rel);
      return respDoc(ca, tx("Esse trecho de " + ca.d.app + " termina por aqui. Se quiser ver o app inteiro, é só abri-lo" + (rel.length ? ", ou seguir por um destes pontos:" : "."), "That part of " + ca.d.app + " ends here. You can open the app itself" + (rel.length ? ", or follow one of these points:" : "."), "Ese tramo de " + ca.d.app + " termina aquí. Puedes abrir la app" + (rel.length ? ", o seguir por uno de estos puntos:" : ".")), bt);
    }
    ix.forEach(function (i) { ca.usadas.push(i); });
    var pre = V("maisp", [["", "", ""], ["Continuando: ", "Continuing: ", "Sigo: "], ["Mais um pouco: ", "A little more: ", "Un poco más: "]]);
    if (proximas(ca, 1).length) bt.push(["➕ " + tx("Mais", "More", "Más"), function () { envia(tx("mais", "more", "más")); }]);
    return respDoc(ca, pre + ix.map(function (i) { return ca.fs[i]; }).join(" "), bt);
  }
  function simplesApp(ca) {
    var f = ca.fs.slice().sort(function (a, b) { return a.length - b.length; }).filter(function (x) { return x.length > 25; })[0] || ca.fs[0] || "";
    var bt = [["➕ " + tx("Mais detalhes", "More details", "Más detalles"), function () { envia(tx("mais", "more", "más")); }], [tx("Dar um exemplo", "Give an example", "Dar un ejemplo"), function () { envia(tx("exemplo", "example", "ejemplo")); }]];
    return respDoc(ca, V("simples", [["Sem problema. Em uma frase, sobre " + ca.d.app + ": " + f, "No problem. In one sentence, about " + ca.d.app + ": " + f, "Sin problema. En una frase, sobre " + ca.d.app + ": " + f], ["Vamos mais devagar. O essencial de " + ca.d.app + " é isto: " + f, "Let us go slower. The essence of " + ca.d.app + " is this: " + f, "Vamos más despacio. Lo esencial de " + ca.d.app + " es esto: " + f]]), bt);
  }
  function exemploApp(ca) {
    var cand = proximas(ca, 99).filter(function (i) { return /\d|exemplo|example|ejemplo|por exemplo|ex\./i.test(ca.fs[i]); })[0];
    if (cand == null) cand = proximas(ca, 1)[0];
    if (cand == null) return respDoc(ca, tx("Não tenho um exemplo prático a mais sobre isso no que está guardado. Posso abrir o app ou mostrar pontos próximos.", "I have no further practical example on this in what is stored. I can open the app or show nearby points.", "No tengo un ejemplo práctico más sobre esto en lo guardado. Puedo abrir la app o mostrar puntos cercanos."), []);
    ca.usadas.push(cand);
    return respDoc(ca, tx("Um exemplo que está no conteúdo: ", "An example from the content: ", "Un ejemplo del contenido: ") + ca.fs[cand], []);
  }
  function seguimento(q, qn, ca) { /* pergunta curta com "ele/isso/dele…": usa o assunto de antes */
    var base = q.replace(PRON, " ").replace(/\s+/g, " ").trim();
    if (ca) {
      var qt = toks(base).map(st), sc = ca.fs.map(function (f, i) { var ft = toks(f).map(st), n = 0; qt.forEach(function (t) { if (ft.indexOf(t) >= 0) n++; }); return { i: i, n: n }; }).sort(function (a, b) { return b.n - a.n || a.i - b.i; });
      var pick = sc.filter(function (x) { return x.n > 0; }).slice(0, 3).map(function (x) { return x.i; }).sort(function (a, b) { return a - b; });
      eco(q);
      if (!pick.length) { pick = proximas(ca, 2); if (!pick.length) pick = [0]; return respDoc(ca, tx("Sobre isso, o que tenho de " + ca.d.app + " é: ", "On that, what I have from " + ca.d.app + " is: ", "Sobre eso, lo que tengo de " + ca.d.app + " es: ") + pick.map(function (i) { return ca.fs[i]; }).join(" "), []); }
      pick.forEach(function (i) { if (ca.usadas.indexOf(i) < 0) ca.usadas.push(i); });
      return respDoc(ca, pick.map(function (i) { return ca.fs[i]; }).join(" "), []);
    }
    var ut = licaoCtx();
    if (ut) { var novo = (base + " " + ut).trim(); var rs = busca(novo), top = rs[0]; if (top && !fraco(top, novo) && top.d.k === "l") { var e = docDe(top); if (nz(e.t) === nz(ut)) return legado("fale mais", q); var id = W.MSX && MSX.id ? MSX.id(e.t) : null; if (id && MS() && MS().abrirPorId) { eco(q); anota(e.t, KB.grupos[e.g]); MS().abrirPorId(id); return true; } } }
    eco(q); return esclarece();
  }
  function iaLigada() { try { return !!(W.IASOL && IASOL.camada && IASOL.camada() !== "c" && IASOL.config && IASOL.config().ligada); } catch (e) { return false; } }
  function licaoCtx() { try { return W.SOL && SOL.licaoAtual && SOL.licaoAtual() ? ultimoTema() : ""; } catch (e) { return ""; } }
  function legado(cmd, q) { try { if (MS() && MS().perguntar) { CTX = null; MS().perguntar(cmd, q); return true; } } catch (e) {} return false; }
  function esclarece() {
    CTX = null;
    return diz(V("esclarece", [["Não sei bem a que você se refere. Me diga o tema, ou escolha um destes:", "I am not sure what you are referring to. Tell me the topic, or pick one of these:", "No sé bien a qué te refieres. Dime el tema, o elige uno de estos:"], ["Sobre qual assunto? Fale o tema com as suas palavras, ou toque em um destes:", "About which subject? Say the topic in your own words, or tap one of these:", "¿Sobre qué tema? Dilo con tus palabras, o toca uno de estos:"]]), null, chipsDe(amostra(3, "")));
  }
  function envia(t) { try { if (MS() && MS().enviar) MS().enviar(t); } catch (e) {} }
  function abreAba(tab) {
    var f = { "#rede": "f-rede", "#radar": "f-radar", "#aguia-english": "f-eng", "#podcast": "f-podcast", "#aguia-solar-som": "f-som", "#oraculo": "f-oraculo" }[tab];
    var b = f && D.querySelector('.abas [data-folha="' + f + '"]');
    if (b) { b.click(); return; }
    try { location.hash = tab; W.dispatchEvent(new HashChangeEvent("hashchange")); } catch (e) { location.hash = tab; }
  }
  function abreFolha(id) {
    var b = D.querySelector('.abas [data-folha="' + id + '"]');
    if (b) b.click();
    else { var f = D.getElementById(id); if (f) f.hidden = false; }
  }
  /* mostra a resposta na conversa (texto puro) e fala com a voz do app */
  var ULTIMA = null;
  function diz(t, links, botoes, area, recusou) {
    var m = MS(); if (!m || !m.render) return false;
    var li = null; try { li = m.render(t, links || []); } catch (e) {}
    if (li && li.nodeType === 1) {
      li.classList.add("sol1-msg"); if (recusou) li.classList.add("sol1-recusa");
      if (botoes && botoes.length) { var c = el("div", "chips sol1-chips"); botoes.forEach(function (b) { var x = el("button", "chip", b[0]); x.type = "button"; x.addEventListener("click", b[1]); c.appendChild(x); }); li.appendChild(c); }
    }
    ULTIMA = { t: t, area: area || "", recusa: !!recusou, ts: Date.now() };
    estado("pensando"); try { m.falar(t); } catch (e) {}
    return true;
  }

  /* ---------------- som: volume da voz e da música, abaixar a música quando o Sol fala ---------------- */
  var SOM = (function () { var s = lsg(KV) || {}; return { voz: clamp(s.voz == null ? 1 : s.voz, 0, 1.5), musica: clamp(s.musica == null ? 1 : s.musica, 0, 1), duck: s.duck !== false }; })();
  function salvaSom() { lss(KV, SOM); aplicaVolumes(); }
  var ctx = null, anal = null, buf = null, ganhoVoz = null, ROT = (typeof WeakMap === "function") ? new WeakMap() : null, VIVOS = [];
  function ehMusica(a) { var s = String(a.currentSrc || a.src || ""); return /intro-(rock|epica)|musica|trilha|ambiente|\/music\//i.test(s) || a.dataset && a.dataset.sol1 === "musica"; }
  function ehVoz(a) { if (!a || a.tagName !== "AUDIO") return false; return !ehMusica(a); }
  function mesmaOrigem(a) { try { return new URL(a.currentSrc || a.src, location.href).origin === location.origin; } catch (e) { return false; } }
  function garanteCtx() { try { if (!ctx) { var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null; ctx = new AC(); anal = ctx.createAnalyser(); anal.fftSize = 256; anal.smoothingTimeConstant = 0.72; buf = new Uint8Array(anal.frequencyBinCount); ganhoVoz = ctx.createGain(); ganhoVoz.connect(anal); anal.connect(ctx.destination); } if (ctx.state === "suspended") ctx.resume().catch(function () {}); } catch (e) { ctx = null; } return ctx; }
  ["pointerdown", "keydown", "touchend"].forEach(function (ev) { D.addEventListener(ev, function () { garanteCtx(); }, { capture: true, passive: true }); });
  function roteia(a) { /* liga o áudio da voz ao analisador (barras reais). Só mesma origem e só com o contexto rodando: senão o som sumiria. */
    if (!ROT || ROT.has(a) || !mesmaOrigem(a)) return false; var c = garanteCtx(); if (!c || c.state !== "running") return false;
    try { var src = c.createMediaElementSource(a); src.connect(ganhoVoz); ROT.set(a, src); a.volume = 1; return true; } catch (e) { ROT.set(a, null); return false; }
  }
  function aplicaVolume(a) { try { if (ehMusica(a)) { a.volume = clamp(SOM.musica * (SOM.duck && falandoAgora() ? 0.35 : 1), 0, 1); } else if (ROT && ROT.get(a)) { a.volume = 1; } else { a.volume = clamp(SOM.voz, 0, 1); } } catch (e) {} }
  function aplicaVolumes() { if (ganhoVoz) ganhoVoz.gain.value = SOM.voz; VIVOS = VIVOS.filter(function (a) { return a && !a.ended; }); VIVOS.forEach(aplicaVolume); }
  var playOrig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    try { if (this.tagName === "AUDIO") { if (VIVOS.indexOf(this) < 0) VIVOS.push(this); if (ehVoz(this)) { roteia(this); vozAtiva(this); } aplicaVolume(this); } } catch (e) {}
    return playOrig.apply(this, arguments);
  };
  var vozEl = null;
  function vozAtiva(a) { vozEl = a; if (!a.__sol1) { a.__sol1 = 1; a.addEventListener("playing", function () { estado("falando"); aplicaVolumes(); }); ["pause", "ended", "error"].forEach(function (ev) { a.addEventListener(ev, function () { setTimeout(function () { if (!falandoAgora()) { estado("pronto"); aplicaVolumes(); } }, 120); }); }); } }
  /* voz do aparelho: volume e nível simulado pelas fronteiras de palavra */
  var tts = { on: false, pulso: 0 };
  try { if (W.speechSynthesis && speechSynthesis.speak) { var spk = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = function (u) { try { u.volume = clamp(SOM.voz, 0, 1); u.addEventListener("start", function () { tts.on = true; estado("falando"); aplicaVolumes(); }); u.addEventListener("boundary", function () { tts.pulso = 1; }); var fim = function () { tts.on = false; setTimeout(function () { if (!falandoAgora()) { estado("pronto"); aplicaVolumes(); } }, 120); }; u.addEventListener("end", fim); u.addEventListener("error", fim); } catch (e) {} return spk(u); }; } } catch (e) {}
  function falandoAgora() { return tts.on || !!(vozEl && !vozEl.paused && !vozEl.ended) || D.body.classList.contains("falando"); }
  /* o Sol antigo pedia o próprio analisador para cada áudio: agora todos passam pelo mesmo (um só por elemento) */
  (function liga() { if (W.SOL && W.SOL.cmd) { W.SOL.ligaAnalyser = function (a) { try { if (a && a.tagName === "AUDIO") { roteia(a); vozAtiva(a); aplicaVolume(a); } } catch (e) {} }; } else setTimeout(liga, 400); })();

  /* ---------------- estado (pronto / ouvindo / pensando / falando) ---------------- */
  var EST = "pronto", rotEst = null;
  var NOMES_EST = { pronto: ["PRONTO", "READY", "LISTO"], ouvindo: ["OUVINDO", "LISTENING", "ESCUCHANDO"], pensando: ["PENSANDO", "THINKING", "PENSANDO"], falando: ["FALANDO", "SPEAKING", "HABLANDO"] };
  function estado(s) { if (s === "pensando" && EST === "falando") return; EST = s; D.documentElement.setAttribute("data-sol1", s); if (rotEst) { var n = NOMES_EST[s] || NOMES_EST.pronto; rotEst.textContent = n[lg() === "en" ? 1 : lg() === "es" ? 2 : 0]; }
    if (s === "pensando") setTimeout(function () { if (EST === "pensando" && !falandoAgora()) estado("pronto"); }, 4000); }

  /* ---------------- visual: anel de voz, barras radiais, HUD e partículas (canvas) ---------------- */
  var cv = null, cx = null, sol = null, raf = 0, nivel = 0, vis = true, QUAL = 2, fpsT = 0, fpsN = 0, baixo = 0, PART = [], tw = 0, dpr = 1;
  var Q = lsg(KQ) || {}; var modoQ = /^(auto|alta|leve)$/.test(Q.modo) ? Q.modo : "auto";
  function montaVisual() {
    sol = D.getElementById("sol"); var palco = sol && sol.parentNode; if (!palco || D.getElementById("sol1-viz")) return;
    cv = el("canvas", "sol1-viz"); cv.id = "sol1-viz"; cv.setAttribute("aria-hidden", "true"); palco.insertBefore(cv, sol);
    rotEst = el("span", "sol1-estado"); rotEst.id = "sol1-estado"; rotEst.setAttribute("aria-hidden", "true"); palco.appendChild(rotEst); estado(EST);
    var bt = el("button", "sol1-bt"); bt.type = "button"; bt.id = "sol1-bt";
    bt.appendChild(el("span", "sol1-bt-ic", "☰"));
    bt.appendChild(el("span", "sol1-bt-txt", tx("Menu", "Menu", "Menú")));
    bt.setAttribute("aria-label", tx("Menu: destaques, temas, volume e comandos", "Menu: featured apps, themes, volume and commands", "Menú: destacados, temas, volumen y comandos"));
    bt.title = "Ctrl+K";
    bt.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); abrePainel(""); });
    var col = D.getElementById("ms-col-esq");
    if (col) col.appendChild(bt); else palco.appendChild(bt);
    cx = cv.getContext("2d"); tamanho(); W.addEventListener("resize", tamanho);
    if ("ResizeObserver" in W) { var rt = 0; new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(tamanho, 60); }).observe(sol); } else setInterval(tamanho, 1500);
    if ("IntersectionObserver" in W) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis) laco(); }).observe(sol);
    D.addEventListener("visibilitychange", function () { if (!D.hidden) laco(); });
    QUAL = modoQ === "leve" ? 0 : modoQ === "alta" ? 2 : (RM ? 0 : ((navigator.hardwareConcurrency || 4) <= 4 ? 1 : 2));
    pushToTalk(); laco();
  }
  function tamanho() { if (!cv || !sol) return; var r = sol.getBoundingClientRect(), s = Math.round(Math.max(r.width, 60) * 2.1); dpr = Math.min(QUAL >= 2 ? 2 : 1.5, W.devicePixelRatio || 1); cv.width = s * dpr; cv.height = s * dpr; cv.style.width = s + "px"; cv.style.height = s + "px";
    cv.style.left = (sol.offsetLeft + sol.offsetWidth / 2 - s / 2) + "px"; cv.style.top = (sol.offsetTop + sol.offsetHeight / 2 - s / 2) + "px";
    if (rotEst) { rotEst.style.left = (sol.offsetLeft + sol.offsetWidth + 14) + "px"; rotEst.style.top = (sol.offsetTop + sol.offsetHeight / 2 - 5) + "px"; }
    PART = []; var n = QUAL === 2 ? 46 : QUAL === 1 ? 20 : 0; for (var i = 0; i < n; i++) PART.push({ a: Math.random() * 6.283, r: 0.56 + Math.random() * 0.4, v: (0.0007 + Math.random() * 0.0022) * (Math.random() < 0.5 ? -1 : 1), z: 0.4 + Math.random() * 1.2 }); }
  var BIN = null;
  function mede() { /* nível 0..1 e bandas para as barras */
    var alvo = 0, n = QUAL === 2 ? 72 : QUAL === 1 ? 48 : 32; if (!BIN || BIN.length !== n) BIN = new Float32Array(n);
    var real = anal && vozEl && !vozEl.paused && ROT && ROT.get(vozEl);
    if (real) { anal.getByteFrequencyData(buf); var s = 0; for (var k = 2; k < 48; k++) s += buf[k]; alvo = Math.min(1, s / 46 / 150);
      for (var i = 0; i < n; i++) { var m = i < n / 2 ? i : n - 1 - i, bi = 2 + Math.floor(m / (n / 2) * 60); BIN[i] = BIN[i] * 0.55 + (buf[bi] / 255) * 0.45; } }
    else if (falandoAgora()) { tts.pulso *= 0.9; var t = Date.now() / 1000; alvo = 0.32 + 0.22 * Math.abs(Math.sin(t * 7.3)) * (0.6 + 0.4 * Math.sin(t * 2.1)) + tts.pulso * 0.25;
      for (var j = 0; j < n; j++) { var x = Math.abs(Math.sin(j * 0.61 + t * 5.2)) * Math.abs(Math.cos(j * 0.23 - t * 3.1)); BIN[j] = BIN[j] * 0.6 + x * alvo * 0.4 * 1.6; } }
    else { for (var z = 0; z < n; z++) BIN[z] *= 0.86; }
    nivel = nivel * 0.8 + alvo * 0.2; return n;
  }
  function laco() {
    cancelAnimationFrame(raf); if (!cx || !vis || D.hidden) return;
    var ult = 0;
    (function q(ts) {
      if (!vis || D.hidden) return; raf = requestAnimationFrame(q);
      var ativo = EST !== "pronto" || falandoAgora() || nivel > 0.02, min = ativo ? (QUAL === 0 ? 33 : 0) : (QUAL === 2 ? 33 : 66);
      if (ts - ult < min) return; var dt = ts - ult; ult = ts;
      if (modoQ === "auto" && ativo && dt < 500) { fpsT += dt; fpsN++; if (fpsT > 2500) { var f = 1000 / (fpsT / fpsN); if (f < 38 && QUAL > 0) { baixo++; if (baixo >= 2) { QUAL--; baixo = 0; tamanho(); } } else baixo = 0; fpsT = 0; fpsN = 0; W.__sol1fps = Math.round(f); } }
      desenha(ts);
    })(performance.now());
  }
  function desenha(ts) {
    var n = mede(), W2 = cv.width, H = cv.height, c = W2 / 2, R = W2 / 2.1 / 2; cx.clearRect(0, 0, W2, H);
    var fal = falandoAgora(), ouv = EST === "ouvindo" || D.body.classList.contains("ouvindo"), pens = EST === "pensando";
    var cor = ouv ? "120,220,255" : "255,206,110", rot = RM ? 0 : ts / 1000;
    if (sol) { sol.style.setProperty("--sol1-n", nivel.toFixed(3)); }
    /* halo da coroa */
    var g = cx.createRadialGradient(c, c, R * 0.9, c, c, R * (1.5 + nivel * 0.35)); g.addColorStop(0, "rgba(255,190,80," + (0.16 + nivel * 0.42) + ")"); g.addColorStop(1, "rgba(255,140,40,0)"); cx.fillStyle = g; cx.beginPath(); cx.arc(c, c, R * 1.9, 0, 6.283); cx.fill();
    /* anéis HUD */
    cx.lineWidth = 1 * dpr; cx.strokeStyle = "rgba(" + cor + ",0.22)"; cx.beginPath(); cx.arc(c, c, R * 1.13, 0, 6.283); cx.stroke();
    if (QUAL > 0) { cx.save(); cx.translate(c, c); cx.rotate(rot * 0.12); cx.strokeStyle = "rgba(" + cor + ",0.38)"; cx.lineWidth = 1.6 * dpr; for (var a = 0; a < 3; a++) { cx.beginPath(); cx.arc(0, 0, R * 1.62, a * 2.094, a * 2.094 + 1.1); cx.stroke(); } cx.rotate(-rot * 0.3); cx.strokeStyle = "rgba(" + cor + ",0.18)"; for (var t2 = 0; t2 < 60; t2++) { var aa = t2 * 0.1047, l = t2 % 5 ? 0.03 : 0.07; cx.beginPath(); cx.moveTo(Math.cos(aa) * R * 1.7, Math.sin(aa) * R * 1.7); cx.lineTo(Math.cos(aa) * R * (1.7 + l), Math.sin(aa) * R * (1.7 + l)); cx.stroke(); } cx.restore(); }
    if (pens && !RM) { cx.save(); cx.translate(c, c); cx.rotate(rot * 2.4); cx.strokeStyle = "rgba(160,220,255,.75)"; cx.lineWidth = 2.4 * dpr; cx.beginPath(); cx.arc(0, 0, R * 1.2, 0, 1.4); cx.stroke(); cx.restore(); }
    /* barras radiais da voz + anel equalizador */
    if (fal || nivel > 0.02 || ouv) {
      cx.save(); cx.translate(c, c); var base = R * 1.16, maxL = R * 0.6;
      for (var i = 0; i < n; i++) { var v = ouv && !fal ? 0.15 + 0.12 * Math.abs(Math.sin(ts / 300 + i * 0.4)) : BIN[i], ang = i / n * 6.283 - 1.5708, L = 2 * dpr + v * maxL;
        cx.strokeStyle = "rgba(" + cor + "," + (0.35 + v * 0.65).toFixed(2) + ")"; cx.lineWidth = (QUAL === 2 ? 2.4 : 3) * dpr; cx.lineCap = "round";
        cx.beginPath(); cx.moveTo(Math.cos(ang) * base, Math.sin(ang) * base); cx.lineTo(Math.cos(ang) * (base + L), Math.sin(ang) * (base + L)); cx.stroke(); }
      cx.beginPath(); for (var k = 0; k <= n; k++) { var kk = k % n, an = kk / n * 6.283 - 1.5708, rr = base - 3 * dpr - BIN[kk] * R * 0.08; var px = Math.cos(an) * rr, py = Math.sin(an) * rr; if (k) cx.lineTo(px, py); else cx.moveTo(px, py); }
      cx.closePath(); cx.strokeStyle = "rgba(255,240,200," + (0.25 + nivel * 0.6).toFixed(2) + ")"; cx.lineWidth = 1.4 * dpr; cx.shadowColor = "rgba(255,190,80,.9)"; cx.shadowBlur = QUAL === 2 ? 12 * dpr : 0; cx.stroke(); cx.restore();
    }
    /* partículas em órbita */
    if (PART.length && !RM) { cx.fillStyle = "rgba(255,220,150,.8)"; PART.forEach(function (p) { p.a += p.v * (1 + nivel * 5); var rr = R * (1.2 + p.r) , x = c + Math.cos(p.a) * rr, y = c + Math.sin(p.a) * rr * 0.96; cx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(p.a * 3)); cx.beginPath(); cx.arc(x, y, p.z * dpr * (1 + nivel), 0, 6.283); cx.fill(); }); cx.globalAlpha = 1; }
  }
  /* segurar o Sol = falar (push-to-talk); tocar no Sol enquanto ele fala = interromper */
  var SR = W.SpeechRecognition || W.webkitSpeechRecognition;
  function pushToTalk() {
    if (!sol) return; var t = 0, rec = null, segurou = false, txt = "";
    sol.addEventListener("pointerdown", function (ev) {
      if (falandoAgora()) { try { MS().parar(); } catch (e) {} try { speechSynthesis.cancel(); } catch (e) {} estado("pronto"); segurou = true; return; }
      segurou = false; clearTimeout(t); if (!SR) return;
      t = setTimeout(function () { segurou = true; txt = ""; try { rec = new SR(); rec.lang = { pt: "pt-BR", en: "en-US", es: "es-ES" }[lg()]; rec.interimResults = true; rec.continuous = true;
        rec.onresult = function (e) { var s = ""; for (var k = 0; k < e.results.length; k++) s += e.results[k][0].transcript; txt = s; var i = D.getElementById("texto"); if (i) i.value = s; };
        rec.onerror = function () { estado("pronto"); }; rec.onend = function () { estado("pronto"); var i = D.getElementById("texto"); if (i) i.value = ""; if (txt.trim()) envia(txt.trim()); rec = null; };
        rec.start(); estado("ouvindo"); if (navigator.vibrate) navigator.vibrate(18); } catch (e) { rec = null; } }, 450);
    });
    function solta() { clearTimeout(t); if (rec) { try { rec.stop(); } catch (e) {} } }
    sol.addEventListener("pointerup", solta); sol.addEventListener("pointercancel", solta); sol.addEventListener("pointerleave", solta);
    sol.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    sol.addEventListener("click", function (ev) { if (segurou) { ev.stopImmediatePropagation(); ev.preventDefault(); segurou = false; } }, true);
    D.addEventListener("keydown", function (e) { if (e.key === "Escape" && falandoAgora()) { try { MS().parar(); } catch (x) {} try { speechSynthesis.cancel(); } catch (x) {} } });
  }

  /* ---------------- painel: comandos (paleta), som, perfil, visual ---------------- */
  var PAINEL = null;
  function comandos() {
    return [
      ["☀️", tx("Temas", "Themes", "Temas"), function () { abreFolha("f-temas"); }],
      ["🌐", tx("Rede de App Portal Solar", "Portal Solar App Network", "Red de Apps Portal Solar"), function () { abreAba("#rede"); }],
      ["🦅", "Radar Águia Solar", function () { abreAba("#radar"); }],
      ["📖", "Águia Primordial English", function () { abreAba("#aguia-english"); }],
      ["🎙️", tx("Podcast Sol Nascente", "Sol Nascente podcast", "Podcast Sol Nascente"), function () { abreAba("#podcast"); }],
      ["🕯️", tx("Memorial Marguerite Porete", "Marguerite Porete memorial", "Memorial Marguerite Porete"), function () { location.href = "marguerite/"; }],
      ["✦", tx("Sol 2.0 · IA offline", "Sol 2.0 · offline AI", "Sol 2.0 · IA offline"), function () { location.href = "sol/"; }],
      ["▶", tx("Ouvir tudo", "Listen to everything", "Escuchar todo"), function () { envia(tx("ouvir tudo", "ouvir tudo", "ouvir tudo")); }],
      ["⏯", tx("Continuar de onde parei", "Continue where I stopped", "Continuar donde paré"), function () { envia("continuar de onde parei"); }],
      ["👤", tx("O que você lembra de mim", "What do you remember about me", "Qué recuerdas de mí"), function () { trata(tx("meu perfil", "my profile", "mi perfil")); }],
      ["⏹", tx("Parar a voz", "Stop the voice", "Parar la voz"), function () { try { MS().parar(); } catch (e) {} }],
      ["❔", tx("Ajuda e comandos", "Help and commands", "Ayuda y comandos"), function () { envia("ajuda"); }]
    ];
  }
  function abrePainel(secao) {
    if (!PAINEL) montaPainel(); PAINEL.hidden = false; D.body.classList.add("sol1-painel-on"); preenchePerfil(); listaCmd("");
    var alvo = secao && PAINEL.querySelector('[data-sec="' + secao + '"]'); setTimeout(function () { if (alvo) alvo.scrollIntoView({ block: "start" }); var i = PAINEL.querySelector("#sol1-busca"); if (i && !secao && !(W.matchMedia && matchMedia("(pointer:coarse)").matches)) i.focus(); }, 30);
    carrega().catch(function () {});
  }
  function fechaPainel() { if (PAINEL) { PAINEL.hidden = true; D.body.classList.remove("sol1-painel-on"); } }
  function montaPainel() {
    PAINEL = el("div", "sol1-painel"); PAINEL.id = "sol1-painel"; PAINEL.hidden = true; PAINEL.setAttribute("role", "dialog"); PAINEL.setAttribute("aria-modal", "true"); PAINEL.setAttribute("aria-label", tx("Painel do Sol", "Sun panel", "Panel del Sol"));
    var cx2 = el("div", "sol1-caixa"); PAINEL.appendChild(cx2);
    var topo = el("div", "sol1-topo"); topo.appendChild(el("h2", null, tx("☀ Painel do Sol", "☀ Sun panel", "☀ Panel del Sol"))); var x = el("button", "sol1-x", "✕"); x.type = "button"; x.setAttribute("aria-label", tx("Fechar", "Close", "Cerrar")); x.addEventListener("click", fechaPainel); topo.appendChild(x); cx2.appendChild(topo);
    var dest = el("section", "sol1-sec sol1-destaques"); dest.setAttribute("data-sec", "destaques"); dest.setAttribute("aria-labelledby", "sol1-dest-tit");
    dest.appendChild(el("h3", null, tx("✨ Destaques", "✨ Featured", "✨ Destacados"))).id = "sol1-dest-tit";
    var hold = el("div", "sol1-dest-lista"); hold.id = "sol1-dest-lista"; dest.appendChild(hold);
    ["ms-destaque-oraculo", "ms-destaque-lourdes"].forEach(function (id) {
      var a = D.getElementById(id); if (!a) return;
      hold.appendChild(a);
      a.addEventListener("click", function (e) {
        fechaPainel();
        if (id === "ms-destaque-oraculo") { e.preventDefault(); e.stopPropagation(); abreFolha("f-oraculo"); }
      });
    });
    cx2.appendChild(dest);
    var bu = el("input", "sol1-campo"); bu.id = "sol1-busca"; bu.type = "search"; bu.maxLength = 120; bu.setAttribute("autocomplete", "off"); bu.placeholder = tx("Buscar comando, lição ou app…", "Search a command, lesson or app…", "Buscar comando, lección o app…"); bu.setAttribute("aria-label", bu.placeholder); cx2.appendChild(bu);
    var atal = el("div", "chips sol1-chips sol1-atalhos"); [["som", tx("🔊 Volume", "🔊 Volume", "🔊 Volumen")], ["perfil", tx("👤 Perfil", "👤 Profile", "👤 Perfil")], ["visual", tx("✨ Visual", "✨ Visuals", "✨ Visual")]].forEach(function (a) { var b = el("button", "chip", a[1]); b.type = "button"; b.addEventListener("click", function () { var s2 = PAINEL.querySelector('[data-sec="' + a[0] + '"]'); if (s2) s2.scrollIntoView({ block: "start", behavior: RM ? "auto" : "smooth" }); }); atal.appendChild(b); }); cx2.appendChild(atal);
    var ul = el("ul", "sol1-lista"); ul.id = "sol1-lista"; ul.setAttribute("role", "listbox"); cx2.appendChild(ul);
    bu.addEventListener("input", function () { listaCmd(bu.value); });
    bu.addEventListener("keydown", function (e) { if (e.key === "Enter") { var f = ul.querySelector("button"); if (f) f.click(); } });
    /* som */
    var s1 = el("section", "sol1-sec"); s1.setAttribute("data-sec", "som"); s1.appendChild(el("h3", null, tx("🔊 Som", "🔊 Sound", "🔊 Sonido")));
    function faixa(rot, id, val, max, fn) { var l = el("label", "sol1-faixa"); var sp = el("span", null, rot); var r = el("input"); r.type = "range"; r.id = id; r.min = "0"; r.max = String(max); r.step = "5"; r.value = String(Math.round(val * 100)); var o = el("output", null, r.value + "%"); r.addEventListener("input", function () { o.textContent = r.value + "%"; fn(clamp(r.value / 100, 0, max / 100)); }); l.appendChild(sp); l.appendChild(r); l.appendChild(o); return l; }
    s1.appendChild(faixa(tx("Voz do Sol", "Sun voice", "Voz del Sol"), "sol1-vol-voz", SOM.voz, 150, function (v) { SOM.voz = v; salvaSom(); }));
    s1.appendChild(faixa(tx("Música", "Music", "Música"), "sol1-vol-mus", SOM.musica, 100, function (v) { SOM.musica = v; salvaSom(); }));
    var dk = el("label", "chk sol1-chk"); var dkc = el("input"); dkc.type = "checkbox"; dkc.id = "sol1-duck"; dkc.checked = SOM.duck; dkc.addEventListener("change", function () { SOM.duck = dkc.checked; salvaSom(); }); dk.appendChild(dkc); dk.appendChild(D.createTextNode(" " + tx("Abaixar a música quando o Sol fala", "Lower the music while the Sun speaks", "Bajar la música cuando habla el Sol"))); s1.appendChild(dk);
    var tst = el("button", "chip", tx("▶ Testar a voz", "▶ Test the voice", "▶ Probar la voz")); tst.type = "button"; tst.addEventListener("click", function () { try { MS().falar(tx("Volume ajustado. É assim que eu falo agora.", "Volume set. This is how I sound now.", "Volumen ajustado. Así hablo ahora.")); } catch (e) {} }); s1.appendChild(tst);
    s1.appendChild(el("p", "sol1-nota", tx("Acima de 100% a voz gravada ganha reforço digital. A música de entrada (Rock ou Épica) é escolhida em ⚙️ Ajustes.", "Above 100% the recorded voice gets a digital boost. The intro music (Rock or Epic) is chosen in ⚙️ Settings.", "Por encima de 100% la voz grabada recibe refuerzo digital. La música de entrada se elige en ⚙️ Ajustes.")));
    cx2.appendChild(s1);
    /* perfil */
    var s2 = el("section", "sol1-sec"); s2.setAttribute("data-sec", "perfil"); s2.appendChild(el("h3", null, tx("👤 Como o Sol fala com você", "👤 How the Sun talks to you", "👤 Cómo te habla el Sol")));
    var ln = el("label", "sol1-rot", tx("Como você quer ser chamado", "What should I call you", "Cómo quieres que te llame")); ln.htmlFor = "sol1-nome"; s2.appendChild(ln);
    var fn = el("div", "sol1-linha"); var inN = el("input", "sol1-campo"); inN.id = "sol1-nome"; inN.maxLength = 30; inN.setAttribute("autocomplete", "nickname"); var bn = el("button", "chip", tx("Salvar", "Save", "Guardar")); bn.type = "button";
    bn.addEventListener("click", function () { var n = gravaNome(inN.value); msgPerfil(n ? tx("Guardado: " + n, "Saved: " + n, "Guardado: " + n) : tx("Use só letras (até 30).", "Letters only (up to 30).", "Solo letras (hasta 30).")); }); fn.appendChild(inN); fn.appendChild(bn); s2.appendChild(fn);
    var lt = el("label", "sol1-rot", tx("Tom", "Tone", "Tono")); lt.htmlFor = "sol1-tom"; s2.appendChild(lt);
    var sel = el("select", "sol1-campo"); sel.id = "sol1-tom"; [["normal", tx("Normal", "Normal", "Normal")], ["direto", tx("Direto", "Direct", "Directo")], ["acolhedor", tx("Acolhedor", "Warm", "Cálido")]].forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sel.appendChild(op); });
    sel.addEventListener("change", function () { var p = perfil(); p.tom = sel.value; salvaPerfil(p); msgPerfil(tx("Tom guardado.", "Tone saved.", "Tono guardado.")); }); s2.appendChild(sel);
    var res = el("p", "sol1-nota"); res.id = "sol1-perfil-res"; s2.appendChild(res);
    var sug = el("div", "chips sol1-chips"); sug.id = "sol1-sugestoes"; s2.appendChild(sug);
    var fg = el("button", "chip sol1-perigo", tx("Esquecer tudo sobre mim", "Forget everything about me", "Olvidar todo sobre mí")); fg.type = "button"; fg.addEventListener("click", function () { esquece(); preenchePerfil(); msgPerfil(tx("Apagado deste aparelho.", "Erased from this device.", "Borrado de este dispositivo.")); }); s2.appendChild(fg);
    var mp = el("p", "sol1-nota"); mp.id = "sol1-perfil-msg"; mp.setAttribute("aria-live", "polite"); s2.appendChild(mp);
    cx2.appendChild(s2);
    /* visual */
    var s3 = el("section", "sol1-sec"); s3.setAttribute("data-sec", "visual"); s3.appendChild(el("h3", null, tx("✨ Visual", "✨ Visuals", "✨ Visual")));
    var sq = el("select", "sol1-campo"); sq.id = "sol1-qual"; sq.setAttribute("aria-label", tx("Qualidade do visual", "Visual quality", "Calidad visual")); [["auto", tx("Automático (pelo desempenho)", "Automatic (by performance)", "Automático (por rendimiento)")], ["alta", tx("Alta", "High", "Alta")], ["leve", tx("Leve (economiza bateria)", "Light (saves battery)", "Ligero (ahorra batería)")]].forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sq.appendChild(op); }); sq.value = modoQ;
    sq.addEventListener("change", function () { modoQ = sq.value; lss(KQ, { modo: modoQ }); QUAL = modoQ === "leve" ? 0 : modoQ === "alta" ? 2 : (RM ? 0 : 2); tamanho(); laco(); }); s3.appendChild(sq);
    s3.appendChild(el("p", "sol1-nota", tx("Segure o Sol para falar. Toque no Sol (ou Esc) para interromper a fala. Ctrl+K abre este painel. A frase de despertar fica em ⚙️ Ajustes.", "Hold the Sun to talk. Tap the Sun (or Esc) to interrupt. Ctrl+K opens this panel. The wake phrase is in ⚙️ Settings.", "Mantén pulsado el Sol para hablar. Toca el Sol (o Esc) para interrumpir. Ctrl+K abre este panel. La frase de activación está en ⚙️ Ajustes.")));
    cx2.appendChild(s3);
    PAINEL.addEventListener("click", function (e) { if (e.target === PAINEL) fechaPainel(); });
    PAINEL.addEventListener("keydown", function (e) { if (e.key === "Escape") fechaPainel(); });
    D.body.appendChild(PAINEL);
  }
  function msgPerfil(t) { var m = D.getElementById("sol1-perfil-msg"); if (m) m.textContent = t; preenchePerfil(); }
  function preenchePerfil() {
    var n = D.getElementById("sol1-nome"); if (n && D.activeElement !== n) n.value = nome(); var s = D.getElementById("sol1-tom"); if (s) s.value = perfil().tom;
    var r = D.getElementById("sol1-perfil-res"); if (r) r.textContent = resumoPerfil();
    var sg = D.getElementById("sol1-sugestoes"); if (sg) { sg.textContent = ""; sugestoes().forEach(function (t) { var b = el("button", "chip", "✦ " + t); b.type = "button"; b.addEventListener("click", function () { fechaPainel(); envia(t); }); sg.appendChild(b); }); }
  }
  function sugestoes() { /* proativas: continua o último tema e propõe algo ainda não visto do tema favorito */
    var out = [], p = perfil(); if (p.ultimo && p.ultimo.t) out.push(p.ultimo.t);
    if (KB) { var f = favoritos(1)[0], gi = KB.grupos.indexOf(f); if (gi >= 0) { var c = KB.licoes.filter(function (e) { return e.g === gi && e.t !== (p.ultimo && p.ultimo.t); }); if (c.length) out.push(c[(p.n * 7) % c.length].t); } }
    if (out.length < 3) out.push(tx("O que é o Radar Águia Solar?", "What is Radar Águia Solar?", "¿Qué es el Radar Águia Solar?"));
    return out.slice(0, 3);
  }
  function listaCmd(q) {
    var ul = D.getElementById("sol1-lista"); if (!ul) return; ul.textContent = ""; var qn = nz(q), itens = [];
    comandos().forEach(function (c) { if (!qn || nz(c[1]).indexOf(qn) >= 0) itens.push({ ic: c[0], t: c[1], f: c[2] }); });
    if (qn.length >= 3 && KB) { busca(q).slice(0, 6).forEach(function (r) { var d = docDe(r), t = d.t.replace(/ · \d+$/, ""); if (itens.some(function (x) { return x.t === t; })) return; itens.push({ ic: r.d.k === "a" ? "◈" : "✧", t: t, sub: r.d.k === "a" ? d.app : KB.grupos[d.g], f: function () { envia(r.d.k === "a" ? d.t.replace(/ · \d+$/, "") : t); } }); }); }
    if (qn && !itens.length) itens.push({ ic: "➤", t: tx("Perguntar: ", "Ask: ", "Preguntar: ") + q.slice(0, 80), f: function () { envia(q); } });
    itens.slice(0, 14).forEach(function (it) { var li = el("li"); var b = el("button", "sol1-item"); b.type = "button"; b.appendChild(el("span", "sol1-ic", it.ic)); var tt = el("span", "sol1-t", it.t); b.appendChild(tt); if (it.sub) b.appendChild(el("small", null, it.sub)); b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fechaPainel(); it.f(); }); li.appendChild(b); ul.appendChild(li); });
  }
  D.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); if (PAINEL && !PAINEL.hidden) fechaPainel(); else abrePainel(""); } });

  /* ---------------- início ---------------- */
  function inicio() {
    montaVisual();
    var pre = function () { carrega().catch(function () {}); };
    if ("requestIdleCallback" in W) requestIdleCallback(pre, { timeout: 6000 }); else setTimeout(pre, 2500);
    W.addEventListener("ms:lang", function () { KB = null; pre(); });
    var lAnt = lg(); setInterval(function () { if (lg() !== lAnt) { lAnt = lg(); KB = null; pre(); } }, 3000);
  }
  W.SOL1 = { trata: trata, carrega: carrega, pronto: function () { return !!KB && KBL === lg(); }, busca: function (q) { return KB ? busca(q).slice(0, 5).map(function (r) { var d = docDe(r); return { k: r.d.k, t: d.t, app: d.app || KB.grupos[d.g], s: +r.s.toFixed(2), fraco: false }; }) : []; },
    responde: function (q) { /* para testes: o que o Sol 1 faria, sem falar */ if (!KB) return null; var rs = busca(q), top = rs[0]; if (fraco(top, q)) return { tipo: PERG.test(nz(q)) ? "recusa" : "passa", perto: rs.slice(0, 3).map(function (r) { return docDe(r).t; }) }; var d = docDe(top); return { tipo: top.d.k === "a" ? "app" : "licao", t: d.t, app: d.app || KB.grupos[d.g], s: +top.s.toFixed(2), msx: top.d.k === "l" && W.MSX && MSX.id ? MSX.id(d.t) : null }; },
    perfil: perfil, nome: nome, gravaNome: gravaNome, esquece: esquece, som: function () { return { voz: SOM.voz, musica: SOM.musica, duck: SOM.duck, ctx: ctx ? ctx.state : null }; }, estado: function () { return { est: EST, nivel: +nivel.toFixed(3), qual: QUAL, falando: falandoAgora(), fps: W.__sol1fps || null }; },
    painel: abrePainel, fechaPainel: fechaPainel, ultima: function () { return ULTIMA; }, _passa: PASSA };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", inicio); else inicio();
})(window, document);

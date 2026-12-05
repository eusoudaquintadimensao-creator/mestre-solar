/*! MSVisitante: o app reconhece quem chega (primeira vez de todas, primeira vez no dia, volta no mesmo dia).
 * Tudo fica só neste aparelho, sem dado pessoal: apenas datas (AAAA-MM-DD, no fuso do aparelho), contadores
 * e o índice da última frase usada (para a saudação nunca repetir a anterior). ES5. */
(function (W, D) {
  "use strict";
  if (W.MSVisitante) return;
  var KEY = "ms-visitante-v1", SESSAO = 30 * 60 * 1000;
  var LS = null; try { LS = W.localStorage; } catch (e) {}
  var pageSaudou = false, estadoPage = null, tocouPage = false;

  function lg() { var l = ""; try { l = (W.MSI && W.MSI.lang) || (LS && LS.getItem("ms-lang")) || ""; } catch (e) {} return l === "en" || l === "es" ? l : "pt"; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  /* dia no fuso do aparelho (toISOString usa UTC e virava o dia às 21h no Brasil) */
  function diaDe(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function hoje() { return diaDe(new Date()); }
  function dias(a, b) { /* b - a, em dias de calendário */
    var m = /^(\d{4})-(\d\d)-(\d\d)$/, x = m.exec(a || ""), y = m.exec(b || ""); if (!x || !y) return 0;
    return Math.round((Date.UTC(+y[1], +y[2] - 1, +y[3]) - Date.UTC(+x[1], +x[2] - 1, +x[3])) / 86400000);
  }
  function ler() {
    var s = null; try { s = JSON.parse(LS.getItem(KEY) || "null"); } catch (e) {}
    if (!s || typeof s !== "object" || Array.isArray(s)) return null;
    var ok = /^\d{4}-\d\d-\d\d$/;
    return {
      v: 1, primeiro: ok.test(s.primeiro) ? s.primeiro : "", ultimoDia: ok.test(s.ultimoDia) ? s.ultimoDia : "",
      visitas: Math.max(0, Math.min(1e6, +s.visitas || 0)), dias: Math.max(0, Math.min(1e5, +s.dias || 0)),
      seguidos: Math.max(0, Math.min(1e5, +s.seguidos || 0)), atividade: Math.max(0, +s.atividade || 0),
      saudouDia: ok.test(s.saudouDia) ? s.saudouDia : "", apresentou: !!s.apresentou,
      solVisto: !!s.solVisto, solDia: ok.test(s.solDia) ? s.solDia : "", toqueDia: ok.test(s.toqueDia) ? s.toqueDia : "", toques: Math.max(0, Math.min(1e5, +s.toques || 0)),
      rot: s.rot && typeof s.rot === "object" && !Array.isArray(s.rot) ? s.rot : {}
    };
  }
  function grava(s) { try { LS.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function legado() { /* quem já usava o app antes desta versão não é "primeira vez" */
    try {
      var c = JSON.parse(LS.getItem("ms-sol-v1") || "null");
      if (c && typeof c === "object" && (c.viuSol || c.dias || c.ultimoDia || c.ultimoTema)) return c;
      var h = JSON.parse(LS.getItem("ms-historico-v1") || "null");
      if (h && h.length > 1) return { ultimoDia: "" };
    } catch (e) {}
    return null;
  }

  /* chamado uma vez por abertura da página */
  function inicia() {
    if (estadoPage) return estadoPage;
    var agora = Date.now(), h = hoje(), s = ler(), antes = null;
    if (!s) {
      var lg0 = legado();
      s = { v: 1, primeiro: h, ultimoDia: "", visitas: 0, dias: 0, seguidos: 0, atividade: 0, saudouDia: "", apresentou: !!(lg0 && lg0.viuSol), toqueDia: "", toques: 0, rot: {} };
      if (lg0) { s.visitas = 1; s.dias = Math.max(1, +lg0.dias || 1); s.legado = 1; }
    }
    antes = { ultimoDia: s.ultimoDia, visitas: s.visitas, seguidos: s.seguidos, primeira: !s.visitas };
    var novaVisita = !s.atividade || agora - s.atividade > SESSAO || !s.visitas;
    if (novaVisita) s.visitas++;
    if (s.ultimoDia !== h) {
      var gap = s.ultimoDia ? dias(s.ultimoDia, h) : 0;
      s.seguidos = gap === 1 ? (s.seguidos || 1) + 1 : 1;
      s.dias++; s.ultimoDia = h;
    }
    if (!s.primeiro) s.primeiro = h;
    s.atividade = agora; delete s.legado; grava(s);
    estadoPage = { antes: antes, gap: antes.ultimoDia ? dias(antes.ultimoDia, h) : 0, novaVisita: novaVisita };
    return estadoPage;
  }
  function estado() { inicia(); var s = ler() || {}; var e = estadoPage; return { tipo: tipo(), gap: e.gap, visitas: s.visitas, dias: s.dias, seguidos: s.seguidos, primeiro: s.primeiro, ultimoDia: s.ultimoDia, antesPrimeira: e.antes.primeira, saudouDia: s.saudouDia, toques: s.toques }; }
  /* primeira = nunca esteve aqui | dia = primeira vez hoje | mesmo = já foi recebido hoje */
  function tipo() { inicia(); var s = ler() || {}; if (s.saudouDia === hoje()) return "mesmo"; return estadoPage.antes.primeira ? "primeira" : "dia"; }
  function carimba() { var s = ler(); if (s) { s.atividade = Date.now(); grava(s); } }

  /* ---------- frases ---------- */
  var SD = { pt: ["Bom dia", "Boa tarde", "Boa noite"], en: ["Good morning", "Good afternoon", "Good evening"], es: ["Buenos días", "Buenas tardes", "Buenas noches"] };
  function saud() { var h = (new Date()).getHours(), i = h >= 5 && h < 12 ? 0 : h >= 12 && h < 18 ? 1 : 2; return SD[lg()][i]; }
  var T = {
    primeira: {
      pt: ["{sd}{v}. {bem} ao Conhecimento Solar, o seu Portal do Conhecimento. Aqui há centenas de lições sobre história, fé, ciência e consciência, sempre com selo de verdade e fonte. Eu sou {guia}: toque no Sol para eu me apresentar, ou pergunte o que quiser aqui embaixo.",
        "{sd}{v}. Que bom que você chegou ao Conhecimento Solar. Este é um portal de lições sobre mistérios, história e sabedoria: o que é comprovado eu afirmo, a crença eu atribuo a quem acredita, e o que ninguém sabe eu admito. Toque no Sol para começar ou escreva o que quer descobrir."],
      en: ["{sd}{v}. {bem} to Conhecimento Solar, your Portal of Knowledge. Here you will find hundreds of lessons on history, faith, science and consciousness, always with a truth seal and a source. I am {guia}: tap the Sun for my introduction, or ask anything below.",
        "{sd}{v}. So glad you found Conhecimento Solar. It is a portal of lessons on mysteries, history and wisdom: what is proven I state, belief I attribute to those who hold it, and what nobody knows I admit. Tap the Sun to begin, or type what you want to discover."],
      es: ["{sd}{v}. {bem} a Conhecimento Solar, tu Portal del Conocimiento. Aquí hay cientos de lecciones sobre historia, fe, ciencia y conciencia, siempre con sello de verdad y fuente. Soy {guia}: toca el Sol para que me presente, o pregunta lo que quieras aquí abajo.",
        "{sd}{v}. Qué bueno que llegaste a Conhecimento Solar. Es un portal de lecciones sobre misterios, historia y sabiduría: lo comprobado lo afirmo, la creencia se la atribuyo a quien cree, y lo que nadie sabe lo admito. Toca el Sol para empezar o escribe lo que quieres descubrir."]
    },
    dia: {
      pt: ["{sd}{v}. Que bom te ver de novo.{ult}", "{sd}{v}. O Portal está aberto outra vez.{ult}", "{sd}{v}. Vamos continuar a nossa jornada?{ult}", "{sd}{v}. Mais um dia de luz por aqui.{ult}"],
      en: ["{sd}{v}. Good to see you again.{ult}", "{sd}{v}. The Portal is open once more.{ult}", "{sd}{v}. Shall we continue our journey?{ult}", "{sd}{v}. Another day of light here.{ult}"],
      es: ["{sd}{v}. Qué bueno verte de nuevo.{ult}", "{sd}{v}. El Portal está abierto otra vez.{ult}", "{sd}{v}. ¿Seguimos con nuestro viaje?{ult}", "{sd}{v}. Otro día de luz por aquí.{ult}"]
    },
    seguidos: {
      pt: ["{sd}{v}. É o seu {s}º dia seguido por aqui. A constância é o que transforma.{ult}"],
      en: ["{sd}{v}. That is {s} days in a row here. Consistency is what transforms.{ult}"],
      es: ["{sd}{v}. Es tu día {s} seguido por aquí. La constancia es lo que transforma.{ult}"]
    },
    ausente: {
      pt: ["{sd}{v}. Faz {n} dias desde a sua última visita. {volta}{ult}", "{sd}{v}. Você voltou depois de {n} dias, e o Portal continua aqui, do jeito que você deixou.{ult}"],
      en: ["{sd}{v}. It has been {n} days since your last visit. {volta}{ult}", "{sd}{v}. You are back after {n} days, and the Portal is right where you left it.{ult}"],
      es: ["{sd}{v}. Hace {n} días desde tu última visita. {volta}{ult}", "{sd}{v}. Volviste después de {n} días, y el Portal sigue aquí, como lo dejaste.{ult}"]
    },
    curto: {
      pt: ["Estou na escuta. O que você busca?", "Pode falar: o que vamos explorar?", "Sobre o que quer conversar agora?", "Diga um tema ou toque em Temas."],
      en: ["I am listening. What are you looking for?", "Go ahead: what shall we explore?", "What would you like to talk about now?", "Name a topic, or tap Themes."],
      es: ["Estoy escuchando. ¿Qué buscas?", "Dime: ¿qué exploramos?", "¿De qué quieres hablar ahora?", "Di un tema o toca Temas."]
    },
    ult: { pt: " Você parou em «{t}». Quer continuar?", en: " You stopped at «{t}». Want to continue?", es: " Paraste en «{t}». ¿Quieres continuar?" },
    volta: { pt: "Seja bem-vindo de volta.", en: "Welcome back.", es: "Bienvenido de nuevo." }
  };
  function cfg() { try { var c = JSON.parse(LS.getItem("ms-sol-v1") || "null"); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; } }
  function guia() {
    try { if (typeof W.msVozId === "function" && W.msVozId() === "sigma") return "Jervis"; } catch (e) {}
    return { aguia: "Águia Primordial", aurora: "Aurora", mestre: "Mestre Solar" }[cfg().guia] || "Águia Primordial";
  }
  /* "a Águia Primordial", "a Aurora", "o Mestre Solar", "Jervis" (com artigo, para "Eu sou ...") */
  function guiaArt() {
    var g = guia(), l = lg();
    if (g === "Jervis") return g;
    if (l === "pt") return (g === "Mestre Solar" ? "o " : "a ") + g;
    if (l === "es") return (g === "Mestre Solar" ? "el " : g === "Aurora" ? "" : "el ") + (g === "Águia Primordial" ? "Águila Primordial" : g);
    return (g === "Águia Primordial" ? "the Primordial Eagle" : g);
  }
  function voc() { try { return W.MSTrat ? String(W.MSTrat.v() || "") : ""; } catch (e) { return ""; } }
  function bem() {
    try { if (W.MSTrat && W.MSTrat.bem) return String(W.MSTrat.bem()); } catch (e) {}
    return { pt: "Boas-vindas", en: "Welcome", es: "Te damos la bienvenida" }[lg()];
  }
  /* escolhe uma frase que não seja a última usada nesta categoria (lembra entre visitas) */
  function escolhe(cat, lista) {
    var s = ler() || {}, rot = s.rot || {}, k = cat + "|" + lg(), ult = typeof rot[k] === "number" ? rot[k] : -1, i;
    if (lista.length === 1) i = 0;
    else { do { i = Math.floor(Math.random() * lista.length); } while (i === ult); }
    rot[k] = i; s.rot = rot; if (s.v) grava(s);
    return lista[i];
  }
  function preenche(t, o) { return t.replace(/\{(\w+)\}/g, function (_, k) { return o[k] != null ? o[k] : ""; }); }
  function ultimoTema() { var c = cfg(); return typeof c.ultimoTema === "string" ? c.ultimoTema.replace(/[<>]/g, "").slice(0, 90) : ""; }

  /* texto da saudação de entrada. Devolve "" quando já recebeu a pessoa hoje e não há nada a dizer (opcao.curto=true devolve uma frase curta sem cumprimento). */
  function saudacao(op) {
    op = op || {}; inicia();
    var l = lg(), t = tipo(), e = estadoPage, o = { sd: saud(), v: voc(), bem: bem(), guia: guiaArt(), n: String(e.gap), s: "", ult: "", volta: T.volta[l] };
    var ut = ultimoTema(); if (ut) o.ult = T.ult[l].replace("{t}", ut);
    var cat, lista;
    if (t === "primeira") { cat = "primeira"; lista = T.primeira[l]; o.ult = ""; }
    else if (t === "dia") {
      var s = ler() || {};
      if (e.gap >= 4) { cat = "ausente"; lista = T.ausente[l]; }
      else if (s.seguidos >= 3) { cat = "seguidos"; lista = T.seguidos[l]; o.s = String(s.seguidos); }
      else { cat = "dia"; lista = T.dia[l]; }
    } else {
      if (!op.curto) return "";
      cat = "curto"; lista = T.curto[l];
    }
    var txt = preenche(escolhe(cat, lista), o);
    if (t !== "mesmo") { var s2 = ler(); if (s2) { s2.saudouDia = hoje(); grava(s2); } pageSaudou = true; }
    return txt;
  }
  /* o que fazer quando a pessoa toca no Sol (primeira vez de todas / primeira do dia / de novo) */
  function toque() {
    inicia(); var s = ler() || {}, h = hoje();
    if (s.toqueDia !== h) { s.toqueDia = h; s.toques = 0; }
    var primeiroDia = s.toques === 0, primeiroEver = !s.apresentou, jaSaudou = pageSaudou || s.saudouDia === h;
    s.toques++; s.atividade = Date.now(); s.saudouDia = h; s.apresentou = true; grava(s); pageSaudou = true;
    return { primeiroEver: primeiroEver, primeiroDia: primeiroDia, n: s.toques, jaSaudou: jaSaudou, gap: estadoPage.gap };
  }
  /* quantas visitas anteriores a esta (0 = esta é a primeira de todas) */
  function visitasAnteriores() { inicia(); var s = ler() || {}; return Math.max(0, (s.visitas || 1) - 1); }

  /* saudação do Sol 2.0 (página /sol/): primeira vez no Sol 2.0, primeira do dia, ou de novo no mesmo dia (sem saudar) */
  var TS = {
    novo: { pt: ["{sd}{n}. Eu sou o Sol 2.0, a inteligência do Conhecimento Solar. Pergunte o que quiser: respondo com as lições do Portal, sem precisar de internet.", "{sd}{n}. Este é o Sol 2.0. Aqui eu respondo com as lições do Portal, cito a fonte e admito quando não sei. Por onde quer começar?"],
      en: ["{sd}{n}. I am Sol 2.0, the intelligence of Conhecimento Solar. Ask anything: I answer from the Portal lessons, no internet needed.", "{sd}{n}. This is Sol 2.0. I answer from the Portal lessons, cite the source and admit when I do not know. Where would you like to start?"],
      es: ["{sd}{n}. Soy el Sol 2.0, la inteligencia de Conhecimento Solar. Pregunta lo que quieras: respondo con las lecciones del Portal, sin necesitar internet.", "{sd}{n}. Este es el Sol 2.0. Respondo con las lecciones del Portal, cito la fuente y admito cuando no sé. ¿Por dónde quieres empezar?"] },
    dia: { pt: ["{sd}{n}. Que bom te ver de novo. Sobre o que vamos falar hoje?", "{sd}{n}. O Sol 2.0 está de volta com você. O que quer descobrir hoje?", "{sd}{n}. Sistemas solares ativos. Qual é a pergunta de hoje?"],
      en: ["{sd}{n}. Good to see you again. What shall we talk about today?", "{sd}{n}. Sol 2.0 is back with you. What do you want to discover today?", "{sd}{n}. Solar systems active. What is today's question?"],
      es: ["{sd}{n}. Qué bueno verte de nuevo. ¿De qué hablamos hoy?", "{sd}{n}. El Sol 2.0 vuelve contigo. ¿Qué quieres descubrir hoy?", "{sd}{n}. Sistemas solares activos. ¿Cuál es la pregunta de hoy?"] },
    mesmo: { pt: ["Estou aqui. Qual é a próxima pergunta?", "Pode perguntar, estou na escuta.", "Pronto para a próxima. O que quer saber?"],
      en: ["I am here. What is the next question?", "Go ahead, I am listening.", "Ready for the next one. What do you want to know?"],
      es: ["Aquí estoy. ¿Cuál es la próxima pregunta?", "Pregunta, te escucho.", "Listo para la siguiente. ¿Qué quieres saber?"] }
  };
  function saudacaoSol(nome, sd, lang) {
    inicia(); var l = lang === "en" || lang === "es" ? lang : "pt", s = ler() || {}, h = hoje(), cat = !s.solVisto ? "novo" : s.solDia !== h ? "dia" : "mesmo";
    var lista = TS[cat][l], k = "sol|" + cat + "|" + l, rot = s.rot || {}, ult = typeof rot[k] === "number" ? rot[k] : -1, i = 0;
    if (lista.length > 1) { do { i = Math.floor(Math.random() * lista.length); } while (i === ult); }
    rot[k] = i; s.rot = rot; s.solVisto = true; s.solDia = h; grava(s);
    var n = nome ? ", " + nome : "";
    return (cat === "mesmo" ? lista[i].replace(/\{n\}/g, n) : lista[i].replace("{sd}", sd || saud()).replace("{n}", n));
  }

  /* ---------- atividade (marca o fim da visita) ---------- */
  var ult = 0;
  function atividade() { var a = Date.now(); if (a - ult > 60000) { ult = a; carimba(); } }
  try {
    ["click", "keydown", "touchstart"].forEach(function (ev) { D.addEventListener(ev, atividade, { passive: true, capture: true }); });
    D.addEventListener("visibilitychange", function () { if (D.visibilityState === "hidden") carimba(); });
    W.addEventListener("pagehide", carimba);
  } catch (e) {}

  W.MSVisitante = {
    inicia: inicia, saudacaoSol: saudacaoSol, tipo: tipo, visitasAnteriores: visitasAnteriores, estado: estado, saudacao: saudacao, toque: toque, hoje: hoje, dia: diaDe, dias: dias,
    saudou: function () { return pageSaudou || tipo() === "mesmo"; }, marcaSaudou: function () { pageSaudou = true; },
    saud: saud, guia: guia, _chave: KEY
  };
  inicia();
})(window, document);

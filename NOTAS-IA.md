# NOTAS-IA: recepção e IA do Conhecimento Solar (t185, 05/12/2026)

## O que muda
- **`conteudo/ms-visitante.js` (MSVisitante)**: reconhece quem chega. Guarda só datas (AAAA-MM-DD no fuso do aparelho), contadores e o índice da última frase (chave `ms-visitante-v1`). Sem nome, sem IP, sem dado pessoal.
  - *primeira vez de todas*: acolhida que apresenta o app (PT/EN/ES);
  - *primeira vez no dia*: saudação curta pelo horário, com o último tema; "faz N dias" (4+ dias de ausência); "N dias seguidos" (3+);
  - *mesmo dia*: nenhuma saudação nova (só uma frase curta se a conversa estiver vazia);
  - uma "visita" = 30 min sem atividade; recarregar a página não conta como visita nova.
- **Toque no Sol** (`despertar()` no index.html): "Bom dia." só se ainda não saudou hoje; a apresentação ("Eu sou…") só na primeira vez; pedir o nome só na primeira vez; toques seguintes no mesmo dia só trazem a abertura + "qual tema?".
- **Bugs de data**: `toISOString()` (UTC) virava o dia às 21h no Brasil, em `marcaDia()` e em `ms-aberturas.js`. Agora é data local.
- **Aberturas**: "visitas" contava toques no Sol; agora vem do MSVisitante. A sessão zera a cada visita nova (antes nunca zerava) e as aberturas de "primeira/2-5 visitas" não voltam depois do primeiro toque.
- **"oi" no mesmo dia**: responde sem "Bom dia" de novo, e nunca com a mesma frase seguida.
- **Sol 1 ("Pergunte ao Portal")** em `conteudo/sol1/sol1.js`: responde "quem é você", "o que você faz", "por onde começo", "é de graça", "guarda meus dados"; entende seguimentos ("e como funciona isso?", "explique melhor", "não entendi", "dê um exemplo", "e o que ele ensinou?") usando o assunto anterior; recusa fora do tema em 5 jeitos diferentes; ecoa a pergunta da pessoa na conversa.
- **IA do aparelho (IASOL)**: prompt com o mapa do app, instrução de não cumprimentar/reapresentar/repetir, linha de visita; histórico curto das 3 últimas trocas (15 min, só na memória) para Chrome AI/WebLLM/Ollama; seguimento reaproveita as lições da resposta anterior. Se a pessoa ligou uma IA no aparelho, perguntas sobre lições vão para ela (antes o Sol 1 respondia primeiro).
- **Sol 2.0** (`/sol/`): saudação própria (primeira vez no Sol 2.0 / primeira do dia / mesmo dia), usando o mesmo `ms-visitante.js`.

## Decisão: sem IA na nuvem
O app é offline, sem servidor e com CSP estreita (`connect-src` sem hosts de IA). A "melhor IA" aqui é a do aparelho (Gemini Nano do Chrome ou Qwen no WebLLM); a conta Cloudflare do Workers AI não foi ligada ao app para não mandar perguntas para fora nem criar mais um Worker na conta que já está no limite.

## Testes
`NODE_PATH=<node_modules com puppeteer-core> BASE=http://127.0.0.1:8811/ node ferramentas/teste-ia.js` (dias simulados com relógio falso e fuso de Brasília, PT/EN/ES, Jervis, perguntas, motor de IA falso, Sol 2.0, botões). `ferramentas/teste-sol1.js` continua valendo.
Depois de mudar `<script>` inline: `python3 ferramentas/csp.py`; para o pacote offline: `python3 ferramentas/gerar-offline.py`.

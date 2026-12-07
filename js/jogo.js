/**
 * jogo.js
 *
 * Parte visual e interativa: desenha a cidade no canvas, trata cliques,
 * roda as buscas (grafo.js) e anima os carrinhos pelos caminhos encontrados.
 */

// O tamanho do mapa em células acompanha a área livre da tela a cada cidade
// nova, para o mapa ocupar todo o espaço (ver tamanhoParaTela)
let LINHAS = Cidade.CONFIG.linhas;
let COLUNAS = Cidade.CONFIG.colunas;

const tela = document.getElementById('tela');
const ctx = tela.getContext('2d');
const TILE = Cidade.CONFIG.tile;
const ESCALA_ARTE = Cidade.CONFIG.escala;
// Rotas, calçadas e posições usam a geometria original de 16 unidades por célula.
// A arte tem 32 pixels independentes por célula.
const PIXEL = ESCALA_ARTE * TILE / 16;
const TAM = TILE * ESCALA_ARTE;
// O asfalto ocupa 8 unidades lógicas: duas faixas de 4, com centros em -2 e +2.
const DESLOCAMENTO_FAIXA = 2 * PIXEL;
tela.width = COLUNAS * TAM;
tela.height = LINHAS * TAM;
ctx.imageSmoothingEnabled = false;

// O mapa ocupa todo o espaço livre da tela: o canvas é ampliado (ou reduzido)
// para caber na área do mapa sem distorcer, centralizado. O clique continua
// certo porque celulaDoEvento usa o tamanho do canvas na tela.
const areaMapa = document.querySelector('.area-mapa');
const visaoMapa = VisaoMapa.criar(tela, areaMapa);
function ajustarTela() {
  const { width, height } = areaMapa.getBoundingClientRect();
  const escala = Math.min(width / tela.width, height / tela.height);
  if (!(escala > 0)) return;
  tela.style.width = `${Math.floor(tela.width * escala)}px`;
  tela.style.height = `${Math.floor(tela.height * escala)}px`;
  visaoMapa.ajustar();
}
new ResizeObserver(ajustarTela).observe(areaMapa);

const AUMENTO_CIDADE = 1.2;

/**
 * Mantém só 30% da redução entre a densidade original (células de 1,65 rem)
 * e a cidade compacta (3,5 rem), acompanhando a escala dos controles.
 */
function tamanhoParaTela() {
  const w = areaMapa.clientWidth;
  const h = areaMapa.clientHeight;
  if (!(w > 0 && h > 0)) return { linhas: Cidade.CONFIG.linhas, colunas: Cidade.CONFIG.colunas };
  const unidade = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const linhasOriginais = Math.max(15, Math.min(Cidade.CONFIG.linhas, Math.round(h / (1.65 * unidade))));
  const linhasCompactas = Math.max(9, Math.min(Cidade.CONFIG.linhas, Math.round(h / (3.5 * unidade))));
  const linhasBase = linhasOriginais - 0.3 * (linhasOriginais - linhasCompactas);
  // Menos células na mesma área = tudo maior na tela (+20%)
  const linhas = Math.max(9, Math.round(linhasBase / AUMENTO_CIDADE));
  return { linhas, colunas: Math.max(12, Math.min(90, Math.round((linhas * w) / h))) };
}

/** Troca o tamanho do mapa: novo Mapa, canvas do jogo e canvas do cenário. */
function redimensionar(linhas, colunas) {
  LINHAS = linhas;
  COLUNAS = colunas;
  tela.width = COLUNAS * TAM;
  tela.height = LINHAS * TAM;
  ctx.imageSmoothingEnabled = false;
  fundo.width = COLUNAS * TILE;
  fundo.height = LINHAS * TILE;
  jogo.mapa = new Mapa(LINHAS, COLUNAS);
  ajustarTela();
}

// Cenário (ruas, calçadas e terrenos) na escala da arte; só é refeito quando o mapa muda
const fundo = document.createElement('canvas');
fundo.width = COLUNAS * TILE;
fundo.height = LINHAS * TILE;
const ctxFundo = fundo.getContext('2d');
const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

const elJogo = document.getElementById('jogo');
const elFalante = document.getElementById('falante');
const elRotuloModo = document.getElementById('rotulo-modo');

const elStatus = document.getElementById('status');
const elVelocidade = document.getElementById('velocidade');
const elMostrarGrafo = document.getElementById('chk-grafo');
const est = {
  vertices: document.getElementById('est-vertices'),
  arestas: document.getElementById('est-arestas'),
  bfsVisitados: document.getElementById('bfs-visitados'),
  bfsCaminho: document.getElementById('bfs-caminho'),
  dfsVisitados: document.getElementById('dfs-visitados'),
  dfsCaminho: document.getElementById('dfs-caminho'),
};

const CORES = {
  contorno: '#433455',
  texto: '#fff5d7',
  grafo: '#fff5d7',
  verticeGrafo: '#f3c65e',
  tinta: '#fffaf0', // tinta de sinalização (números no chão)
  sombraTinta: '#2e2a36',
};

// Cada algoritmo tem seu carrinho (sprite vermelho ou azul) e a cor do caminho que ele desenha:
// faixa da rota, borda num tom mais escuro da mesma cor e setas de direção.
const ALGORITMOS = {
  bfs: { nome: 'BFS', buscar: bfs, corCaminho: '#f3c65e', bordaCaminho: '#6e4b14', brilhoCaminho: '#fff0b8', tracejado: false },
  dfs: { nome: 'DFS', buscar: dfs, corCaminho: '#7cc6e8', bordaCaminho: '#1f4560', brilhoCaminho: '#f2fbff', tracejado: true },
};

// Modos:
//   'bfs' / 'dfs' -> mostra a busca explorando a cidade e depois um carrinho
//   'corrida'     -> dois carrinhos saem juntos, um pelo caminho da BFS e outro pelo da DFS
//
// Fases:
//   'editando'    -> jogador montando a cidade
//   'explorando'  -> animação da busca visitando os vértices (só nos modos bfs/dfs)
//   'dirigindo'   -> carrinho(s) andando pelo caminho
//   'chegou'      -> todos os carrinhos chegaram no B
//   'sem-caminho' -> a busca terminou sem alcançar o B
const jogo = {
  mapa: new Mapa(LINHAS, COLUNAS),
  grafo: null,
  origem: 0,
  destino: 0,
  ferramenta: 'obstaculo',
  modo: 'bfs',
  fase: 'editando',
  resultados: null, // { bfs: retorno da bfs(), dfs: retorno da dfs() }
  revelados: 0, // vértices da ordem de visita que já apareceram
  carros: [],
  brincadeiras: [], // pessoas com cães e gatos nos parques (js/brincadeiras.js)
  fontes: [], // fontes animadas das praças (js/fontes.js)
  arvores: [], // copas animadas sobre o cenário (js/arvores.js)
  semente: 1, // sorteia a decoração da cidade (prédios, parques, árvores)
  pedestres: [], // pessoas andando nas calçadas (só enfeite, ver pedestres.js)
  transito: null, // carros ambiente e semáforos (só enfeite, ver transito.js)
  ciclistas: [], // pessoas pedalando pelas ruas livres (js/ciclistas.js)
};

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

function algoritmosDoModo() {
  return jogo.modo === 'corrida' ? ['bfs', 'dfs'] : [jogo.modo];
}

/** Gera cidades até sair uma em que exista caminho de A até B. */
function novaCidade() {
  visaoMapa.redefinir();
  const { linhas, colunas } = tamanhoParaTela();
  if (linhas !== LINHAS || colunas !== COLUNAS) redimensionar(linhas, colunas);
  const { mapa } = jogo;
  jogo.origem = mapa.id(0, 0);
  jogo.destino = mapa.id(LINHAS - 1, COLUNAS - 1);
  jogo.semente = Math.floor(Math.random() * 1e9);
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    mapa.gerarCidade();
    mapa.definir(0, 0, RUA);
    mapa.definir(LINHAS - 1, COLUNAS - 1, RUA);
    if (bfs(mapa.paraGrafo(), jogo.origem, jogo.destino).caminho.length > 0) break;
  }
  jogo.pedestres = [];
  jogo.ciclistas = [];
  jogo.transito = null; // cidade nova: os carros ambiente recomeçam do zero
  reiniciar();
  jogo.pedestres = Pedestres.criar(mapa, ENTRADAS_PREDIOS);
  jogo.transito = Transito.criar(mapa);
  jogo.ciclistas = Ciclistas.criar(mapa, jogo.grafo, jogo.semente);
}

/** Volta para a fase de edição, refazendo o grafo a partir do mapa atual. */
function reiniciar() {
  jogo.grafo = jogo.mapa.paraGrafo();
  desenharCenario(ctxFundo, jogo.mapa, jogo.semente, jogo.origem, jogo.destino, { animarArvores: true });
  jogo.arvores = Arvores.criar(ARVORES_CENARIO);
  jogo.brincadeiras = Brincadeiras.criar(ZONAS_LAZER);
  jogo.fontes = Fontes.criar(FONTES_PRACA);
  jogo.obras = Obras.criar(jogo.mapa, jogo.semente);
  Pedestres.ajustar(jogo.pedestres, jogo.mapa, ENTRADAS_PREDIOS);
  if (jogo.transito) Transito.ajustar(jogo.transito, jogo.mapa); // edição: só reconcilia, sem recriar os carros
  Ciclistas.ajustar(jogo.ciclistas, jogo.mapa, jogo.grafo);
  jogo.fase = 'editando';
  jogo.resultados = null;
  jogo.revelados = 0;

  // Na corrida cada carrinho anda numa "faixa" da rua (-1 ou +1), para os dois
  // continuarem visíveis quando dividem a mesma rua. Fora da corrida, no meio (0).
  const naCorrida = jogo.modo === 'corrida';
  jogo.carros = algoritmosDoModo().map((alg, i) => ({
    alg,
    faixa: naCorrida ? (i === 0 ? -1 : 1) : 0,
    progresso: 0, // quantas arestas do caminho já percorreu (fracionário)
    direcao: 'direita', // 'direita' | 'baixo' | 'esquerda' | 'cima'
    x: 0,
    y: 0,
    chegou: false,
  }));
  jogo.carros.forEach((carro) => posicionarCarro(carro, [jogo.origem]));
  atualizarPainel();
}

/** Roda as duas buscas (para a tabela de comparação) e começa a animação do modo atual. */
function rodarBusca() {
  reiniciar();
  jogo.resultados = {
    bfs: bfs(jogo.grafo, jogo.origem, jogo.destino),
    dfs: dfs(jogo.grafo, jogo.origem, jogo.destino),
  };
  jogo.carros.forEach((carro) => posicionarCarro(carro, jogo.resultados[carro.alg].caminho));
  jogo.fase = 'explorando'; // na corrida, as duas buscas exploram ao mesmo tempo
  atualizarPainel();
}

/* ------------------------------------------------------------------ */
/* Animação                                                            */
/* ------------------------------------------------------------------ */

let ultimoTempo = performance.now();

function quadro(agora) {
  const dt = Math.min((agora - ultimoTempo) / 1000, 0.1); // segundos desde o último quadro
  ultimoTempo = agora;
  atualizar(dt);
  desenhar();
  requestAnimationFrame(quadro);
}

function atualizar(dt) {
  const vel = Number(elVelocidade.value);
  Pedestres.atualizar(jogo.pedestres, jogo.mapa, dt, ENTRADAS_PREDIOS);
  Transito.atualizar(jogo.transito, jogo.mapa, dt); // velocidade própria: não usa o slider
  Brincadeiras.atualizar(jogo.brincadeiras, dt);
  Fontes.atualizar(jogo.fontes, dt);
  Obras.atualizar(jogo.obras, dt, !reduzirMovimento.matches);
  Arvores.atualizar(jogo.arvores, dt);
  Ciclistas.atualizar(jogo.ciclistas, jogo.mapa, jogo.grafo, dt);

  if (jogo.fase === 'explorando') {
    const algs = algoritmosDoModo();
    const total = Math.max(...algs.map((a) => jogo.resultados[a].ordemVisita.length));
    jogo.revelados += vel * 12 * dt; // vértices revelados por segundo (por busca)
    if (jogo.revelados >= total) {
      jogo.revelados = total;
      jogo.fase = jogo.resultados[algs[0]].caminho.length > 0 ? 'dirigindo' : 'sem-caminho';
      atualizarPainel();
    }
  } else if (jogo.fase === 'dirigindo') {
    const passo = (1 + vel * 1.2) * dt; // arestas percorridas neste quadro (igual para todos)
    let alguemChegou = false;
    for (const carro of jogo.carros) {
      if (carro.chegou) continue;
      const { caminho } = jogo.resultados[carro.alg];
      const fim = caminho.length - 1;
      carro.progresso = Math.min(carro.progresso + passo, fim);
      posicionarCarro(carro, caminho);
      if (carro.progresso >= fim) {
        carro.chegou = true;
        alguemChegou = true;
      }
    }
    if (jogo.carros.every((c) => c.chegou)) jogo.fase = 'chegou';
    if (alguemChegou) atualizarPainel();
  }
}

/** Posiciona o carrinho entre dois vértices do caminho, virado para a direção do trecho. */
function posicionarCarro(carro, caminho) {
  let a;
  let b;
  let t = 0;
  if (caminho.length < 2) {
    a = b = centro(caminho.length ? caminho[0] : jogo.origem); // caminho de um vértice só (A == B)
  } else {
    const i = Math.min(Math.floor(carro.progresso), caminho.length - 2);
    t = carro.progresso - i;
    a = pontoDaRota(caminho, i, DESLOCAMENTO_FAIXA * carro.faixa);
    b = pontoDaRota(caminho, i + 1, DESLOCAMENTO_FAIXA * carro.faixa);
    // As faixas deslocam um pouco os pontos nas curvas: o eixo principal do
    // movimento determina a vista do carro, inclusive nos trechos verticais.
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) >= Math.abs(dy)) carro.direcao = dx >= 0 ? 'direita' : 'esquerda';
    else carro.direcao = dy > 0 ? 'baixo' : 'cima';
  }
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  // Sem trecho, mantém os dois carros nas suas faixas também antes da largada.
  const [px, py] = { direita: [0, 1], esquerda: [0, -1], baixo: [-1, 0], cima: [1, 0] }[carro.direcao];
  const deslocamento = caminho.length < 2 ? DESLOCAMENTO_FAIXA * carro.faixa : 0;
  carro.x = x + px * deslocamento;
  carro.y = y + py * deslocamento;
}

/* ------------------------------------------------------------------ */
/* Desenho                                                             */
/* ------------------------------------------------------------------ */

function centro(id) {
  return {
    x: jogo.mapa.colunaDe(id) * TAM + TAM / 2,
    y: jogo.mapa.linhaDe(id) * TAM + TAM / 2,
  };
}

function desenhar() {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, tela.width, tela.height);
  ctx.drawImage(fundo, 0, 0, tela.width, tela.height); // ampliação sem suavização: pixels nítidos
  Arvores.desenhar(ctx, jogo.arvores, PIXEL, !reduzirMovimento.matches);
  // Carros ambiente e semáforos ficam por baixo da exploração e da rota, que nunca são cobertas.
  Transito.desenhar(ctx, jogo.transito, PIXEL);
  if (jogo.resultados && jogo.fase === 'explorando') {
    if (jogo.modo === 'corrida') desenharExploracaoCorrida();
    else desenharExploracao(jogo.resultados[jogo.modo]);
  }
  if (jogo.fase === 'dirigindo' || jogo.fase === 'chegou') desenharCaminhos();
  Fontes.desenhar(ctx, jogo.fontes, PIXEL);
  Obras.desenhar(ctx, jogo.obras, PIXEL);
  Brincadeiras.desenhar(ctx, jogo.brincadeiras, PIXEL);
  Pedestres.desenhar(ctx, jogo.pedestres, PIXEL);
  Ciclistas.desenhar(ctx, jogo.ciclistas, PIXEL);
  if (elMostrarGrafo.checked) desenharGrafo();
  desenharChegada(jogo.destino);
  desenharPlaca(jogo.origem, Sprites.placaA());
  // Carrinhos e identificadores ficam acima da decoração e das placas.
  desenharMarcadoresCarros();
  [...jogo.carros].sort((a, b) => a.y - b.y).forEach(desenharCarro);
}

/** Canto superior esquerdo da célula, em pixels do canvas. */
function canto(id) {
  return { x: jogo.mapa.colunaDe(id) * TAM, y: jogo.mapa.linhaDe(id) * TAM };
}

/** A célula é rua (livre ou interditada)? Fora do mapa conta como lote. */
function ehVia(l, c) {
  return jogo.mapa.dentro(l, c) && jogo.mapa.tipo(l, c) !== PREDIO;
}

/**
 * Retângulo do asfalto de uma célula, em pixels do canvas: tira as calçadas
 * (4 px da arte) dos lados que encostam em lote. Do lado de outra rua não tira
 * nada, então as células vizinhas pintadas se emendam como uma mancha só.
 */
function asfalto(id) {
  const l = jogo.mapa.linhaDe(id);
  const c = jogo.mapa.colunaDe(id);
  const recuo = 4 * PIXEL;
  const esq = ehVia(l, c - 1) ? 0 : recuo;
  const dir = ehVia(l, c + 1) ? 0 : recuo;
  const cima = ehVia(l - 1, c) ? 0 : recuo;
  const baixo = ehVia(l + 1, c) ? 0 : recuo;
  return { x: c * TAM + esq, y: l * TAM + cima, w: TAM - esq - dir, h: TAM - cima - baixo };
}

/**
 * Pinta os vértices já visitados. Os números indicam a distância na BFS
 * ou a profundidade na árvore da DFS.
 */
function desenharExploracao(resultado) {
  const { ordemVisita, distancia } = resultado;
  const n = Math.floor(jogo.revelados);
  let maxDist = 1;
  for (const d of distancia.values()) maxDist = Math.max(maxDist, d);
  const explorando = jogo.fase === 'explorando';
  for (let i = 0; i < n; i++) {
    const v = ordemVisita[i];
    const matiz = 205 + (distancia.get(v) / maxDist) * 60;
    const frente = explorando && i >= n - 6;
    const r = asfalto(v);
    ctx.fillStyle = frente ? `hsla(${matiz}, 65%, 40%, 0.7)` : `hsla(${matiz}, 55%, 28%, 0.62)`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  if (!explorando) return; // caminho achado: oculta os números para destacar a rota
  for (let i = 0; i < n; i++) {
    const v = ordemVisita[i];
    const { x, y } = canto(v);
    Sprites.numero(ctx, distancia.get(v), x + TAM / 2, y + TAM / 2, PIXEL, CORES.tinta, CORES.sombraTinta, true);
  }
}

/**
 * Corrida: as duas buscas avançam juntas. Cada uma pinta a sua metade do
 * asfalto (BFS na faixa de cima/esquerda, DFS na de baixo/direita) com a
 * cor do seu algoritmo; a frente de cada busca fica mais forte.
 */
function desenharExploracaoCorrida() {
  const metades = [];
  for (const alg of ['bfs', 'dfs']) {
    const { ordemVisita } = jogo.resultados[alg];
    const n = Math.min(Math.floor(jogo.revelados), ordemVisita.length);
    const cor = ALGORITMOS[alg].corCaminho;
    for (let i = 0; i < n; i++) {
      const r = asfalto(ordemVisita[i]);
      const deitada = r.w >= r.h;
      const meia = { x: r.x, y: r.y, w: deitada ? r.w : r.w / 2, h: deitada ? r.h / 2 : r.h };
      if (alg === 'dfs') { if (deitada) meia.y += r.h / 2; else meia.x += r.w / 2; }
      ctx.globalAlpha = i >= n - 4 && n < ordemVisita.length ? 0.85 : 0.45;
      ctx.fillStyle = cor;
      ctx.fillRect(Math.round(meia.x), Math.round(meia.y), Math.round(meia.w), Math.round(meia.h));
      metades.push({ alg, v: ordemVisita[i], cx: meia.x + meia.w / 2, cy: meia.y + meia.h / 2 });
    }
  }
  ctx.globalAlpha = 1;
  // Números de cada busca na sua metade: distância (BFS) e profundidade (DFS).
  for (const m of metades) {
    const valor = jogo.resultados[m.alg].distancia.get(m.v);
    Sprites.numero(ctx, valor, m.cx, m.cy, PIXEL, CORES.tinta, CORES.sombraTinta, true);
  }
}

/**
 * Desenha a rota de cada carrinho, como a de um GPS: uma faixa na cor do
 * algoritmo, com borda num tom mais escuro e setas andando em direção ao B.
 * Na corrida, cada rota fica na faixa da rua do seu carrinho, lado a lado.
 */
function desenharCaminhos() {
  const naCorrida = jogo.modo === 'corrida';
  ctx.save();
  ctx.globalAlpha = 0.4; // trilha discreta para não competir com os carros
  for (const carro of jogo.carros) {
    const largura = (naCorrida ? 1 : 4) * PIXEL;
    desenharRota(jogo.resultados[carro.alg].caminho, ALGORITMOS[carro.alg], DESLOCAMENTO_FAIXA * carro.faixa, largura);
  }
  ctx.restore();
}

/**
 * Linha reta entre dois pontos alinhados, feita com retângulos inteiros
 * (sem antisserrilhado). As pontas avançam meia largura, então os trechos
 * se emendam nas curvas.
 */
function linhaReta(a, b, largura, cor) {
  const meia = Math.floor(largura / PIXEL / 2) * PIXEL; // múltiplo de PIXEL: fica na grade da arte
  ctx.fillStyle = cor;
  ctx.fillRect(Math.min(a.x, b.x) - meia, Math.min(a.y, b.y) - meia, Math.abs(b.x - a.x) + largura, Math.abs(b.y - a.y) + largura);
}

/** Lado direito de quem anda de a para b. */
function ladoDireito(a, b) {
  if (b.x > a.x) return { x: 0, y: 1 };
  if (b.x < a.x) return { x: 0, y: -1 };
  if (b.y > a.y) return { x: -1, y: 0 };
  return { x: 1, y: 0 };
}

/**
 * Pontos da rota deslocados `faixa` pixels para o lado. Nas curvas o ponto vai
 * para o canto da faixa (soma dos dois deslocamentos), como uma linha paralela.
 */
function pontosDaRota(caminho, faixa) {
  return caminho.map((_, i) => pontoDaRota(caminho, i, faixa));
}

/** Compartilha a mesma geometria entre a rota pintada e o movimento do carro. */
function pontoDaRota(caminho, i, faixa) {
  const p = centro(caminho[i]);
  if (!faixa || caminho.length < 2) return p;
  const antes = i > 0 ? ladoDireito(centro(caminho[i - 1]), p) : null;
  const depois = i < caminho.length - 1 ? ladoDireito(p, centro(caminho[i + 1])) : null;
  const curva = antes && depois && (antes.x !== depois.x || antes.y !== depois.y);
  const dx = curva ? antes.x + depois.x : (antes || depois).x;
  const dy = curva ? antes.y + depois.y : (antes || depois).y;
  return { x: p.x + dx * faixa, y: p.y + dy * faixa };
}

function desenharRota(caminho, alg, faixa, largura) {
  const pontos = pontosDaRota(caminho, faixa);
  if (pontos.length === 1) pontos.push(pontos[0]);
  const trechos = (larg, cor) => {
    for (let i = 1; i < pontos.length; i++) linhaReta(pontos[i - 1], pontos[i], larg, cor);
  };
  trechos(largura + 2 * PIXEL, alg.bordaCaminho);
  trechos(largura, alg.corCaminho);
  // A DFS ganha um tracejado claro no meio: as duas rotas se distinguem também pela forma,
  // não só pela cor
  if (alg.tracejado) tracejar(pontos, alg.brilhoCaminho);

  // Setas a cada célula, deslizando na direção do B
  const fase = ((performance.now() / 1000) * 0.8) % 1;
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1];
    const b = pontos[i];
    if (a.x === b.x && a.y === b.y) continue;
    const t = fase;
    seta(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, b.x - a.x, b.y - a.y, alg.bordaCaminho, largura);
  }
}

/** Tracejado de 1 px da arte no meio da rota: 2 px pintados, 2 px vazios. */
function tracejar(pontos, cor) {
  const p = PIXEL;
  ctx.fillStyle = cor;
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1];
    const b = pontos[i];
    const passos = Math.abs(b.x - a.x + b.y - a.y) / p;
    const sx = Math.sign(b.x - a.x);
    const sy = Math.sign(b.y - a.y);
    for (let k = 0; k < passos; k++) {
      if (k % 4 >= 2) continue;
      ctx.fillRect(a.x + sx * k * p, a.y + sy * k * p, p, p);
    }
  }
}

/**
 * Seta em "V" apontando para (dx, dy), com a ponta no ponto (x, y) da grade de pixels
 * da arte. A abertura acompanha a largura da rota.
 */
function seta(x, y, dx, dy, cor, largura) {
  const p = PIXEL;
  const cx = Math.round(x / p) * p;
  const cy = Math.round(y / p) * p;
  const passos = Math.max(1, Math.floor(largura / p / 2));
  ctx.fillStyle = cor;
  for (let k = 0; k < passos; k++) {
    if (dx !== 0) {
      const px = dx > 0 ? cx - k * p : cx - p + k * p;
      ctx.fillRect(px, cy + k * p, p, p);
      ctx.fillRect(px, cy - (k + 1) * p, p, p);
    } else {
      const py = dy > 0 ? cy - k * p : cy - p + k * p;
      ctx.fillRect(cx + k * p, py, p, p);
      ctx.fillRect(cx - (k + 1) * p, py, p, p);
    }
  }
}

/** Desenha os vértices (quadradinhos) e as arestas (linhas) do grafo por cima do mapa. */
function desenharGrafo() {
  const { grafo } = jogo;
  for (const camada of [CORES.contorno, CORES.grafo]) {
    const largura = camada === CORES.contorno ? 3 * PIXEL : PIXEL;
    for (const [u, vizinhos] of grafo.adj) {
      for (const v of vizinhos) {
        if (v < u) continue; // cada aresta só uma vez
        linhaReta(centro(u), centro(v), largura, camada);
      }
    }
  }
  for (const u of grafo.adj.keys()) {
    const { x, y } = centro(u);
    ctx.fillStyle = CORES.contorno;
    ctx.fillRect(x - 3 * PIXEL, y - 3 * PIXEL, 6 * PIXEL, 6 * PIXEL);
    ctx.fillStyle = CORES.verticeGrafo;
    ctx.fillRect(x - 2 * PIXEL, y - 2 * PIXEL, 4 * PIXEL, 4 * PIXEL);
  }
}

/** Placa do A ou bandeira do B: um pouco acima da célula, como se estivesse na calçada. */
function desenharPlaca(id, sprite) {
  const { x, y } = canto(id);
  const subir = jogo.mapa.linhaDe(id) > 0 ? 5 * PIXEL : 0;
  Sprites.desenhar(ctx, sprite, x, y - subir, ESCALA_ARTE);
}

/** Linha de chegada no B, girada conforme a direção da rua (como o cavalete). */
function desenharChegada(id) {
  const l = jogo.mapa.linhaDe(id);
  const c = jogo.mapa.colunaDe(id);
  const horizontal = ehVia(l, c - 1) || ehVia(l, c + 1);
  const vertical = ehVia(l - 1, c) || ehVia(l + 1, c);
  const { x, y } = canto(id);
  Sprites.desenhar(ctx, Sprites.linhaChegada(horizontal && !vertical), x, y, ESCALA_ARTE);
}

/** Carro ampliado para ficar bem visível sobre a rua. */
function posicaoVisualCarro(carro) {
  const tamanho = 6 * PIXEL;
  const escala = tamanho / Sprites.carro(carro.alg, carro.direcao, true).width;
  const x = Math.max(0, Math.min(tela.width - tamanho, Math.round(carro.x / ESCALA_ARTE) * ESCALA_ARTE - tamanho / 2));
  const y = Math.max(0, Math.min(tela.height - tamanho, Math.round(carro.y / ESCALA_ARTE) * ESCALA_ARTE - tamanho / 2));
  return { x, y, tamanho, escala };
}

function desenharCarro(carro) {
  const { x, y, tamanho, escala } = posicaoVisualCarro(carro);
  ctx.save();
  ctx.fillStyle = 'rgba(37, 32, 45, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + tamanho / 2, y + tamanho * 0.76, tamanho * 0.34, tamanho * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  Sprites.desenhar(ctx, Sprites.carro(carro.alg, carro.direcao, true), x, y, escala);
  ctx.restore();
}

/**
 * Etiquetas seguem os carros e nunca cobrem nenhum carro nem outra etiqueta.
 * Tenta, em ordem: acima, abaixo, à direita, à esquerda e posições mais
 * afastadas (como nameplates de jogos). Um fio liga a etiqueta ao carro.
 */
function desenharMarcadoresCarros() {
  const largura = 22 * PIXEL;
  const altura = 8 * PIXEL;
  const folga = 2 * PIXEL;
  const visuais = jogo.carros.map(posicaoVisualCarro);
  const ocupados = visuais.map((v) => ({ x: v.x - PIXEL, y: v.y - PIXEL, w: v.tamanho + 2 * PIXEL, h: v.tamanho + 2 * PIXEL }));
  const colide = (r) => ocupados.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  const cabe = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= tela.width && r.y + r.h <= tela.height;
  jogo.carros.forEach((carro, i) => {
    const v = visuais[i];
    const cx = v.x + (v.tamanho - largura) / 2;
    const cy = v.y + (v.tamanho - altura) / 2;
    const candidatos = [];
    for (let k = 0; k < 4; k++) {
      const d = folga + k * (altura + PIXEL);
      candidatos.push(
        { x: cx, y: v.y - altura - d },
        { x: cx, y: v.y + v.tamanho + d },
        { x: v.x + v.tamanho + d, y: cy },
        { x: v.x - largura - d, y: cy },
      );
    }
    let r = null;
    for (const c of candidatos) {
      const t = { x: Math.round(c.x), y: Math.round(c.y), w: largura, h: altura };
      if (cabe(t) && !colide(t)) { r = t; break; }
    }
    if (!r) return; // sem espaço livre: prefere esconder a tag a cobrir o carro
    ocupados.push(r);
    const { x, y } = r;
    ctx.save();
    ctx.strokeStyle = ALGORITMOS[carro.alg].bordaCaminho;
    ctx.lineWidth = PIXEL;
    ctx.beginPath();
    ctx.moveTo(v.x + v.tamanho / 2, v.y + v.tamanho / 2);
    ctx.lineTo(Math.max(x, Math.min(x + largura, v.x + v.tamanho / 2)), Math.max(y, Math.min(y + altura, v.y + v.tamanho / 2)));
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = ALGORITMOS[carro.alg].bordaCaminho;
    ctx.fillRect(x, y, largura, altura);
    ctx.strokeStyle = '#fff5d7';
    ctx.lineWidth = PIXEL;
    ctx.strokeRect(x, y, largura, altura);
    ctx.fillStyle = '#fff5d7';
    ctx.font = `bold ${5 * PIXEL}px 'Courier New', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ALGORITMOS[carro.alg].nome, x + largura / 2, y + altura / 2);
    ctx.restore();
  });
}

/* ------------------------------------------------------------------ */
/* Painel (texto e estatísticas)                                       */
/* ------------------------------------------------------------------ */

function passos(alg) {
  const { caminho } = jogo.resultados[alg];
  return caminho.length > 0 ? caminho.length - 1 : null;
}

function atualizarPainel() {
  const { grafo, resultados, fase, modo } = jogo;
  est.vertices.textContent = grafo.numVertices;
  est.arestas.textContent = grafo.numArestas;

  // Tabela de comparação: só mostra depois que a animação da busca terminou
  const mostrar = resultados && fase !== 'explorando';
  for (const alg of ['bfs', 'dfs']) {
    const p = mostrar ? passos(alg) : null;
    est[`${alg}Visitados`].textContent = mostrar ? resultados[alg].ordemVisita.length : '–';
    est[`${alg}Caminho`].textContent = mostrar ? (p !== null ? `${p} passos` : 'não achou') : '–';
  }

  elStatus.textContent = mensagem(fase, modo);
  // Quem "fala" na caixa de diálogo, e a fase (muda a cor do indicador)
  const nomeModo = modo === 'corrida' ? 'CORRIDA' : ALGORITMOS[modo].nome;
  elFalante.textContent = nomeModo;
  elRotuloModo.textContent = `MODO: ${nomeModo}`;
  elJogo.dataset.fase = fase;
}

function mensagem(fase, modo) {
  if (fase === 'editando') return 'Monte a cidade, escolha o modo e clique em Achar caminho.';
  if (fase === 'sem-caminho') {
    return 'Sem caminho! O ponto B ficou isolado. Tire algumas barreiras e tente de novo.';
  }
  if (fase === 'explorando') {
    if (modo === 'corrida') return 'BFS (amarelo) e DFS (azul) estão explorando a cidade ao mesmo tempo...';
    return modo === 'bfs'
      ? 'A BFS está explorando a cidade em camadas, como uma mancha crescendo em volta do A...'
      : 'A DFS se enfia por um caminho até não dar mais, e só então volta (backtracking)...';
  }

  const b = passos('bfs');
  const d = passos('dfs');

  if (modo !== 'corrida') {
    const p = passos(modo);
    if (fase === 'dirigindo') return `A ${ALGORITMOS[modo].nome} achou um caminho de ${p} passos. Bora!`;
    if (modo === 'bfs') return `Chegou! ${p} passos, o menor caminho possível.`;
    return p === b
      ? `Chegou! ${p} passos. Desta vez a DFS deu sorte e achou um menor caminho.`
      : `Chegou! ${p} passos. A DFS acha um caminho, mas não o menor: a BFS faria em ${b}.`;
  }

  // Corrida
  if (fase === 'dirigindo') {
    const chegouBfs = jogo.carros.find((c) => c.alg === 'bfs').chegou;
    return chegouBfs
      ? `O carrinho vermelho (BFS) chegou em ${b} passos! O azul (DFS) ainda está dando voltas...`
      : `Corrida! Vermelho (BFS): ${b} passos × azul (DFS): ${d} passos.`;
  }
  return b < d
    ? `A BFS venceu: ${b} passos contra ${d} da DFS. A BFS sempre acha o menor caminho; a DFS só acha um caminho.`
    : `Empate: ${b} passos cada. Desta vez a DFS deu sorte, mas isso não é garantido.`;
}

/* ------------------------------------------------------------------ */
/* Entrada (mouse / toque / teclado)                                   */
/* ------------------------------------------------------------------ */

let arrastando = false;
let pintarCom = null; // tipo que o arraste com a ferramenta Obstáculo está pintando
let ultimaCelula = null;

function celulaDoEvento(e) {
  const r = tela.getBoundingClientRect();
  const c = Math.floor(((e.clientX - r.left) / r.width) * COLUNAS);
  const l = Math.floor(((e.clientY - r.top) / r.height) * LINHAS);
  return jogo.mapa.dentro(l, c) ? { l, c, id: jogo.mapa.id(l, c) } : null;
}

function aplicarFerramenta(cel, inicioDoClique) {
  if (jogo.ferramenta === 'mover' || jogo.ferramenta === 'nenhuma') return;
  const { mapa } = jogo;
  const { l, c, id } = cel;

  if (jogo.ferramenta === 'obstaculo') {
    if (id === jogo.origem || id === jogo.destino) return;
    if (inicioDoClique) pintarCom = mapa.tipo(l, c) === RUA ? BARREIRA : RUA;
    if (mapa.tipo(l, c) === pintarCom) return;
    mapa.definir(l, c, pintarCom);
  } else {
    const ehA = jogo.ferramenta === 'a';
    if (id === (ehA ? jogo.destino : jogo.origem)) return; // A e B não podem ficar no mesmo lugar
    mapa.definir(l, c, RUA);
    if (ehA) jogo.origem = id;
    else jogo.destino = id;
  }
  reiniciar();
}

tela.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || jogo.ferramenta === 'mover' || jogo.ferramenta === 'nenhuma') return;
  const cel = celulaDoEvento(e);
  if (!cel) return;
  arrastando = true;
  ultimaCelula = cel.id;
  tela.setPointerCapture(e.pointerId);
  aplicarFerramenta(cel, true);
});

tela.addEventListener('pointermove', (e) => {
  if (!arrastando) return;
  const cel = celulaDoEvento(e);
  if (!cel || cel.id === ultimaCelula) return;
  ultimaCelula = cel.id;
  aplicarFerramenta(cel, false);
});

const pararArraste = () => {
  arrastando = false;
};
tela.addEventListener('pointerup', pararArraste);
tela.addEventListener('pointercancel', pararArraste);
tela.addEventListener('lostpointercapture', pararArraste);
tela.addEventListener('toque-mapa', (e) => {
  const cel = celulaDoEvento(e.detail);
  if (cel) aplicarFerramenta(cel, true);
});

document.querySelectorAll('input[name="ferramenta"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    jogo.ferramenta = radio.value;
    visaoMapa.ativarMovimento(radio.value === 'mover');
  });
  // Clicar de novo na Barreira (já ativa) a desativa: o clique no mapa deixa de pôr barreiras.
  // O input cobre o botão inteiro, então o pointerdown dele diz se já estava ativa.
  radio.addEventListener('pointerdown', () => { radio.dataset.estava = radio.checked ? '1' : ''; });
  radio.addEventListener('click', () => {
    const estava = radio.dataset.estava === '1';
    radio.dataset.estava = '';
    if (radio.value === 'obstaculo' && estava) {
      radio.checked = false;
      jogo.ferramenta = 'nenhuma';
      visaoMapa.ativarMovimento(false);
    }
  });
});

document.querySelectorAll('input[name="modo"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    jogo.modo = radio.value;
    reiniciar();
  });
});

document.getElementById('btn-rodar').addEventListener('click', rodarBusca);
document.getElementById('btn-reiniciar').addEventListener('click', reiniciar);
document.getElementById('btn-cidade').addEventListener('click', novaCidade);
document.getElementById('btn-limpar').addEventListener('click', () => {
  jogo.mapa.limparBarreiras();
  reiniciar();
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    rodarBusca();
  }
});

/* ------------------------------------------------------------------ */
/* Início                                                              */
/* ------------------------------------------------------------------ */

// Ícones em pixel art dos botões e do texto (mesma arte do mapa)
Sprites.pintarIcones();

// O navegador pode lembrar quais opções estavam marcadas ao recarregar a página
jogo.ferramenta = (document.querySelector('input[name="ferramenta"]:checked') || { value: 'nenhuma' }).value;
visaoMapa.ativarMovimento(jogo.ferramenta === 'mover');
jogo.modo = document.querySelector('input[name="modo"]:checked').value;
// A primeira cidade espera a fonte de pixel carregar: a altura da barra muda com
// ela, e a largura do mapa é calculada pela área que sobra
Promise.all([document.fonts.ready, Vegetacao.carregar()]).then(() => {
  novaCidade();
  requestAnimationFrame(quadro);
}).catch((erro) => {
  elStatus.textContent = 'Não foi possível carregar a cidade. Recarregue a página.';
  console.error(erro);
});

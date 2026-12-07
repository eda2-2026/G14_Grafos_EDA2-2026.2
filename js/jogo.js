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
function ajustarTela() {
  const { width, height } = areaMapa.getBoundingClientRect();
  const escala = Math.min(width / tela.width, height / tela.height);
  if (!(escala > 0)) return;
  tela.style.width = `${Math.floor(tela.width * escala)}px`;
  tela.style.height = `${Math.floor(tela.height * escala)}px`;
}
new ResizeObserver(ajustarTela).observe(areaMapa);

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
  const linhas = Math.round(linhasOriginais - 0.3 * (linhasOriginais - linhasCompactas));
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

const elJogo = document.getElementById('jogo');
const elFalante = document.getElementById('falante');
const elRotuloModo = document.getElementById('rotulo-modo');

const elStatus = document.getElementById('status');
const elVelocidade = document.getElementById('velocidade');
const elMostrarGrafo = document.getElementById('chk-grafo');
const elPausar = document.getElementById('btn-pausar');
const elPasso = document.getElementById('btn-passo');
const paineisBusca = Object.fromEntries(['bfs', 'dfs'].map((alg) => [alg, {
  painel: document.getElementById(`painel-${alg}`),
  operacao: document.getElementById(`${alg}-operacao`),
  fronteira: document.getElementById(`${alg}-fronteira`),
}]));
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
//   'explorando'  -> operações reais da fila/pilha, inclusive na corrida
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
  buscas: {}, // estado visual de cada sequência de eventos
  pausado: false,
  acumulado: 0,
  carros: [],
  semente: 1, // sorteia a decoração da cidade (prédios, parques, árvores)
  pedestres: [], // pessoas andando nas calçadas (só enfeite, ver pedestres.js)
};

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

function algoritmosDoModo() {
  return jogo.modo === 'corrida' ? ['bfs', 'dfs'] : [jogo.modo];
}

/** Gera cidades até sair uma em que exista caminho de A até B. */
function novaCidade() {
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
  jogo.pedestres = Pedestres.criar(mapa);
  reiniciar();
}

function cidadeDidatica() {
  redimensionar(9, 15);
  Object.assign(jogo, jogo.mapa.carregarDidatico());
  jogo.semente = 14;
  jogo.pedestres = Pedestres.criar(jogo.mapa);
  reiniciar();
}

/** Volta para a fase de edição, refazendo o grafo a partir do mapa atual. */
function reiniciar() {
  jogo.grafo = jogo.mapa.paraGrafo();
  desenharCenario(ctxFundo, jogo.mapa, jogo.semente, jogo.origem, jogo.destino);
  Pedestres.ajustar(jogo.pedestres, jogo.mapa);
  jogo.fase = 'editando';
  jogo.resultados = null;
  jogo.buscas = {};
  jogo.pausado = false;
  jogo.acumulado = 0;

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
  for (const alg of algoritmosDoModo()) {
    jogo.buscas[alg] = {
      indice: 0, descobertos: new Set(), visitados: new Set(),
      fronteira: [], frente: 0, atual: null, evento: null, retornos: 0,
    };
  }
  jogo.fase = 'explorando';
  atualizarPainel();
}

/** Reproduz uma operação registrada pelo algoritmo, sem inventar saltos ou retornos. */
function avancarBusca() {
  for (const alg of algoritmosDoModo()) {
    const estado = jogo.buscas[alg];
    const evento = jogo.resultados[alg].eventos[estado.indice];
    if (!evento) continue;
    estado.indice++;
    estado.evento = evento;
    const { tipo, vertice } = evento;
    if (tipo === 'descobrir') {
      estado.descobertos.add(vertice);
      estado.fronteira.push(vertice);
    } else if (tipo === 'visitar') {
      estado.visitados.add(vertice);
      estado.atual = vertice;
      if (alg === 'bfs') estado.frente++;
    } else if (tipo === 'voltar') {
      estado.fronteira.pop();
      estado.atual = vertice;
      estado.retornos++;
    } else if (tipo === 'encerrar') {
      estado.fronteira.pop();
      estado.atual = null;
    }
  }
  if (algoritmosDoModo().every((alg) => jogo.buscas[alg].indice >= jogo.resultados[alg].eventos.length)) {
    jogo.fase = jogo.resultados.bfs.caminho.length ? 'dirigindo' : 'sem-caminho';
    jogo.carros.forEach((carro) => posicionarCarro(carro, jogo.resultados[carro.alg].caminho));
  }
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
  Pedestres.atualizar(jogo.pedestres, jogo.mapa, dt);
  if (jogo.pausado) return;

  if (jogo.fase === 'explorando') {
    jogo.acumulado += vel * 4 * dt;
    while (jogo.acumulado >= 1 && jogo.fase === 'explorando') {
      jogo.acumulado--;
      avancarBusca();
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
    // As ruas só ligam vizinhos de cima, de baixo e dos lados: cada trecho tem uma das 4 direções
    if (b.x > a.x) carro.direcao = 'direita';
    else if (b.x < a.x) carro.direcao = 'esquerda';
    else if (b.y > a.y) carro.direcao = 'baixo';
    else carro.direcao = 'cima';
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
  if (elMostrarGrafo.checked) desenharGrafo();
  if (jogo.resultados) {
    for (const alg of algoritmosDoModo()) desenharExploracao(alg);
  }
  if (jogo.fase === 'dirigindo' || jogo.fase === 'chegou') desenharCaminhos();
  Pedestres.desenhar(ctx, jogo.pedestres, PIXEL);
  desenharPlaca(jogo.destino, Sprites.bandeiraB());
  desenharPlaca(jogo.origem, Sprites.placaA());
  // Carrinhos e identificadores ficam acima da decoração e das placas.
  [...jogo.carros].sort((a, b) => a.y - b.y).forEach(desenharCarro);
  desenharMarcadoresCarros();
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

/** Árvore de descoberta, fronteira e vértice atual; só usa eventos já reproduzidos. */
function desenharExploracao(alg) {
  const estado = jogo.buscas[alg];
  const { distancia, pai } = jogo.resultados[alg];
  const cores = ALGORITMOS[alg];
  const corrida = jogo.modo === 'corrida';
  const deslocamento = corrida ? (alg === 'bfs' ? -3 : 3) * PIXEL : 0;
  const ponto = (v) => { const p = centro(v); return { x: p.x + deslocamento, y: p.y }; };
  for (const v of estado.visitados) {
    const r = asfalto(v);
    ctx.fillStyle = alg === 'bfs' ? 'rgba(110, 75, 20, 0.5)' : 'rgba(31, 69, 96, 0.5)';
    ctx.fillRect(r.x + (corrida && alg === 'dfs' ? r.w / 2 : 0), r.y, corrida ? r.w / 2 : r.w, r.h);
  }
  for (const v of estado.descobertos) {
    const u = pai.get(v);
    if (u == null) continue;
    linhaReta(ponto(u), ponto(v), 3 * PIXEL, cores.bordaCaminho);
    linhaReta(ponto(u), ponto(v), PIXEL, cores.corCaminho);
  }
  const evento = estado.evento;
  if (jogo.fase === 'explorando' && evento?.tipo === 'voltar') {
    const a = ponto(evento.de);
    const b = ponto(evento.vertice);
    linhaReta(a, b, 2 * PIXEL, '#ff9870');
    seta((a.x + b.x) / 2, (a.y + b.y) / 2, b.x - a.x, b.y - a.y, '#fff5d7', 4 * PIXEL);
  }
  for (const v of estado.descobertos) {
    const { x, y } = ponto(v);
    ctx.fillStyle = cores.corCaminho;
    ctx.fillRect(x - 2 * PIXEL, y - 2 * PIXEL, 4 * PIXEL, 4 * PIXEL);
    ctx.fillStyle = estado.visitados.has(v) ? cores.corCaminho : cores.bordaCaminho;
    ctx.fillRect(x - PIXEL, y - PIXEL, 2 * PIXEL, 2 * PIXEL);
    if (v === estado.atual) {
      ctx.strokeStyle = CORES.tinta;
      ctx.lineWidth = PIXEL;
      ctx.strokeRect(x - 3 * PIXEL, y - 3 * PIXEL, 6 * PIXEL, 6 * PIXEL);
    }
    if (estado.visitados.has(v)) {
      Sprites.numero(ctx, distancia.get(v), x, y + 5 * PIXEL, corrida ? PIXEL / 2 : PIXEL, CORES.tinta, CORES.sombraTinta, true);
    }
  }
}

/**
 * Desenha a rota de cada carrinho, como a de um GPS: uma faixa na cor do
 * algoritmo, com borda num tom mais escuro e setas andando em direção ao B.
 * Na corrida, cada rota fica na faixa da rua do seu carrinho, lado a lado.
 */
function desenharCaminhos() {
  const naCorrida = jogo.modo === 'corrida';
  for (const carro of jogo.carros) {
    const largura = (naCorrida ? 1 : 4) * PIXEL;
    desenharRota(jogo.resultados[carro.alg].caminho, ALGORITMOS[carro.alg], DESLOCAMENTO_FAIXA * carro.faixa, largura);
  }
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
    ctx.save();
    ctx.font = `bold ${3 * PIXEL}px 'Courier New', monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = PIXEL;
    ctx.strokeStyle = CORES.contorno;
    ctx.fillStyle = CORES.tinta;
    ctx.strokeText(`v${u}`, x, y - 4 * PIXEL);
    ctx.fillText(`v${u}`, x, y - 4 * PIXEL);
    ctx.restore();
  }
}

/** Placa do A ou bandeira do B: um pouco acima da célula, como se estivesse na calçada. */
function desenharPlaca(id, sprite) {
  const { x, y } = canto(id);
  const subir = jogo.mapa.linhaDe(id) > 0 ? 5 * PIXEL : 0;
  Sprites.desenhar(ctx, sprite, x, y - subir, ESCALA_ARTE);
}

/** O sprite inteiro, incluindo o contorno, cabe na largura de uma faixa. */
function posicaoVisualCarro(carro) {
  const tamanho = 4 * PIXEL;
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

/** Etiquetas seguem os carros; na corrida, evitam se sobrepor na mesma rua. */
function desenharMarcadoresCarros() {
  const etiquetas = [];
  const largura = 22 * PIXEL;
  const altura = 8 * PIXEL;
  for (const carro of jogo.carros) {
    const visual = posicaoVisualCarro(carro);
    let x = visual.x + (visual.tamanho - largura) / 2;
    let y = visual.y - altura - PIXEL;
    if (y < PIXEL) y = visual.y + visual.tamanho + PIXEL;
    x = Math.max(PIXEL, Math.min(tela.width - largura - PIXEL, x));
    y = Math.max(PIXEL, Math.min(tela.height - altura - PIXEL, y));
    for (const anterior of etiquetas) {
      if (x < anterior.x + largura && x + largura > anterior.x
        && y < anterior.y + altura && y + altura > anterior.y) {
        const abaixo = anterior.y + altura + PIXEL;
        y = abaixo + altura < tela.height ? abaixo : anterior.y - altura - PIXEL;
      }
    }
    etiquetas.push({ x, y });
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
  }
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
    est[`${alg}Visitados`].textContent = mostrar ? resultados[alg].ordemVisita.length : (jogo.buscas[alg]?.visitados.size ?? '–');
    est[`${alg}Caminho`].textContent = mostrar ? (p !== null ? `${p} passos` : 'não achou') : '–';
  }
  atualizarPaineisBusca();
  const animando = fase === 'explorando' || fase === 'dirigindo';
  elPausar.disabled = !animando;
  elPausar.textContent = jogo.pausado ? 'Continuar' : 'Pausar';
  elPausar.setAttribute('aria-pressed', String(jogo.pausado));
  elPasso.disabled = fase !== 'explorando' && fase !== 'editando';

  elStatus.textContent = (animando && jogo.pausado ? 'Pausado. ' : '') + mensagem(fase, modo);
  // Quem "fala" na caixa de diálogo, e a fase (muda a cor do indicador)
  const nomeModo = modo === 'corrida' ? 'CORRIDA' : ALGORITMOS[modo].nome;
  elFalante.textContent = nomeModo;
  elRotuloModo.textContent = `MODO: ${nomeModo}`;
  elJogo.dataset.fase = fase;
}

function atualizarPaineisBusca() {
  for (const alg of ['bfs', 'dfs']) {
    const painel = paineisBusca[alg];
    painel.painel.hidden = !algoritmosDoModo().includes(alg);
    const estado = jogo.buscas[alg];
    if (!estado) {
      painel.operacao.textContent = alg === 'bfs'
        ? 'Explora por camadas e garante o menor número de arestas.'
        : 'Aprofunda um ramo; volta pela aresta quando ele se esgota.';
      painel.fronteira.textContent = alg === 'bfs' ? 'Fila vazia' : 'Pilha vazia';
      continue;
    }
    const { evento } = estado;
    const concluido = estado.indice >= jogo.resultados[alg].eventos.length;
    const v = evento ? `v${evento.vertice}` : 'A';
    const textos = {
      descobrir: `${v} ${alg === 'bfs' ? 'entrou na fila' : 'entrou na pilha de chamadas'}.`,
      visitar: `${alg === 'bfs' ? 'Retira da fila e visita' : 'Visita'} ${v} (${alg === 'bfs' ? 'distância' : 'profundidade'} ${jogo.resultados[alg].distancia.get(evento?.vertice)}).`,
      voltar: `Retorno: v${evento?.de} → ${v}; o ramo se esgotou. Retornos: ${estado.retornos}.`,
      encerrar: 'Pilha esvaziada: todo o componente de A foi explorado.',
    };
    painel.operacao.textContent = concluido
      ? `${jogo.resultados[alg].caminho.length ? 'B encontrado' : 'B inacessível'}. ${estado.visitados.size} visitados${alg === 'dfs' ? `; ${estado.retornos} retornos` : ''}.`
      : (textos[evento?.tipo] || 'Aguardando a primeira operação.');
    const inicio = alg === 'bfs' ? estado.frente : 0;
    const tamanho = estado.fronteira.length - inicio;
    const limite = 8;
    const visiveis = alg === 'bfs'
      ? estado.fronteira.slice(inicio, inicio + limite)
      : estado.fronteira.slice(-limite);
    const lista = visiveis.map((id) => `v${id}`).join(' → ');
    const reticencias = tamanho > limite;
    painel.fronteira.textContent = `${alg === 'bfs' ? 'Frente' : 'Base'} [${reticencias && alg === 'dfs' ? '… → ' : ''}${lista}${reticencias && alg === 'bfs' ? ' → …' : ''}] ${alg === 'bfs' ? 'fim' : 'topo'} · ${tamanho} ${alg === 'bfs' ? 'na fila' : 'na pilha'}`;
  }
}

function mensagem(fase, modo) {
  if (fase === 'editando') return 'Escolha BFS, DFS ou Corrida. Use Mapa didático para comparar o atalho e os becos, ou edite a cidade.';
  if (fase === 'sem-caminho') {
    return 'Sem caminho! O ponto B ficou isolado. Tire algumas barreiras e tente de novo.';
  }
  if (fase === 'explorando') {
    if (modo === 'corrida') return 'Duas buscas no mesmo grafo: BFS expande camadas com uma fila; DFS aprofunda ramos com uma pilha. Os carros partem depois das buscas.';
    return modo === 'bfs'
      ? 'A BFS está explorando a cidade em camadas, como uma mancha crescendo em volta do A...'
      : 'A DFS se enfia por um caminho até não dar mais, e só então volta (backtracking)...';
  }

  const b = passos('bfs');
  const d = passos('dfs');

  if (modo !== 'corrida') {
    const p = passos(modo);
    if (fase === 'dirigindo') return `Busca concluída. O carro agora percorre o caminho de ${p} arestas encontrado pela ${ALGORITMOS[modo].nome}.`;
    if (modo === 'bfs') return `Chegou! ${p} passos, o menor caminho possível.`;
    return p === b
      ? `Chegou! ${p} passos. Desta vez a DFS deu sorte e achou um menor caminho.`
      : `Chegou! ${p} passos. Neste mapa a DFS encontrou um caminho maior: a BFS faria em ${b}.`;
  }

  // Corrida
  if (fase === 'dirigindo') {
    const chegouBfs = jogo.carros.find((c) => c.alg === 'bfs').chegou;
    return chegouBfs
      ? `O carrinho vermelho (BFS) chegou em ${b} passos! O azul (DFS) ainda está dando voltas...`
      : `Corrida das rotas, com a mesma velocidade: BFS ${b} arestas × DFS ${d}. O tamanho da rota não mede o tempo de busca.`;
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

document.querySelectorAll('input[name="ferramenta"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    jogo.ferramenta = radio.value;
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
document.getElementById('btn-didatico').addEventListener('click', cidadeDidatica);

function alternarPausa() {
  if (jogo.fase !== 'explorando' && jogo.fase !== 'dirigindo') return;
  jogo.pausado = !jogo.pausado;
  jogo.acumulado = 0;
  atualizarPainel();
}

elPausar.addEventListener('click', alternarPausa);
elPasso.addEventListener('click', () => {
  if (jogo.fase === 'editando') rodarBusca();
  if (jogo.fase !== 'explorando') return;
  jogo.pausado = true;
  jogo.acumulado = 0;
  avancarBusca();
});
document.getElementById('btn-limpar').addEventListener('click', () => {
  jogo.mapa.limparBarreiras();
  reiniciar();
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    if (jogo.fase === 'explorando' || jogo.fase === 'dirigindo') alternarPausa();
    else rodarBusca();
  }
});

/* ------------------------------------------------------------------ */
/* Início                                                              */
/* ------------------------------------------------------------------ */

// Ícones em pixel art dos botões, do texto e do cabeçalho (mesma arte do mapa)
Sprites.pintarIcones();

// O navegador pode lembrar quais opções estavam marcadas ao recarregar a página
jogo.ferramenta = document.querySelector('input[name="ferramenta"]:checked').value;
jogo.modo = document.querySelector('input[name="modo"]:checked').value;
// A primeira cidade espera a fonte de pixel carregar: a altura da barra muda com
// ela, e a largura do mapa é calculada pela área que sobra
Promise.all([document.fonts.ready, Seedgrown.carregar(), MichaelsTrees.carregar()]).then(() => {
  desenharRetrato();
  novaCidade();
  requestAnimationFrame(quadro);
}).catch((erro) => {
  elStatus.textContent = 'Não foi possível carregar a cidade. Recarregue a página.';
  console.error(erro);
});

/** Retrato do cabeçalho: dois tiles de 32 px com o carrinho na esquina. */
function desenharRetrato() {
  const cv = document.getElementById('retrato');
  cv.width = cv.height = 2 * TILE;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const mini = new Mapa(2, 2);
  mini.definir(0, 0, PREDIO);
  desenharCenario(g, mini, 7, null, null);
  g.save();
  g.scale(TILE / 16, TILE / 16);
  gramado((x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); }, 16, 16, Cidade.aleatorio(7));
  g.restore();
  g.drawImage(Sprites.arvore('carvalhoFlorido', 7, TILE), 0, 0);
  g.drawImage(Sprites.carro('bfs', 'direita'), 18, 30);
}

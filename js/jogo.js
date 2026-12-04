/**
 * jogo.js
 *
 * Parte visual e interativa: desenha a cidade no canvas, trata cliques,
 * roda as buscas (grafo.js) e anima os carrinhos pelos caminhos encontrados.
 */

const LINHAS = 13;
const COLUNAS = 22;

const tela = document.getElementById('tela');
const ctx = tela.getContext('2d');
const TAM = tela.width / COLUNAS; // tamanho de cada célula em pixels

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
  grama: '#8fbf6a',
  asfalto: '#4a4e5a',
  faixa: '#e9e4d4',
  predios: ['#f4a261', '#e9c46a', '#a8dadc', '#cdb4db', '#ffafcc', '#bde0fe'],
  janela: 'rgba(255, 255, 255, 0.55)',
  origem: '#2a9d8f',
  destino: '#e63946',
};

// Cada algoritmo tem seu carrinho e a cor do caminho que ele desenha.
const ALGORITMOS = {
  bfs: { nome: 'BFS', buscar: bfs, corCarro: '#e63946', corCaminho: '#ffd60a' },
  dfs: { nome: 'DFS', buscar: dfs, corCarro: '#3a86ff', corCaminho: '#4cc9f0' },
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
  revelados: 0, // quantos vértices da ordem de visita já apareceram na tela
  carros: [],
};

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

function algoritmosDoModo() {
  return jogo.modo === 'corrida' ? ['bfs', 'dfs'] : [jogo.modo];
}

/** Gera cidades até sair uma em que exista caminho de A até B. */
function novaCidade() {
  const { mapa } = jogo;
  jogo.origem = mapa.id(0, 0);
  jogo.destino = mapa.id(LINHAS - 1, COLUNAS - 1);
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    mapa.gerarCidade();
    mapa.definir(0, 0, RUA);
    mapa.definir(LINHAS - 1, COLUNAS - 1, RUA);
    if (bfs(mapa.paraGrafo(), jogo.origem, jogo.destino).caminho.length > 0) break;
  }
  reiniciar();
}

/** Volta para a fase de edição, refazendo o grafo a partir do mapa atual. */
function reiniciar() {
  jogo.grafo = jogo.mapa.paraGrafo();
  jogo.fase = 'editando';
  jogo.resultados = null;
  jogo.revelados = 0;

  // Na corrida cada carrinho anda numa "faixa" da rua, para não ficarem um em cima do outro
  const naCorrida = jogo.modo === 'corrida';
  jogo.carros = algoritmosDoModo().map((alg, i) => ({
    alg,
    faixa: naCorrida ? (i === 0 ? -1 : 1) * TAM * 0.2 : 0,
    progresso: 0, // quantas arestas do caminho já percorreu (fracionário)
    angulo: 0,
    x: 0,
    y: 0,
    chegou: false,
  }));
  jogo.carros.forEach((carro) => posicionarCarro(carro, [jogo.origem], 0));
  atualizarPainel();
}

/** Roda as duas buscas (para a tabela de comparação) e começa a animação do modo atual. */
function rodarBusca() {
  reiniciar();
  jogo.resultados = {
    bfs: bfs(jogo.grafo, jogo.origem, jogo.destino),
    dfs: dfs(jogo.grafo, jogo.origem, jogo.destino),
  };
  if (jogo.modo === 'corrida') {
    // BFS e DFS alcançam exatamente os mesmos vértices, então basta olhar uma delas
    jogo.fase = jogo.resultados.bfs.caminho.length > 0 ? 'dirigindo' : 'sem-caminho';
  } else {
    jogo.fase = 'explorando';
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

  if (jogo.fase === 'explorando') {
    const { ordemVisita, caminho } = jogo.resultados[jogo.modo];
    jogo.revelados += vel * 12 * dt; // vértices revelados por segundo
    if (jogo.revelados >= ordemVisita.length) {
      jogo.revelados = ordemVisita.length;
      jogo.fase = caminho.length > 0 ? 'dirigindo' : 'sem-caminho';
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
      posicionarCarro(carro, caminho, dt);
      if (carro.progresso >= fim) {
        carro.chegou = true;
        alguemChegou = true;
      }
    }
    if (jogo.carros.every((c) => c.chegou)) jogo.fase = 'chegou';
    if (alguemChegou) atualizarPainel();
  }
}

/** Posiciona o carrinho entre dois vértices do caminho e gira na direção certa. */
function posicionarCarro(carro, caminho, dt) {
  let a;
  let b;
  let t = 0;
  if (caminho.length < 2) {
    a = b = centro(caminho[0]); // caminho de um vértice só (A == B)
  } else {
    const i = Math.min(Math.floor(carro.progresso), caminho.length - 2);
    t = carro.progresso - i;
    a = centro(caminho[i]);
    b = centro(caminho[i + 1]);

    // Gira suavemente pelo menor ângulo até a direção do trecho atual
    const alvo = Math.atan2(b.y - a.y, b.x - a.x);
    let diff = alvo - carro.angulo;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    carro.angulo += diff * Math.min(1, dt * 14);
  }
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  // Desloca o carrinho para o lado (perpendicular à direção), para ficar na sua faixa
  carro.x = x - Math.sin(carro.angulo) * carro.faixa;
  carro.y = y + Math.cos(carro.angulo) * carro.faixa;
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
  ctx.clearRect(0, 0, tela.width, tela.height);
  desenharCidade();
  if (jogo.resultados && jogo.modo !== 'corrida') desenharExploracao(jogo.resultados[jogo.modo]);
  if (jogo.fase === 'dirigindo' || jogo.fase === 'chegou') desenharCaminhos();
  if (elMostrarGrafo.checked) desenharGrafo();
  desenharMarcador(jogo.origem, 'A', CORES.origem);
  desenharMarcador(jogo.destino, 'B', CORES.destino);
  for (const carro of jogo.carros) {
    desenharCarro(carro.x, carro.y, carro.angulo, ALGORITMOS[carro.alg].corCarro);
  }
}

function desenharCidade() {
  const { mapa } = jogo;
  for (let l = 0; l < mapa.linhas; l++) {
    for (let c = 0; c < mapa.colunas; c++) {
      const x = c * TAM;
      const y = l * TAM;
      const tipo = mapa.tipo(l, c);
      if (tipo === PREDIO) {
        desenharPredio(x, y, mapa.id(l, c));
      } else {
        ctx.fillStyle = CORES.asfalto;
        ctx.fillRect(x, y, TAM, TAM);
        desenharFaixa(l, c, x, y);
        if (tipo === BARREIRA) desenharCone(x, y);
      }
    }
  }
}

function desenharPredio(x, y, id) {
  ctx.fillStyle = CORES.grama;
  ctx.fillRect(x, y, TAM, TAM);
  const m = TAM * 0.12;
  ctx.fillStyle = CORES.predios[(id * 7) % CORES.predios.length];
  retanguloArredondado(x + m, y + m, TAM - 2 * m, TAM - 2 * m, 4);
  ctx.fill();
  // janelinhas
  ctx.fillStyle = CORES.janela;
  const j = TAM * 0.16;
  for (const dx of [0.3, 0.55]) {
    for (const dy of [0.3, 0.55]) {
      ctx.fillRect(x + TAM * dx, y + TAM * dy, j, j);
    }
  }
}

/** Faixa tracejada no meio da rua, na direção em que ela continua. */
function desenharFaixa(l, c, x, y) {
  const { mapa } = jogo;
  const passavel = (ll, cc) => mapa.dentro(ll, cc) && mapa.tipo(ll, cc) !== PREDIO;
  const horizontal = passavel(l, c - 1) || passavel(l, c + 1);
  const vertical = passavel(l - 1, c) || passavel(l + 1, c);
  if (horizontal === vertical) return; // cruzamento ou rua isolada: sem faixa

  ctx.strokeStyle = CORES.faixa;
  ctx.lineWidth = 2;
  ctx.setLineDash([TAM * 0.2, TAM * 0.3]);
  ctx.lineDashOffset = -TAM * 0.15;
  ctx.beginPath();
  if (horizontal) {
    ctx.moveTo(x, y + TAM / 2);
    ctx.lineTo(x + TAM, y + TAM / 2);
  } else {
    ctx.moveTo(x + TAM / 2, y);
    ctx.lineTo(x + TAM / 2, y + TAM);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function desenharCone(x, y) {
  const cx = x + TAM / 2;
  ctx.fillStyle = '#f77f00';
  ctx.beginPath();
  ctx.moveTo(cx, y + TAM * 0.15);
  ctx.lineTo(x + TAM * 0.75, y + TAM * 0.8);
  ctx.lineTo(x + TAM * 0.25, y + TAM * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + TAM * 0.36, y + TAM * 0.45, TAM * 0.28, TAM * 0.1);
  ctx.fillStyle = '#d62828';
  ctx.fillRect(x + TAM * 0.18, y + TAM * 0.8, TAM * 0.64, TAM * 0.08);
}

/**
 * Pinta os vértices já visitados pela busca, na ordem em que ela visitou.
 * O número em cada rua é a distância até A (BFS) ou a profundidade na árvore (DFS).
 */
function desenharExploracao(resultado) {
  const { ordemVisita, distancia } = resultado;
  const n = Math.floor(jogo.revelados);
  let maxDist = 1;
  for (const d of distancia.values()) maxDist = Math.max(maxDist, d);

  ctx.font = `600 ${Math.round(TAM * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const v = ordemVisita[i];
    const d = distancia.get(v);
    const x = jogo.mapa.colunaDe(v) * TAM;
    const y = jogo.mapa.linhaDe(v) * TAM;
    const matiz = 190 + (d / maxDist) * 90; // azul -> roxo conforme a distância
    ctx.fillStyle = `hsla(${matiz}, 80%, 60%, 0.45)`;
    ctx.fillRect(x + 1, y + 1, TAM - 2, TAM - 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(d, x + TAM / 2, y + TAM / 2);
  }
}

/**
 * Desenha o caminho de cada carrinho. Na corrida, o da DFS vai por baixo e mais
 * grosso, e o da BFS por cima e mais fino, para os dois aparecerem onde se cruzam.
 */
function desenharCaminhos() {
  const naCorrida = jogo.modo === 'corrida';
  const ordem = naCorrida ? ['dfs', 'bfs'] : [jogo.modo];
  for (const alg of ordem) {
    const largura = !naCorrida ? 0.22 : alg === 'dfs' ? 0.34 : 0.14;
    desenharLinha(jogo.resultados[alg].caminho, ALGORITMOS[alg].corCaminho, TAM * largura);
  }
}

function desenharLinha(caminho, cor, largura) {
  ctx.strokeStyle = cor;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = largura;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  caminho.forEach((v, i) => {
    const { x, y } = centro(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Desenha os vértices (bolinhas) e as arestas (linhas) do grafo por cima do mapa. */
function desenharGrafo() {
  const { grafo } = jogo;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [u, vizinhos] of grafo.adj) {
    const a = centro(u);
    for (const v of vizinhos) {
      if (v < u) continue; // cada aresta só uma vez
      const b = centro(v);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
  }
  ctx.stroke();

  ctx.fillStyle = '#fff';
  for (const u of grafo.adj.keys()) {
    const { x, y } = centro(u);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharMarcador(id, letra, cor) {
  const { x, y } = centro(id);
  ctx.fillStyle = cor;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, TAM * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${Math.round(TAM * 0.4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letra, x, y + 1);
}

/** Carrinho visto de cima, com a frente apontando para `angulo`. */
function desenharCarro(x, y, angulo, cor) {
  const comp = TAM * 0.78;
  const larg = TAM * 0.48;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);

  // sombra
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  retanguloArredondado(-comp / 2 + 2, -larg / 2 + 3, comp, larg, larg * 0.3);
  ctx.fill();

  // rodas
  ctx.fillStyle = '#1b1b1b';
  const rc = comp * 0.22;
  const rl = larg * 0.2;
  for (const dx of [-comp * 0.28, comp * 0.28]) {
    for (const dy of [-larg / 2, larg / 2]) {
      ctx.fillRect(dx - rc / 2, dy - rl / 2, rc, rl);
    }
  }

  // carroceria
  ctx.fillStyle = cor;
  retanguloArredondado(-comp / 2, -larg / 2, comp, larg, larg * 0.3);
  ctx.fill();

  // vidros (frente = lado +x)
  ctx.fillStyle = '#bde0fe';
  retanguloArredondado(comp * 0.06, -larg * 0.36, comp * 0.2, larg * 0.72, 3);
  ctx.fill();
  retanguloArredondado(-comp * 0.38, -larg * 0.32, comp * 0.14, larg * 0.64, 3);
  ctx.fill();

  // faróis
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(comp / 2 - 3, -larg * 0.4, 3, larg * 0.2);
  ctx.fillRect(comp / 2 - 3, larg * 0.2, 3, larg * 0.2);

  ctx.restore();
}

function retanguloArredondado(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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
}

function mensagem(fase, modo) {
  if (fase === 'editando') return 'Monte a cidade, escolha o modo e clique em ▶ Achar caminho.';
  if (fase === 'sem-caminho') {
    return 'Sem caminho! 😵 O ponto B ficou isolado. Tire algumas barreiras e tente de novo.';
  }
  if (fase === 'explorando') {
    return modo === 'bfs'
      ? 'A BFS está explorando a cidade em camadas, como uma mancha crescendo em volta do A...'
      : 'A DFS se enfia por um caminho até não dar mais, e só então volta (backtracking)...';
  }

  const b = passos('bfs');
  const d = passos('dfs');

  if (modo !== 'corrida') {
    const p = passos(modo);
    if (fase === 'dirigindo') return `A ${ALGORITMOS[modo].nome} achou um caminho de ${p} passos. Bora! 🚗💨`;
    if (modo === 'bfs') return `Chegou! 🏁 ${p} passos, o menor caminho possível.`;
    return p === b
      ? `Chegou! 🏁 ${p} passos. Desta vez a DFS deu sorte e achou um menor caminho.`
      : `Chegou! 🏁 ${p} passos. A DFS acha um caminho, mas não o menor: a BFS faria em ${b}.`;
  }

  // Corrida
  if (fase === 'dirigindo') {
    const chegouBfs = jogo.carros.find((c) => c.alg === 'bfs').chegou;
    return chegouBfs
      ? `🏁 O carrinho vermelho (BFS) chegou em ${b} passos! O azul (DFS) ainda está dando voltas...`
      : `Corrida! 🔴 BFS: ${b} passos × 🔵 DFS: ${d} passos.`;
  }
  return b < d
    ? `🏆 A BFS venceu: ${b} passos contra ${d} da DFS. A BFS sempre acha o menor caminho; a DFS só acha um caminho.`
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

// O navegador pode lembrar quais opções estavam marcadas ao recarregar a página
jogo.ferramenta = document.querySelector('input[name="ferramenta"]:checked').value;
jogo.modo = document.querySelector('input[name="modo"]:checked').value;
novaCidade();
requestAnimationFrame(quadro);

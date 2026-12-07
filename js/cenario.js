/**
 * cenario.js
 *
 * Desenha a cidade (ruas, calçadas, prédios, praças e estacionamentos) num
 * canvas de 32 x 32 px por célula. A geometria usa 16 unidades por célula;
 * meios pixels nessa geometria são detalhes de 1 pixel na arte final.
 * O jogo amplia sem suavização. Só redesenha quando o mapa muda.
 *
 * Os prédios ficam sempre dentro das células ocupadas (PREDIO): o que é cinza
 * ou bege com telhado é parede; o que é asfalto bege é rua. As árvores ficam
 * na divisa entre a calçada e o lote, como nas ruas arborizadas.
 */

const COR = {
  // Rua
  asfalto: '#b8b29d',
  grao: '#c8c2ad',
  graoEscuro: '#a9a48e',
  asfaltoBloqueado: '#a66c66',
  listraObra: '#edb8a5',
  linha: '#ded8c0', // sinalização discreta: o destaque fica com a rota e os números
  calcada: '#949687',
  calcadaClara: '#abaf9b',
  junta: '#797e70',
  meioFio: '#c5c6ad',
  // Prédios
  contorno: '#303a2e',
  sombra: 'rgba(46, 55, 35, 0.32)',
  // A e B
  saida: '#64b1af',
  saidaEscura: '#387080',
  chegadaClara: '#f4f0dc',
  chegadaEscura: '#433455',
};

/** Prédios: telhado (borda, parapeito, laje, sombra da laje) e fachada. */
const ESTILOS = {
  escritorio: {
    borda: '#394337', parapeito: '#b8beab', laje: '#879180', lajeSombra: '#66745f',
    fachada: '#777b69', fachadaClara: '#b8b79b', cornija: '#d3c9ac', vidro: '#3b5254', reflexo: '#78948d',
  },
  vidro: {
    borda: '#33473e', parapeito: '#bcc7b4', laje: '#82938a', lajeSombra: '#62776e',
    fachada: '#526f70', fachadaClara: '#96afa3', cornija: '#c1cbb9', vidro: '#304b50', reflexo: '#789b9c',
  },
  tijolo: {
    borda: '#493e31', parapeito: '#c1b29a', laje: '#978c76', lajeSombra: '#756b57',
    fachada: '#9b7155', fachadaClara: '#c49c77', cornija: '#d5b990', vidro: '#3f4e48', reflexo: '#7c968a',
  },
  galpao: {
    borda: '#494a35', parapeito: '#c9c1a4', laje: '#a49c7c', lajeSombra: '#7f785c',
    fachada: '#b09b70', fachadaClara: '#d7c397', cornija: '#e1d3ad', vidro: '#4e6156', reflexo: '#91a48c',
  },
};

const VERDE = {
  grama: '#6b8b45', clara: '#8da558', escura: '#506a37',
  musgo: '#607e40', viva: '#76964a', folha: '#a4b96c',
};

// As árvores são desenhadas depois dos lotes, quando todas as fachadas já são conhecidas.
let plantioCenario = null;

/**
 * Grades de passagem dos parques e praças (ver zonasLivres), em unidades
 * lógicas, sem copas por cima. js/brincadeiras.js põe ali pessoas com cães e gatos.
 */
let ZONAS_LAZER = [];
/**
 * Centro da bacia de cada fonte ({ x, y } em unidades lógicas) do último cenário
 * desenhado. A fonte não entra no fundo: js/fontes.js a anima por cima.
 */
let FONTES_PRACA = [];
// Árvores aprovadas pelo plantio, na ordem de profundidade, para a camada animada.
let ARVORES_CENARIO = [];
// Portas e pontos de acesso na calçada, sempre do último cenário desenhado.
let ENTRADAS_PREDIOS = [];
const LAZER_CEL = 2; // lado da célula da grade de passagem dos parques

/** Número pseudoaleatório estável entre 0 e 1 para (semente, a, b). */
function sorteio(semente, a, b = 0) {
  let h = Math.imul(semente ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(a + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(b + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function escolher(lista, r) {
  return lista[Math.floor(r * lista.length) % lista.length];
}

/**
 * Desenha o mapa inteiro em `g` (contexto 2D de um canvas com 32 px por célula).
 * `origem` e `destino` ganham uma marca no chão (linha de saída e de chegada).
 *
 * Área verde é todo pixel de grama ou de vegetação (gramados, canteiros, copas e
 * folhas de palmeira), medido no desenho pronto. Se ficar abaixo de FRACAO_VERDE
 * do mapa, mais lotes viram parque e o mapa é desenhado de novo (no máximo 6 vezes).
 * Devolve a fração verde alcançada.
 */
function desenharCenario(g, mapa, semente, origem, destino, { animarArvores = false } = {}) {
  const lotes = Cidade.lotes(mapa, semente);
  const largura = mapa.colunas * 16;
  const altura = mapa.linhas * 16;
  const alvo = FRACAO_VERDE * largura * altura;
  const resolucao = Cidade.CONFIG.tile / 16;
  let fracaoVerde = 0;
  g.save();
  g.scale(resolucao, resolucao);
  try {
    // Primeira estimativa em células de lote: parques e árvores das calçadas.
    let celulas = 0.8 * FRACAO_VERDE * mapa.linhas * mapa.colunas;
    for (let tentativa = 0; ; tentativa++) {
      const verdes = escolherVerdes(lotes, celulas);
      const minis = escolherMinis(mapa, lotes, verdes);
      desenharTudo(g, mapa, semente, origem, destino, lotes, verdes, minis);
      const verde = contarVerde(g, largura * resolucao, altura * resolucao) / (resolucao * resolucao);
      if (verde >= alvo || verdes.size === lotes.filter((lote) => !lote.historico).length || tentativa === 5) {
        fracaoVerde = verde / (largura * altura);
        // Mede a vegetação com as copas presentes antes de separar a camada animada.
        if (animarArvores) desenharTudo(g, mapa, semente, origem, destino, lotes, verdes, minis, true);
        break;
      }
      celulas += (alvo - verde) / 256 * 1.25 + 1;
    }
  } finally {
    plantioCenario = null;
    g.restore();
  }
  detalharMateriais32(g, largura * resolucao, altura * resolucao, semente);
  return fracaoVerde;
}

/** Textura de 1 px: juntas, reflexos e grãos dentro de cada material existente. */
function detalharMateriais32(g, largura, altura, semente) {
  const materiais = new Map();
  const vegetacaoOriginal = new Set(Sprites.coresVegetacao().map((cor) => parseInt(cor.slice(1), 16)));
  const registrar = (cor, tipo, claro, escuro) => {
    materiais.set(parseInt(cor.slice(1), 16), { tipo, claro, escuro });
  };
  registrar(COR.asfalto, 'asfalto', '#d0c4b2', '#a99d8d');
  registrar(COR.calcada, 'calcada', '#a19a97', '#716b6d');
  registrar(COR.calcadaClara, 'calcada', '#b4ada6', '#837b7b');
  registrar(CAMINHO.piso, 'piso', '#d7caa6', '#b4a27b');
  registrar('#cdb9a0', 'pedra', '#d9c8b2', '#b39a86');
  for (const estilo of Object.values(ESTILOS)) {
    registrar(estilo.laje, 'laje', estilo.parapeito, estilo.lajeSombra);
    registrar(estilo.fachada, 'fachada', estilo.fachadaClara, estilo.borda);
    registrar(estilo.vidro, 'vidro', estilo.reflexo, estilo.vidro);
  }
  const imagem = g.getImageData(0, 0, largura, altura);
  const dados = imagem.data;
  for (let y = 1; y < altura - 1; y++) {
    for (let x = 1; x < largura - 1; x++) {
      const i = (y * largura + x) * 4;
      const original = (dados[i] << 16) | (dados[i + 1] << 8) | dados[i + 2];
      const material = materiais.get(original);
      if (!material || vegetacaoOriginal.has(original)) continue;
      const hash = (Math.imul(x + semente, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
      let cor = null;
      if (material.tipo === 'asfalto' && hash % 47 === 0) cor = hash % 2 ? material.claro : material.escuro;
      if (material.tipo === 'calcada' && (x % 8 === 0 || y % 8 === 0)) cor = material.escuro;
      if (material.tipo === 'laje' && ((x % 20 === 0 && y % 4 !== 0) || hash % 109 === 0)) cor = material.escuro;
      if (material.tipo === 'fachada' && y % 8 === 0 && (x + Math.floor(y / 8) * 3) % 10 < 6) cor = material.claro;
      if (material.tipo === 'vidro' && (x + y) % 17 === 0) cor = material.claro;
      if (material.tipo === 'piso' && (y % 6 === 0 || (x + Math.floor(y / 6) * 5) % 12 === 0)) cor = material.escuro;
      if (material.tipo === 'pedra' && hash % 53 === 0) cor = material.claro;
      if (!cor) continue;
      const rgb = parseInt(cor.slice(1), 16);
      dados[i] = rgb >> 16;
      dados[i + 1] = (rgb >> 8) & 255;
      dados[i + 2] = rgb & 255;
    }
  }
  g.putImageData(imagem, 0, 0);
}

let coresVerdes = null;

/** Quantos pixels do desenho são grama ou vegetação. */
function contarVerde(g, largura, altura) {
  if (!coresVerdes) {
    const lista = [...Object.values(VERDE), COR_CANTEIRO, ...Sprites.coresVegetacao()];
    coresVerdes = new Set(lista.map((cor) => parseInt(cor.slice(1), 16)));
  }
  const dados = g.getImageData(0, 0, largura, altura).data;
  let verde = 0;
  for (let i = 0; i < dados.length; i += 4) {
    if (dados[i + 3] === 255 && coresVerdes.has((dados[i] << 16) | (dados[i + 1] << 8) | dados[i + 2])) verde++;
  }
  return verde;
}

function desenharTudo(g, mapa, semente, origem, destino, lotes, verdes, minis, animarArvores = false) {
  const T = 16;
  plantioCenario = { predios: [], portas: [], arvores: [], lazer: [], largura: mapa.colunas * T, altura: mapa.linhas * T };
  sakuras = 0;
  FONTES_PRACA = [];
  ARVORES_CENARIO = [];
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, mapa.colunas * T, mapa.linhas * T);

  const via = (l, c) => mapa.dentro(l, c) && mapa.tipo(l, c) !== PREDIO;
  const cruzamento = (l, c) => via(l, c) && (via(l, c - 1) || via(l, c + 1)) && (via(l - 1, c) || via(l + 1, c));

  // 1) Ruas (inclusive as interditadas)
  for (let l = 0; l < mapa.linhas; l++) {
    for (let c = 0; c < mapa.colunas; c++) {
      if (via(l, c)) desenharRua(g, l, c, via, cruzamento, mapa.tipo(l, c) === BARREIRA, semente);
    }
  }

  // 2) Lotes: cada retângulo de células ocupadas vira um prédio, parque, praça ou estacionamento
  const alturas = lotes.map((lote, i) => desenharLote(g, lote, verdes.has(i), minis.has(i)));
  // Só registra portas cuja frente chega diretamente a uma calçada. Lotes
  // verdes, estacionamentos e fachadas bloqueadas por outro lote ficam de fora.
  ENTRADAS_PREDIOS = plantioCenario.portas.flatMap((porta) => {
    const l = Math.floor(porta.frente / T);
    const c = Math.floor(porta.x / T);
    if (!via(l, c) || !mapa.dentro(l - 1, c) || via(l - 1, c)) return [];
    return [{ ...porta, id: `${porta.x}:${porta.y}`, l, c, lado: 'cima', pos: porta.x - c * T, calcadaY: l * T + 1 }];
  });

  // 3) Sombra dos prédios na calçada da direita (a luz vem do alto, à esquerda)
  lotes.forEach((lote, i) => {
    const largura = alturas[i] ? 2 + Math.floor(alturas[i] / 6) : 0;
    if (!largura) return;
    const c = lote.coluna + lote.colunas;
    for (let dl = 0; dl < lote.linhas; dl++) {
      const l = lote.linha + dl;
      if (!via(l, c)) continue;
      const topo = dl === 0 ? 3 : 0;
      g.fillStyle = COR.sombra;
      g.fillRect(c * T, l * T + topo, largura, T - topo);
    }
  });

  // Árvore da calçada de cada célula de rua (lado esquerdo ou direito), sorteada por semente.
  const arvoreDaCalcada = (l, c) => {
    if (!via(l, c) || cruzamento(l, c)) return { esquerda: false, direita: false };
    const r = sorteio(semente, mapa.id(l, c), 40);
    return {
      esquerda: mapa.dentro(l, c - 1) && !via(l, c - 1) && r < 0.4,
      direita: mapa.dentro(l, c + 1) && !via(l, c + 1) && r > 0.72,
    };
  };

  // 3b) Mobiliário urbano das calçadas (postes, hidrantes, lixeiras, ponto de ônibus...).
  //     Vem antes do plantio: as árvores entram na fila e são pintadas só no fim, então
  //     as copas cobrem os objetos e a profundidade fica certa. As portas já são
  //     conhecidas aqui (desenharLote rodou) e os troncos vêm de arvoreDaCalcada.
  Mobiliario.desenhar(g, mapa, semente, {
    portas: plantioCenario.portas,
    arvores: (l, c, lado) => {
      const a = arvoreDaCalcada(l, c);
      return lado === 'esq' ? a.esquerda : lado === 'dir' ? a.direita : false;
    },
  });

  // 4) Árvores na divisa entre a calçada e o lote: a copa vai até o meio-fio
  //    (coluna 3 ou 12 da célula da rua) e não passa para o asfalto
  for (let l = 0; l < mapa.linhas; l++) {
    for (let c = 0; c < mapa.colunas; c++) {
      const { esquerda, direita } = arvoreDaCalcada(l, c);
      if (!esquerda && !direita) continue;
      const variedade = escolherArvore(sorteio(semente, mapa.id(l, c), 41), Sprites.DE_CALCADA);
      const sementeArvore = Math.floor(sorteio(semente, mapa.id(l, c), 42) * 0x100000000);
      const porte = 16;
      const sprite = Sprites.arvore(variedade, sementeArvore, porte * 2);
      const [primeira, ultima] = sprite.limitesCopa.map((n) => n * porte / sprite.width);
      const tx = c * T + (esquerda ? 3 - ultima : 12 - primeira);
      const ty = l * T + T - porte - Math.floor(sorteio(semente, mapa.id(l, c), 44) * 3);
      arvore(g, tx, ty, variedade, sementeArvore, porte);
    }
  }

  // Copas inteiras ficam fora dos prédios; sombra e folhagem seguem a mesma profundidade.
  const plantio = plantioCenario;
  plantioCenario = null;
  plantio.arvores.sort((a, b) => a.y + a.porte - b.y - b.porte);
  for (const a of plantio.arvores) {
    if (a.x < 0 || a.y < 0 || a.x + a.porte > plantio.largura || a.y + a.porte > plantio.altura) continue;
    const invadePredio = plantio.predios.some((p) => a.x < p.x + p.w + 0.5 && a.x + a.porte > p.x - 0.5
      && a.y < p.y + p.h + 0.5 && a.y + a.porte > p.y - 0.5);
    if (!invadePredio) {
      ARVORES_CENARIO.push(a);
      if (!animarArvores) arvore(g, a.x, a.y, a.variedade, a.semente, a.porte);
    }
  }
  ZONAS_LAZER = zonasLivres(plantio);

  // 5) Barreiras por cima da decoração, atravessando a direção da rua.
  for (let l = 0; l < mapa.linhas; l++) {
    for (let c = 0; c < mapa.colunas; c++) {
      if (mapa.tipo(l, c) !== BARREIRA) continue;
      const horizontal = via(l, c - 1) || via(l, c + 1);
      const vertical = via(l - 1, c) || via(l + 1, c);
      const ruaH = horizontal && !vertical;
      const variante = variacaoObra(l, c, semente);
      obra(g, c * T, l * T, ruaH, variante, l * 977 + c + semente);
      // Cavalete a 75% da célula, centrado e apoiado no chão da rua.
      const lado = Math.round(T * 0.75);
      g.drawImage(Sprites.barreira(ruaH), c * T + Math.round((T - lado) / 2), l * T + (T - lado) - Math.round(T * 0.08), lado, lado);
      // Monte de terra ao lado das obras de escavação (as de asfalto não têm).
      if ((variante === 'buraco' || variante === 'trincheira') && (l * 31 + c * 17) % 3 === 0) obra(g, c * T, l * T, ruaH, 'monte');
    }
  }

  // 6) Marcas no chão do A e do B (null = sem marca)
  if (origem !== null) marcaNoChao(g, mapa.colunaDe(origem) * T, mapa.linhaDe(origem) * T, 'saida');
  if (destino !== null) marcaNoChao(g, mapa.colunaDe(destino) * T, mapa.linhaDe(destino) * T, 'chegada');
}

/* ------------------------------------------------------------------ */
/* Ruas                                                                */
/* ------------------------------------------------------------------ */

function desenharRua(g, l, c, via, cruzamento, bloqueada, semente) {
  const x = c * 16;
  const y = l * 16;
  const px = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };

  // Asfalto bege com granulado
  px(0, 0, 16, 16, bloqueada ? COR.asfaltoBloqueado : COR.asfalto);
  for (let i = 0; i < 14; i++) {
    const r = sorteio(semente, l * 977 + c, 10 + i);
    px(Math.floor(r * 32) / 2, Math.floor(sorteio(semente, l * 977 + c, 20 + i) * 32) / 2, 0.5, 0.5, i % 2 ? COR.grao : COR.graoEscuro);
  }
  if (bloqueada) {
    // Listras diagonais de obra
    g.fillStyle = COR.listraObra;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i + j) % 8 < 2) g.fillRect(x + i, y + j, 1, 1);
  }

  const cima = via(l - 1, c);
  const baixo = via(l + 1, c);
  const esq = via(l, c - 1);
  const dir = via(l, c + 1);
  const horizontal = esq || dir;
  const vertical = cima || baixo;

  // Sinalização: faixa tracejada no meio, faixa de pedestres perto dos cruzamentos
  // e losango de "atenção" de vez em quando (cruzamentos ficam lisos).
  // O asfalto entre os meios-fios vai do pixel 4 ao 11: o meio da rua são os pixels 7 e 8,
  // a faixa de cima/esquerda é 4..6 e a de baixo/direita é 9..11.
  if (!bloqueada && horizontal !== vertical) {
    const pedestreAntes = horizontal ? cruzamento(l, c - 1) : cruzamento(l - 1, c);
    const pedestreDepois = horizontal ? cruzamento(l, c + 1) : cruzamento(l + 1, c);
    for (const inicio of [2, 10]) {
      if ((inicio === 2 && pedestreAntes) || (inicio === 10 && pedestreDepois)) continue;
      if (horizontal) px(inicio, 7, 4, 2, COR.linha);
      else px(7, inicio, 2, 4, COR.linha);
    }
    for (const [ativo, a] of [[pedestreAntes, 0], [pedestreDepois, 12]]) {
      if (!ativo) continue;
      // Três listras de 2 px, simétricas no asfalto
      for (const b of [4, 7, 10]) {
        if (horizontal) px(a, b, 4, 2, COR.linha);
        else px(b, a, 2, 4, COR.linha);
      }
      // Linha de retenção antes da faixa, numa das mãos
      if (horizontal) px(a === 0 ? 5 : 10, 9, 1, 3, COR.linha);
      else px(4, a === 0 ? 5 : 10, 3, 1, COR.linha);
    }
    if (!pedestreAntes && !pedestreDepois && sorteio(semente, l * 977 + c, 30) < 0.16) {
      if (horizontal) losango(px, 6, 9, true);
      else losango(px, 4, 6, false);
    }
  }

  // Calçadas onde a rua encosta num lote ou na borda do mapa: faixa cinza de 3 px
  // com juntas e meio-fio claro do lado do asfalto
  if (!cima) { calcada(px, 0, 0, 16, 3); px(0, 3, 16, 1, COR.meioFio); }
  if (!baixo) { calcada(px, 0, 13, 16, 3); px(0, 12, 16, 1, COR.meioFio); }
  if (!esq) { calcada(px, 0, 0, 3, 16); px(3, 0, 1, 16, COR.meioFio); }
  if (!dir) { calcada(px, 13, 0, 3, 16); px(12, 0, 1, 16, COR.meioFio); }
  // Cantos internos: as duas calçadas se encontram por cima do meio-fio
  if (!cima && !esq) calcada(px, 0, 0, 3, 3);
  if (!cima && !dir) calcada(px, 13, 0, 3, 3);
  if (!baixo && !esq) calcada(px, 0, 13, 3, 3);
  if (!baixo && !dir) calcada(px, 13, 13, 3, 3);

  // Esquinas chanfradas: as duas ruas vizinhas continuam, mas a diagonal é lote
  const quina = (sx, sy) => {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const s = i + j;
        if (s > 4) continue;
        px(sx ? 15 - i : i, sy ? 15 - j : j, 1, 1, s === 4 ? COR.meioFio : (s === 3 ? COR.calcadaClara : COR.calcada));
      }
    }
  };
  if (cima && esq && !via(l - 1, c - 1)) quina(0, 0);
  if (cima && dir && !via(l - 1, c + 1)) quina(1, 0);
  if (baixo && esq && !via(l + 1, c - 1)) quina(0, 1);
  if (baixo && dir && !via(l + 1, c + 1)) quina(1, 1);

}

/** Calçada cinza com juntas a cada 4 px e um filete claro. */
function calcada(px, x, y, w, h) {
  px(x, y, w, h, COR.calcada);
  for (let i = 2; i < Math.max(w, h); i += 4) {
    if (w > h) px(x + i, y, 0.5, h, COR.junta);
    else px(x, y + i, w, 0.5, COR.junta);
  }
}

/** Losango de 3 x 5 px pintado numa das mãos (deitado, 5 x 3, nas ruas horizontais). */
function losango(px, x, y, deitado) {
  const pontos = [[1, 0], [0, 1], [2, 1], [0, 2], [2, 2], [0, 3], [2, 3], [1, 4]];
  for (const [a, b] of pontos) px(x + (deitado ? b : a), y + (deitado ? a : b), 1, 1, COR.linha);
}

/* ------------------------------------------------------------------ */
/* Lotes                                                               */
/* ------------------------------------------------------------------ */

/** Parte mínima do mapa inteiro (ruas incluídas) coberta por grama ou vegetação. */
const FRACAO_VERDE = 0.12;

/**
 * Escolhe quais lotes viram área verde até cobrir `alvo` células (ou todos os
 * lotes, se não houver tantos). A ordem vem da semente de cada lote, então editar
 * o mapa longe de um lote não muda se ele é parque ou prédio.
 * Devolve os índices escolhidos.
 */
function escolherVerdes(lotes, alvo) {
  const area = (lote) => lote.linhas * lote.colunas;
  const ordem = lotes.map((lote, i) => ({ i, lote, chave: sorteio(lote.semente, 7) }))
    .filter(({ lote }) => !lote.historico).sort((a, b) => a.chave - b.chave);
  const verdes = new Set();
  let coberto = 0;
  for (const { i } of ordem) {
    if (coberto >= alvo) break;
    verdes.add(i);
    coberto += area(lotes[i]);
  }
  return verdes;
}

/**
 * Quadras sem nenhuma área verde ganham um jardinzinho: o menor lote da quadra
 * (no empate, o da semente menor). Quadra = grupo de células ocupadas ligadas
 * entre si, cercado por ruas. Devolve os índices dos lotes escolhidos.
 */
function escolherMinis(mapa, lotes, verdes) {
  const quadra = new Int32Array(mapa.linhas * mapa.colunas).fill(-1);
  let quadras = 0;
  for (let i = 0; i < quadra.length; i++) {
    if (quadra[i] !== -1 || mapa.celulas[i] !== PREDIO) continue;
    const pilha = [i];
    quadra[i] = quadras;
    while (pilha.length) {
      const id = pilha.pop();
      const l = mapa.linhaDe(id);
      const c = mapa.colunaDe(id);
      for (const [dl, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!mapa.dentro(l + dl, c + dc)) continue;
        const v = mapa.id(l + dl, c + dc);
        if (quadra[v] === -1 && mapa.celulas[v] === PREDIO) {
          quadra[v] = quadras;
          pilha.push(v);
        }
      }
    }
    quadras++;
  }
  const temVerde = new Set();
  const melhor = new Map(); // quadra -> índice do menor lote
  lotes.forEach((lote, i) => {
    const q = quadra[mapa.id(lote.linha, lote.coluna)];
    // Monumentos já incluem canteiros no próprio adro.
    if (verdes.has(i) || lote.historico) temVerde.add(q);
    if (lote.historico) return;
    const atual = melhor.get(q);
    const area = (k) => lotes[k].linhas * lotes[k].colunas;
    if (atual === undefined || area(i) < area(atual)
      || (area(i) === area(atual) && sorteio(lote.semente, 9) < sorteio(lotes[atual].semente, 9))) melhor.set(q, i);
  });
  const minis = new Set();
  for (const [q, i] of melhor) if (!temVerde.has(q)) minis.add(i);
  return minis;
}

/**
 * Desenha um lote e devolve a altura da fachada (0 = sem prédio), usada na sombra.
 * O sorteio vem da semente do lote, então editar uma célula longe não muda este.
 * `mini`: jardinzinho de arbustos no lote todo (se tiver até 2 células) ou só na
 * faixa da frente (última linha de células), com o prédio atrás.
 */
function desenharLote(g, lote, verde, mini = false) {
  const x = lote.coluna * 16;
  const y = lote.linha * 16;
  const W = lote.colunas * 16;
  const H = lote.linhas * 16;
  if (lote.historico) {
    if (plantioCenario) {
      plantioCenario.predios.push({ x, y, w: W, h: H });
      plantioCenario.portas.push({ x: x + W / 2, y: y + H - (lote.historico === 'catedral' ? 18 : 19), frente: y + H });
    }
    return Historicos.desenhar(g, x, y, W, H, lote.historico, lote.semente);
  }
  const rnd = Cidade.aleatorio(lote.semente);
  const area = lote.colunas * lote.linhas;
  const r = rnd();

  if (verde) {
    if (area === 1) jardim(g, x, y, W, H, rnd);
    else if (W >= 32 && H >= 32 && r < 0.25) pracaComFonte(g, x, y, W, H, rnd);
    else parque(g, x, y, W, H, rnd);
    return 0;
  }
  if (mini && (area <= 2 || lote.linhas === 1)) {
    miniJardim(g, x, y, W, H, rnd);
    return 0;
  }
  if (!mini && r < (area === 1 ? 0.3 : 0.07) && lote.linhas <= 2) {
    estacionamento(g, x, y, W, H, rnd);
    return 0;
  }
  const s = rnd();
  const estilo = s < 0.3 ? 'escritorio' : s < 0.5 ? 'vidro' : s < 0.7 ? 'tijolo' : 'galpao';
  if (!mini) return predio(g, x, y, W, H, estilo, rnd);
  const fh = predio(g, x, y, W, H - 16, estilo, rnd);
  miniJardim(g, x, y + H - 16, W, 16, rnd);
  return fh;
}

/** Prédio em 3/4: laje com equipamentos em cima e fachada com janelas embaixo. */
function predio(g, x, y, W, H, estilo, rnd) {
  if (plantioCenario) plantioCenario.predios.push({ x, y, w: W, h: H });
  const E = ESTILOS[estilo];
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  const alta = estilo === 'escritorio' || estilo === 'vidro';
  const proporcao = (alta ? 0.36 : 0.26) + rnd() * 0.16;
  const fh = Math.max(5, Math.min(Math.round(H * proporcao), 26));
  const th = H - fh;

  // Laje: contorno escuro, parapeito claro, piso e a sombra do parapeito
  ret(0, 0, W, th, E.borda);
  ret(1, 1, W - 2, th - 1, E.parapeito);
  ret(2, 2, W - 4, th - 3, E.laje);
  ret(2, 2, W - 4, 1, E.lajeSombra);
  ret(2, 2, 1, th - 3, E.lajeSombra);
  equipamentos(g, x + 4, y + 4, W - 7, th - 6, estilo, rnd);

  // Fachada
  ret(0, th, W, fh, E.fachada);
  ret(0, th, W, 1, E.cornija);
  ret(0, th, 1, fh, E.fachadaClara);
  ret(W - 1, th, 1, fh, E.borda);
  janelas(ret, W, th + 2, fh - 4, estilo, E, rnd);
  const porta = terreo(ret, W, H, estilo, E, rnd);
  if (plantioCenario) plantioCenario.portas.push({ x: x + porta, y: y + H - 1, frente: y + H });
  // A face lateral fica à sombra, como o lado direito dos cavaletes e dos carros.
  ret(W - 2, th + 0.5, 1.5, fh - 1.5, E.lajeSombra);
  ret(W - 0.5, th, 0.5, fh, E.borda);
  ret(0, H - 1, W, 1, E.borda);
  // Floreiras na frente de alguns prédios
  if (estilo !== 'galpao' && rnd() < 0.4) {
    for (let dx = 1; dx < W - 1; dx++) {
      if (Math.abs(dx - porta) > 2.5) ret(dx, H - 2, 1, 1, VERDE.escura);
    }
    for (let dx = 2; dx < W - 2; dx += 2) {
      const cor = escolher(FLORES, rnd());
      if (Math.abs(dx - porta) > 2.5) ret(dx, H - 3 + (dx % 4 === 0 ? 1 : 0), 1, 1, cor);
    }
  }
  return fh;
}

function janelas(ret, W, topo, altura, estilo, E, rnd) {
  if (altura < 2) return;
  const andar = estilo === 'tijolo' ? 4 : 3;
  const faixaContinua = estilo === 'vidro' || (estilo === 'escritorio' && rnd() < 0.4);
  for (let dy = 0; dy + 2 <= altura; dy += andar) {
    if (faixaContinua) {
      ret(2, topo + dy, W - 4, 2, E.vidro);
      ret(2, topo + dy, W - 4, 1, E.reflexo);
      ret(2.5, topo + dy + 0.5, W - 5, 0.5, '#b5c1c5');
      for (let dx = 5; dx < W - 3; dx += 6) ret(dx, topo + dy, 1, 2, E.fachada);
    } else if (estilo === 'tijolo') {
      for (let dx = 3; dx + 2 < W - 1; dx += 4) {
        ret(dx, topo + dy, 2, 2, E.vidro);
        ret(dx, topo + dy + 2, 2, 1, E.fachadaClara);
        ret(dx + 0.5, topo + dy, 0.5, 2, E.reflexo);
        ret(dx, topo + dy + 2, 2, 0.5, E.cornija);
      }
    } else {
      for (let dx = 3; dx + 2 < W - 1; dx += 4) {
        ret(dx, topo + dy, 2, 1, E.vidro);
        ret(dx, topo + dy + 1, 2, 1, E.reflexo);
        ret(dx + 0.5, topo + dy, 0.5, 1.5, '#b5c1c5');
      }
    }
  }
}

/** Andar térreo: porta, vitrine com toldo ou portão de galpão. */
function terreo(ret, W, H, estilo, E, rnd) {
  const porta = 3 + Math.floor(rnd() * Math.max(1, W - 10));
  if (estilo === 'galpao') {
    ret(porta, H - 5, 6, 4, '#473f32');
    for (let dy = 0; dy < 4; dy += 2) ret(porta, H - 5 + dy, 6, 1, '#6f5c55');
    return porta + 3;
  }
  const toldo = escolher(['#9e4f4a', '#525588', '#6b7b3a', '#a28559'], rnd());
  if (H >= 32 && rnd() < 0.55) {
    // Vitrine de loja com toldo
    ret(2, H - 5, W - 4, 1, toldo);
    ret(2, H - 4, W - 4, 3, E.vidro);
    for (let dx = 4; dx < W - 3; dx += 5) ret(dx, H - 4, 1, 3, E.reflexo);
    ret(porta, H - 4, 4, 3, '#304039');
    ret(porta + 1, H - 4, 0.5, 3, E.reflexo);
    ret(porta + 3, H - 2.5, 0.5, 0.5, '#dacbaa');
  } else {
    ret(porta, H - 4, 4, 3, E.vidro);
    ret(porta + 1, H - 4, 1, 3, E.reflexo);
    ret(porta + 3, H - 2.5, 0.5, 0.5, '#dacbaa');
  }
  return porta + 2;
}

/* ---------------- Equipamentos da laje ---------------- */

/**
 * Espalha equipamentos sem sobreposição na área útil da laje (x, y, w, h).
 * Cada peça é uma função (g, x, y) com tamanho fixo.
 */
function equipamentos(g, x, y, w, h, estilo, rnd) {
  if (w < 4 || h < 4) return;
  const ocupados = [];
  const cabe = (px, py, pw, ph) => px + pw <= x + w && py + ph <= y + h
    && ocupados.every((o) => px + pw + 1 <= o.x || o.x + o.w + 1 <= px || py + ph + 1 <= o.y || o.y + o.h + 1 <= py);
  const por = (peca, px, py) => {
    ocupados.push({ x: px, y: py, w: peca.w, h: peca.h });
    peca.desenhar(g, px, py);
  };

  // Heliponto em algumas lajes grandes dos prédios altos
  if ((estilo === 'escritorio' || estilo === 'vidro') && w >= 15 && h >= 15 && rnd() < 0.12) {
    por(PECAS.heliponto, x + Math.floor((w - 15) / 2), y + Math.floor((h - 15) / 2));
  }
  const lista = estilo === 'galpao'
    ? ['caixote', 'caixote', 'tanque', 'barril', 'barril', 'grade']
    : ['grade', 'grade', 'ventilacao', 'ventilacao', 'barril', 'claraboia', 'tanque', 'casaMaquinas'];

  // Fileiras de peças iguais, encostadas na borda da laje ou umas nas outras,
  // como as máquinas e caixas d'água alinhadas dos telhados de verdade
  const grupos = 1 + Math.floor((w * h) / 220) + Math.floor(rnd() * 2);
  for (let i = 0; i < grupos * 3 && ocupados.length < grupos * 4; i++) {
    const peca = PECAS[escolher(lista, rnd())];
    const vertical = h > w ? rnd() < 0.7 : rnd() < 0.25;
    const colunas = Math.max(1, Math.floor((w + 1) / (peca.w + 1)));
    const linhas = Math.max(1, Math.floor((h + 1) / (peca.h + 1)));
    let px = x + Math.floor(rnd() * colunas) * (peca.w + 1);
    let py = y + Math.floor(rnd() * linhas) * (peca.h + 1);
    const quantas = 2 + Math.floor(rnd() * 3);
    for (let n = 0; n < quantas && cabe(px, py, peca.w, peca.h); n++) {
      por(peca, px, py);
      if (vertical) py += peca.h + 1;
      else px += peca.w + 1;
    }
  }
  // Algumas peças soltas pequenas
  for (let i = 0; i < 3; i++) {
    const peca = PECAS[rnd() < 0.5 ? 'barril' : 'caixa'];
    const px = x + Math.floor(rnd() * Math.max(1, w - peca.w + 1));
    const py = y + Math.floor(rnd() * Math.max(1, h - peca.h + 1));
    if (rnd() < 0.5 && cabe(px, py, peca.w, peca.h)) por(peca, px, py);
  }
}

/** Heliponto de 15 x 15: quadrado verde, círculo creme e um H no meio. */
function linhasHeliponto() {
  const linhas = [];
  for (let j = 0; j < 15; j++) {
    let linha = '';
    for (let i = 0; i < 15; i++) {
      const d = Math.hypot(i - 7, j - 7);
      const h = (i === 5 || i === 9) && j >= 4 && j <= 10 || (j === 7 && i > 5 && i < 9);
      linha += i === 0 || j === 0 || i === 14 || j === 14 ? 'G' : h || (d > 5.2 && d < 6.2) ? 'c' : 'g';
    }
    linhas.push(linha);
  }
  return linhas;
}

function pontosDe(g, x, y, linhas, paleta, pixel = 1) {
  linhas.forEach((linha, j) => {
    for (let i = 0; i < linha.length; i++) {
      const cor = paleta[linha[i]];
      if (!cor) continue;
      g.fillStyle = cor;
      g.fillRect(x + i * pixel, y + j * pixel, pixel, pixel);
    }
  });
}

// Equipamentos da laje em tons médios e pouco saturados: são fundo, não podem
// competir com os carrinhos, as barreiras, a rota e os números da busca
const PALETA_LAJE = {
  k: '#394337', c: '#c3c9b3', s: '#a2ae99', S: '#7f8d79', d: '#5b6d5f', D: '#35473c',
  b: '#648484', B: '#435f62', a: '#90a998', r: '#9b7957', R: '#725739',
  g: '#78934a', G: '#536e3b', m: '#677d72',
};

const peca = (linhas) => {
  const nativas = linhas.flatMap((linha) => {
    const pixels = [...linha].flatMap((cor) => [cor, cor]);
    return [[...pixels], [...pixels]];
  });
  linhas.forEach((linha, y) => [...linha].forEach((cor, x) => {
    if (cor === 'd') nativas[y * 2][x * 2] = 's'; // aletas finas das grades
    if (cor === 's') nativas[y * 2][x * 2] = 'c'; // brilho da chapa
    if (cor === 'b' || cor === 'a') nativas[y * 2][x * 2] = 'c'; // vidro e tampas
    if (cor === 'r' && (x + y) % 2 === 0) nativas[y * 2 + 1][x * 2] = 'R'; // madeira
  }));
  const pixels = nativas.map((linha) => linha.join(''));
  return {
    w: linhas[0].length,
    h: linhas.length,
    desenhar: (g, x, y) => pontosDe(g, x, y, pixels, PALETA_LAJE, 0.5),
  };
};

const PECAS = {
  // Ar-condicionado visto de cima: caixa creme com grade em cruz
  grade: peca([
    'ccccc',
    'cdcdc',
    'ccccc',
    'cdcdc',
    'kkkkk',
  ]),
  ventilacao: peca([
    'dddddd',
    'dSSSSd',
    'dddddd',
    'dSSSSd',
    'kkkkkk',
  ]),
  barril: peca([
    '.bb.',
    'babB',
    'bbBB',
    '.BB.',
  ]),
  caixa: peca([
    'sss',
    'sSS',
    'kkk',
  ]),
  claraboia: peca([
    'BBBBBBB',
    'BbaBbaB',
    'BBBBBBB',
    'BbaBbaB',
    'kkkkkkk',
  ]),
  // Caixa d'água: tampa redonda em cima, corpo listrado
  tanque: peca([
    '.ccc.',
    'cDDDc',
    'cDDDc',
    'rcccr',
    'crrrc',
    'rcccr',
    'kkkkk',
  ]),
  caixote: peca([
    'rrrrr',
    'RRRRR',
    'rrrrr',
    'RRRRR',
    'kkkkk',
  ]),
  casaMaquinas: peca([
    'ssssss',
    'sSSSSs',
    'mmmmmm',
    'mmddmm',
    'mmddmm',
  ]),
  heliponto: peca(linhasHeliponto()),
};

/* ---------------- Praça e estacionamento ---------------- */

const COR_CANTEIRO = '#4b6534';
const FLORES = ['#e0646a', '#f2c94c', '#f6efe0', '#d77fc0', '#86b6e6', '#f08a4b'];
const CAMINHO = { piso: '#c9b98f', borda: '#a8976e' };

/** Gramado com tufos, filete claro em cima e borda escura embaixo (lado que a câmera vê). */
function gramado(ret, W, H, rnd) {
  const semente = Math.floor(rnd() * 0x100000000);
  ret(0, 0, W, H, VERDE.grama);
  for (let j = 1; j < H * 2 - 3; j++) {
    for (let i = 1; i < W * 2 - 1; i++) {
      // Manchas suaves de vegetação, com lâminas de 1 pixel na resolução final.
      const mancha = 0.5 + 0.23 * Math.sin(i * 0.17 + semente % 19)
        + 0.21 * Math.sin(j * 0.19 + i * 0.07 + semente % 23);
      const r = sorteio(semente, i, j);
      if (mancha < 0.22 || mancha > 0.78) ret(i / 2, j / 2, 0.5, 0.5, mancha < 0.22 ? VERDE.musgo : VERDE.viva);
      if (r < 0.025 && j > 2 && i < W * 2 - 2) {
        ret(i / 2, j / 2 - 0.5, 0.5, 0.5, VERDE.clara);
        ret(i / 2 + 0.5, j / 2, 0.5, 0.5, VERDE.escura);
        if (r < 0.008) ret(i / 2 - 0.5, j / 2, 0.5, 0.5, VERDE.folha);
      }
    }
  }
  ret(0, 0, W, 0.5, VERDE.clara);
  ret(0, H - 2, W, 1, VERDE.escura);
  ret(0, H - 1, W, 0.5, VERDE.musgo);
  ret(0, H - 0.5, W, 0.5, COR.contorno);
}

/** Canteiro de flores: moldura de pedra, terra verde-escura e flores coloridas. */
function canteiro(ret, x, y, w, h, rnd) {
  ret(x, y, w, h, '#c9c1b2');
  ret(x, y + h - 1, w, 1, '#8f877c');
  ret(x + 0.5, y + 0.5, w - 1, h - 1.5, COR_CANTEIRO);
  ret(x, y, w, 0.5, '#ded4c2');
  for (let i = 2; i < w - 1; i += 3) ret(x + i, y, 0.5, 0.5, '#8f877c');
  for (let j = 1; j < h - 1; j += 1.5) {
    for (let i = 1 + (Math.floor(j) % 2) * 0.5; i < w - 1.5; i += 2) {
      if (rnd() >= 0.8) continue;
      const cor = escolher(FLORES, rnd());
      ret(x + i, y + j + 0.5, 0.5, 0.5, VERDE.clara);
      ret(x + i, y + j, 1, 0.5, cor);
      ret(x + i + 0.5, y + j - 0.5, 0.5, 0.5, cor);
      ret(x + i + 0.5, y + j, 0.5, 0.5, '#fff0bd');
    }
  }
}

/** Banco em 3/4, com encosto, ripas, assento e pés verticais (10 x 6 px). */
function banco(ret, x, y) {
  ret(x + 0.5, y + 2.5, 5, 0.5, '#4e3b2e');
  ret(x, y, 5, 1.5, '#8a6a4a');
  ret(x, y, 5, 0.5, '#d7b581');
  ret(x, y + 1, 5, 0.5, '#b98e59');
  ret(x, y + 1.5, 5, 0.5, '#d7b581');
  ret(x, y + 2, 5, 0.5, '#70523c');
  for (const dx of [0.5, 4]) ret(x + dx, y + 2, 0.5, 1, '#3f3b36');
}

/** Arbusto de 12 x 10 px: luz no alto à esquerda e sombra na base. */
function arbusto(g, x, y) {
  const variante = Math.floor(sorteio(17, x, y) * 10);
  const sprite = Vegetacao.sprite({ tipo: 'bush', estacao: 'summer', estagio: 2, variante });
  g.drawImage(sprite, x - 3, y - 6, 12, 12);
}

/** Jardinzinho: gramado com uma fileira de arbustos, no máximo uma árvore e um banco. */
function miniJardim(g, x, y, W, H, rnd) {
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  gramado(ret, W, H, rnd);
  const comArvore = W >= 32 && rnd() < 0.7;
  const livre = comArvore ? W - 14 : W;
  for (let dx = 1; dx + 6 <= livre - 1; dx += 7) {
    if (rnd() < 0.85) arbusto(g, x + dx, y + H - 7);
  }
  if (H >= 16 && livre >= 12) banco(ret, 3, 2);
  if (comArvore) arvore(g, x + W - 15, y + H - 16, rnd());
}

/** Lote de uma célula: gramado com canteiro e uma árvore ou banco. */
function jardim(g, x, y, W, H, rnd) {
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  gramado(ret, W, H, rnd);
  canteiro(ret, 2, H - 7, W - 4, 4, rnd);
  if (rnd() < 0.6) arvore(g, x, y - 5, rnd());
  else banco(ret, 5, 3);
}

/**
 * Poisson Disk por rejeição com raios variáveis, adequado aos lotes pequenos.
 * Planta os maiores portes primeiro; a distância entre troncos depende dos dois
 * raios. Centros de densidade formam grupos e clareiras sem alinhar em grade.
 * O retângulo inteiro da árvore deve caber no lote e evitar os obstáculos.
 */
function distribuirArvores(W, H, rnd, { bosque = false, obstaculos = [] } = {}) {
  const portes = [16, 24].filter((porte) => porte <= Math.min(W, H) - 2);
  if (!portes.length) return [];
  const quantidade = Math.max(1, Math.floor(1.15 * W * H / (bosque ? 125 : 220))); // +15% de árvores
  const centros = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({ x: rnd() * W, y: rnd() * H }));
  const alcance = Math.max(12, Math.min(W, H) * 0.38);
  const candidatos = Array.from({ length: quantidade }, () => {
    const r = rnd();
    const indice = r < 0.4 ? 0 : 1;
    return portes[Math.min(indice, portes.length - 1)];
  }).sort((a, b) => b - a);
  const arvores = [];
  for (const porte of candidatos) {
    for (let tentativa = 0; tentativa < 45; tentativa++) {
      const x = 1 + Math.floor(rnd() * (W - porte - 1));
      const y = 1 + Math.floor(rnd() * (H - porte - 1));
      const cx = x + porte / 2;
      const cy = y + porte - 2;
      const raio = porte * 0.29 + 1;
      const densidade = Math.max(...centros.map((c) => Math.exp(-((cx - c.x) ** 2 + (cy - c.y) ** 2) / (2 * alcance ** 2))));
      if (bosque && rnd() > 0.22 + densidade * 0.78) continue;
      if (obstaculos.some((o) => x < o.x + o.w + 1 && x + porte > o.x - 1
        && y < o.y + o.h + 1 && y + porte > o.y - 1)) continue;
      if (arvores.some((a) => (cx - a.cx) ** 2 + (cy - a.cy) ** 2 < (raio + a.raio) ** 2)) continue;
      arvores.push({ x, y, cx, cy, raio, porte, semente: Math.floor(rnd() * 0x100000000), tipo: rnd() });
      break;
    }
  }
  // A base do tronco define a profundidade: copas próximas se sobrepõem em 3/4.
  return arvores.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
}

/** Tipos de obra: terra aberta (buraco, trincheira) ou asfalto (remendo novo, remendo aberto). */
const VARIACOES_OBRA = ['buraco', 'trincheira', 'asfalto', 'remendo'];

/** Variação da obra da célula (l, c); js/obras.js usa a mesma para pôr máquinas e operários. */
function variacaoObra(l, c, semente) {
  return VARIACOES_OBRA[Math.floor(sorteio(semente, l * 977 + c, 60) * VARIACOES_OBRA.length)];
}

/**
 * Rua interditada. O chão muda conforme a variação: buraco e trincheira de terra
 * (tiles do cenário), asfalto novo remendado ou remendo aberto, metade asfalto e
 * metade terra. `parte === 'monte'` desenha só o monte de terra de um canto.
 */
function obra(g, x, y, ruaHorizontal, parte, hash = 0) {
  // Máscara em pixels inteiros (sem serrilhado do clip): elipse centrada em (cx, cy).
  const dentro = (i, j, cx, cy, rx, ry) => ((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1;
  const pintarMascara = (mascara, aplicar) => {
    g.save();
    g.beginPath();
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (mascara(i, j)) g.rect(x + i, y + j, 1, 1);
    g.clip();
    aplicar();
    g.restore();
  };
  const textura = (nome) => g.drawImage(Sprites.tile(nome), x, y);
  const escurecer = (alfa) => {
    g.globalAlpha = alfa;
    g.fillStyle = '#2b2330';
    g.fillRect(x, y, 16, 16);
    g.globalAlpha = 1;
  };
  const ponto = (i, j, cor) => { g.fillStyle = cor; g.fillRect(x + i, y + j, 1, 1); };
  // Faixa que atravessa a rua (trincheira) e retângulo de bordas arredondadas (remendos).
  const faixa = (i, j, folga) => ruaHorizontal
    ? i >= 4 + folga && i <= 11 - folga && j >= 2 + folga && j <= 13 - folga
    : j >= 4 + folga && j <= 11 - folga && i >= 2 + folga && i <= 13 - folga;
  const remendo = (i, j, folga = 0) => i >= 2 + folga && i <= 13 - folga && j >= 3 + folga && j <= 13 - folga
    && !((i === 2 + folga || i === 13 - folga) && (j === 3 + folga || j === 13 - folga));
  // Asfalto novo: escuro, granulado, com emenda clara no contorno e trincas.
  const asfaltoNovo = (mascara) => {
    pintarMascara((i, j) => mascara(i, j, 0), () => { g.fillStyle = '#6f6776'; g.fillRect(x, y, 16, 16); });
    pintarMascara((i, j) => mascara(i, j, 1), () => { g.fillStyle = '#4a4650'; g.fillRect(x, y, 16, 16); });
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 16; i++) {
        if (!mascara(i, j, 1)) continue;
        const h = (i * 7 + j * 13 + hash) % 11;
        if (h === 0) ponto(i, j, '#5b5762');
        else if (h === 1) ponto(i, j, '#3d3a42');
      }
    }
  };

  if (parte === 'monte') {
    // Monte de terra num canto da rua, ao lado da obra.
    const tx = ruaHorizontal ? 9 : 0;
    const ty = ruaHorizontal ? 0 : 10;
    const monte = (i, j) => dentro(i - tx, j - ty, 3.5, 3.4, 3.6, 2.5);
    pintarMascara(monte, () => textura('terraClara1'));
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 16; i++) {
        if (!monte(i, j)) continue;
        if (!monte(i, j + 1)) ponto(i, j, '#8d6268');
        else if (!monte(i, j - 1) || !monte(i - 1, j)) ponto(i, j, '#e0c38f');
      }
    }
    return;
  }

  if (parte === 'trincheira') {
    pintarMascara((i, j) => faixa(i, j, 0), () => textura('terraClara0'));
    pintarMascara((i, j) => faixa(i, j, 1), () => textura('terraEscura0'));
    pintarMascara((i, j) => faixa(i, j, 2), () => { textura('terraEscura1'); escurecer(0.55); });
    return;
  }

  if (parte === 'asfalto') {
    asfaltoNovo(remendo);
    // Trincas de contração e uma poça de piche brilhante.
    for (const [i, j] of [[4, 5], [5, 6], [6, 6], [7, 7], [8, 8], [9, 8], [10, 9], [11, 10], [6, 10], [7, 11], [8, 11]]) {
      if (remendo(i, j, 1)) ponto(i, j, '#2b2330');
    }
    for (const [i, j] of [[4, 4], [5, 4], [9, 5], [10, 5], [10, 11]]) if (remendo(i, j, 1)) ponto(i, j, '#6f6776');
    return;
  }

  if (parte === 'remendo') {
    // Metade do remendo já foi quebrada e escavada; o resto ainda é asfalto.
    asfaltoNovo(remendo);
    const aberto = (i, j) => remendo(i, j, 1) && i + j + (hash % 3) >= 14 + ((i * 5 + j * 3) % 2);
    pintarMascara(aberto, () => { textura('terraEscura0'); });
    pintarMascara((i, j) => aberto(i, j) && aberto(i + 1, j) && aberto(i, j + 1) && aberto(i - 1, j) && aberto(i, j - 1), () => { textura('terraEscura1'); escurecer(0.5); });
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 16; i++) {
        if (!remendo(i, j, 1) || aberto(i, j)) continue;
        if (aberto(i + 1, j) || aberto(i, j + 1)) ponto(i, j, '#2b2330'); // borda quebrada
      }
    }
    return;
  }

  // 'buraco': terra revirada em volta, borda de terra escura e o buraco afundando no centro.
  pintarMascara((i, j) => dentro(i, j, 8, 8.6, 7, 6.2), () => textura('terraClara0'));
  pintarMascara((i, j) => dentro(i, j, 8, 8.8, 5.8, 5), () => textura('terraEscura0'));
  pintarMascara((i, j) => dentro(i, j, 8, 9, 4.4, 3.6), () => { textura('terraEscura1'); escurecer(0.62); });
  pintarMascara((i, j) => dentro(i, j, 8, 9.4, 2.8, 2.1), () => escurecer(0.6));
}

/**
 * Para cada parque/praça registrado, monta uma grade de passagem com células
 * de LAZER_CEL unidades: livre = grama ou caminho sem copa de árvore, banco,
 * canteiro ou fonte. Fica só a maior região conectada, onde pessoas e bichos
 * circulam (js/brincadeiras.js calcula as rotas com BFS nessa grade).
 */
function zonasLivres(plantio) {
  const zonas = [];
  const sobrepoe = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // Copas: os pés não podem ficar embaixo da folhagem (a árvore está no fundo).
  const copas = plantio.arvores.map((a) => ({ x: a.x - 1, y: a.y - 1, w: a.porte + 2, h: a.porte + 1 }));
  const C = LAZER_CEL;
  for (const area of plantio.lazer) {
    const colunas = Math.floor((area.w - 4) / C);
    const linhas = Math.floor((area.h - 6) / C);
    if (colunas < 3 || linhas < 3) continue;
    const ox = area.x + 2;
    const oy = area.y + 5; // a cabeça (5 unidades acima dos pés) fica dentro do lote
    const ocupados = area.ocupados.map((o) => ({ x: o.x + area.x - 1, y: o.y + area.y - 1, w: o.w + 2, h: o.h + 2 }));
    const livre = new Uint8Array(colunas * linhas);
    for (let l = 0; l < linhas; l++) {
      for (let c = 0; c < colunas; c++) {
        const r = { x: ox + c * C, y: oy + l * C, w: C, h: C };
        if (!copas.some((o) => sobrepoe(r, o)) && !ocupados.some((o) => sobrepoe(r, o))) livre[l * colunas + c] = 1;
      }
    }
    // Maior componente conectado (vizinhança 4), para toda rota existir.
    const comp = new Int32Array(colunas * linhas).fill(-1);
    let melhor = -1;
    let tamMelhor = 0;
    for (let i = 0; i < livre.length; i++) {
      if (!livre[i] || comp[i] >= 0) continue;
      const fila = [i];
      comp[i] = i;
      for (let k = 0; k < fila.length; k++) {
        const v = fila[k];
        const l = Math.floor(v / colunas);
        const c = v % colunas;
        for (const [dl, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const l2 = l + dl;
          const c2 = c + dc;
          const u = l2 * colunas + c2;
          if (l2 < 0 || l2 >= linhas || c2 < 0 || c2 >= colunas || !livre[u] || comp[u] >= 0) continue;
          comp[u] = i;
          fila.push(u);
        }
      }
      if (fila.length > tamMelhor) { tamMelhor = fila.length; melhor = i; }
    }
    if (tamMelhor < 20) continue;
    for (let i = 0; i < livre.length; i++) livre[i] = comp[i] === melhor ? 1 : 0;
    zonas.push({ x: ox, y: oy, cel: C, colunas, linhas, livre, celulasLivres: tamMelhor, semente: area.semente });
  }
  return zonas;
}

/** Guarda um parque/praça para as brincadeiras; `ocupados` em coordenadas do lote. */
function registrarLazer(x, y, W, H, ocupados, rnd) {
  if (plantioCenario) plantioCenario.lazer.push({ x, y, w: W, h: H, ocupados, semente: Math.floor(rnd() * 0x100000000) });
}

/** Um bosque compartilha espécies predominantes, com algumas árvores de contraste. */
function plantarArvores(g, x, y, arvores, predominante) {
  const verdes = ['pinheiro', 'pinheiroPrimavera', 'carvalho', 'carvalhoFlorido'];
  // Num bosque de sakuras, elas aparecem três vezes mais que as outras espécies.
  const principais = predominante === 'sakura' ? ['sakura', 'sakura', 'sakura'] : [predominante];
  for (const a of arvores) {
    const lista = a.tipo < 0.7 ? [...principais, ...verdes] : Sprites.DE_CALCADA;
    const variedade = escolherArvore(sorteio(a.semente, 1), lista);
    arvore(g, x + a.x, y + a.y, variedade, a.semente, a.porte);
  }
}

/** Parque com plantio orgânico que preserva caminhos, canteiros e bancos. */
function parque(g, x, y, W, H, rnd) {
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  gramado(ret, W, H, rnd);
  const tipo = rnd();
  const predominante = escolher(['pinheiro', 'pinheiroPrimavera', 'carvalho', 'carvalhoFlorido', 'sakura'], rnd());
  if (tipo < 0.25 && W >= 32) {
    plantarArvores(g, x, y, distribuirArvores(W, H, rnd, { bosque: true }), predominante);
    return;
  }
  const obstaculos = [];
  const mx = Math.floor(W / 2) - 2;
  const my = Math.floor(H / 2) - 2;
  ret(mx, 1, 4, H - 3, CAMINHO.piso);
  ret(mx + 3, 1, 1, H - 3, CAMINHO.borda);
  obstaculos.push({ x: mx, y: 1, w: 5, h: H - 3 });
  if (tipo < 0.65) {
    // Caminho em cruz
    ret(1, my, W - 2, 4, CAMINHO.piso);
    ret(1, my + 3, W - 2, 1, CAMINHO.borda);
    obstaculos.push({ x: 1, y: my, w: W - 2, h: 5 });
  }
  const caminhos = obstaculos.length; // caminhos podem receber as brincadeiras
  // Canteiros de flores e árvores em cada quadrante
  const quadrantes = [[1, 1, mx - 1, my - 1], [mx + 4, 1, W - mx - 5, my - 1],
    [1, my + 4, mx - 1, H - my - 6], [mx + 4, my + 4, W - mx - 5, H - my - 6]];
  for (const [qx, qy, qw, qh] of quadrantes) {
    if (qw < 8 || qh < 6) continue;
    const cw = Math.min(qw - 2, 6 + Math.floor(rnd() * 5));
    const ch = Math.min(qh - 2, 4 + Math.floor(rnd() * 2));
    if (rnd() < 0.75) {
      const fx = qx + 1 + Math.floor(rnd() * (qw - cw - 1));
      const fy = qy + qh - ch - 1;
      canteiro(ret, fx, fy, cw, ch, rnd);
      obstaculos.push({ x: fx, y: fy, w: cw, h: ch });
    } else {
      const sprite = Vegetacao.sprite({ tipo: 'rock', estacao: 'summer', estagio: 1, variante: Math.floor(rnd() * 10) });
      g.drawImage(sprite, x + qx, y + qy, 8, 8);
      obstaculos.push({ x: qx, y: qy, w: 8, h: 8 });
    }
  }
  if (rnd() < 0.7) {
    banco(ret, mx - 6, my - 4);
    obstaculos.push({ x: mx - 6, y: my - 4, w: 5, h: 3 });
  }
  if (rnd() < 0.7) {
    banco(ret, mx + 5, my + 5);
    obstaculos.push({ x: mx + 5, y: my + 5, w: 5, h: 3 });
  }
  plantarArvores(g, x, y, distribuirArvores(W, H, rnd, { obstaculos }), predominante);
  registrarLazer(x, y, W, H, obstaculos.slice(caminhos), rnd);
}

/**
 * Praça com fonte: gramado com um círculo de piso de pedra (tom terracota, para
 * não ser confundido com o asfalto), a fonte no meio, canteiros nos cantos,
 * árvores e bancos.
 */
function pracaComFonte(g, x, y, W, H, rnd) {
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  gramado(ret, W, H, rnd);
  const cx = Math.floor(W / 2);
  const cy = Math.floor(H / 2);
  const piso = Math.floor(Math.min(W, H) / 2) - 3;
  for (let j = -piso; j <= piso; j += 0.5) {
    for (let i = -piso; i <= piso; i += 0.5) {
      const d = Math.hypot(i + 0.25, j + 0.25);
      if (d > piso) continue;
      const junta = Math.floor(d * 2) % 6 === 0;
      ret(cx + i, cy + j, 0.5, 0.5, d > piso - 0.5 ? '#8f7563' : junta ? '#b39a86' : '#cdb9a0');
    }
  }
  // Caminhos do círculo até as bordas
  ret(cx - 2, 1, 4, cy - piso, CAMINHO.piso);
  ret(cx - 2, cy + piso, 4, H - cy - piso - 2, CAMINHO.piso);
  // Canteiros nos quatro cantos
  const cw = Math.max(6, cx - 5);
  for (const [qx, qy] of [[2, 2], [W - cw - 2, 2], [2, H - 7], [W - cw - 2, H - 7]]) canteiro(ret, qx, qy, cw, 5, rnd);
  // Árvores nas laterais
  if (H >= 48) {
    arvore(g, x - 3, y + cy - 14, rnd());
    arvore(g, x + W - 13, y + cy - 14, rnd());
  }
  // A bacia do sprite animado (js/fontes.js) tem 32 px de largura: raio de 8 unidades.
  // O jato sobe até 11 unidades acima do centro, então só há banco do lado de baixo.
  const raio = 8;
  FONTES_PRACA.push({ x: x + cx, y: y + cy });
  banco(ret, cx - 2, cy + raio + 2);
  const ocupados = [{ x: cx - raio - 1, y: cy - raio - 5, w: 2 * raio + 3, h: 2 * raio + 10 }];
  for (const [qx, qy] of [[2, 2], [W - cw - 2, 2], [2, H - 7], [W - cw - 2, H - 7]]) ocupados.push({ x: qx, y: qy, w: cw, h: 5 });
  registrarLazer(x, y, W, H, ocupados, rnd);
}

function estacionamento(g, x, y, W, H, rnd) {
  const ret = (dx, dy, w, h, cor) => {
    g.fillStyle = cor;
    g.fillRect(x + dx, y + dy, w, h);
  };
  ret(0, 0, W, H, '#302f35');
  ret(1, 1, W - 2, H - 2, '#9a9690');
  ret(1, 1, W - 2, 1, '#b5b2ab');
  // Carros estacionados em cores apagadas, para não serem confundidos com os do jogo
  const cores = ['#8f625b', '#5f6180', '#9a968f', '#5b5d69', '#a28559'];
  for (let fileira = 0; fileira + 7 <= H - 2; fileira += 8) {
    for (let dx = 2; dx + 4 <= W - 1; dx += 4) {
      ret(dx, 2 + fileira, 1, 6, '#c4c0bb');
      if (dx + 4 > W - 2 || rnd() < 0.45) continue;
      const cor = escolher(cores, rnd());
      ret(dx + 1, 3 + fileira, 3, 5, '#302f35');
      ret(dx + 1, 3 + fileira, 3, 4, cor);
      ret(dx + 1, 4 + fileira, 3, 1, '#3c3d51');
      ret(dx + 1.5, 3 + fileira, 2, 0.5, '#b3ada1');
      ret(dx + 1.5, 4 + fileira, 0.5, 1, '#a5b4bd');
      ret(dx + 1, 6 + fileira, 3, 0.5, '#625c58');
      ret(dx + 1.5, 6.5 + fileira, 0.5, 0.5, '#d8cfb4');
      ret(dx + 3, 6.5 + fileira, 0.5, 0.5, '#d8cfb4');
    }
  }
}

/** Sakuras (cerejeiras em flor) são raras: no máximo MAX_SAKURAS por mapa. */
const MAX_SAKURAS = 10;
let sakuras = 0;

/**
 * Escolhe uma variedade da lista por `r` (0..1). Se cair numa sakura e o mapa
 * já tiver MAX_SAKURAS, usa a próxima variedade da lista que não seja sakura.
 */
function escolherArvore(r, lista = Sprites.VARIEDADES) {
  let i = Math.floor(r * lista.length) % lista.length;
  if (lista[i] === 'sakura') {
    if (sakuras < MAX_SAKURAS) sakuras++;
    else {
      for (let k = 1; k <= lista.length && lista[i] === 'sakura'; k++) i = (i + 1) % lista.length;
      if (lista[i] === 'sakura') i = lista.findIndex((v) => v !== 'sakura');
    }
  }
  return lista[i];
}

/**
 * (x, y) é o canto do sprite. A semente controla a silhueta; porte é sua
 * resolução lógica; a copa é gerada no dobro dessa resolução, sem esticar pixels.
 */
function arvore(g, x, y, tipo = 0, semente = null, porte = 16) {
  const variedade = typeof tipo === 'string' ? tipo : escolherArvore(tipo);
  if (semente === null) {
    const base = typeof tipo === 'number' ? tipo * 0x100000000 : 0;
    semente = Math.floor(sorteio(base, x, y) * 0x100000000);
  }
  if (plantioCenario) {
    plantioCenario.arvores.push({ x, y, variedade, semente, porte });
    return;
  }
  const sprite = Sprites.arvore(variedade, semente, porte * 2);
  g.drawImage(sprite, x, y, porte, porte);
}

/* ------------------------------------------------------------------ */
/* Marcas do A e do B                                                  */
/* ------------------------------------------------------------------ */

function marcaNoChao(g, x, y, tipo) {
  if (tipo === 'saida') {
    // Moldura verde tracejada: área de saída
    for (let i = 1; i < 15; i++) {
      const cor = i % 4 < 2 ? COR.saida : COR.saidaEscura;
      g.fillStyle = cor;
      g.fillRect(x + i, y + 1, 1, 1);
      g.fillRect(x + i, y + 14, 1, 1);
      g.fillRect(x + 1, y + i, 1, 1);
      g.fillRect(x + 14, y + i, 1, 1);
    }
  } else {
    // Moldura quadriculada: linha de chegada
    for (let i = 1; i < 15; i++) {
      for (const [dx, dy] of [[i, 1], [i, 14], [1, i], [14, i]]) {
        g.fillStyle = (dx + dy) % 2 ? COR.chegadaEscura : COR.chegadaClara;
        g.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  }
}

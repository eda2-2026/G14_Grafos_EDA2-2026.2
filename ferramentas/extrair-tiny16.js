/**
 * ferramentas/extrair-tiny16.js
 *
 * Converte os tiles usados do Tiny16 (assets/tiny16/tiny-16.png) em texto
 * (uma letra por pixel) e grava js/tiles-tiny16.js.
 *
 * Por que texto e não a imagem? Aberto por file://, o navegador não deixa o
 * canvas ler os pixels de uma imagem. Com os tiles em texto, eles passam pelo
 * mesmo caminho da arte original (paleta, cache, ampliação sem suavização) e o
 * jogo continua abrindo com dois cliques no index.html.
 *
 * Só precisa rodar de novo se mudar a lista de tiles:
 *   node ferramentas/extrair-tiny16.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RAIZ = path.join(__dirname, '..');
const ORIGEM = path.join(RAIZ, 'assets', 'tiny16', 'tiny-16.png');
const DESTINO = path.join(RAIZ, 'js', 'tiles-tiny16.js');
const TAM = 16;

// Índice do tile na folha (10 colunas) -> nome usado no jogo
const TILES = {
  0: 'grama0', 1: 'grama1', 2: 'grama2', 3: 'grama3',
  4: 'terraClara0', 5: 'terraClara1', 14: 'terraEscura0', 15: 'terraEscura1',
  7: 'arbusto', 8: 'floresVermelhas', 9: 'floresAzuis',
  17: 'cercaCimaEsq', 19: 'cercaCimaDir', 37: 'cercaBaixoEsq', 39: 'cercaBaixoDir',
  84: 'arvoreCimaEsq', 85: 'arvoreCimaDir', 94: 'arvoreBaixoEsq', 95: 'arvoreBaixoDir',
  90: 'canteiro', 91: 'canteiroAzul', 92: 'canteiroVermelho',
};

// Cor -> letra. As mesmas letras são usadas pela paleta em js/sprites.js.
const LETRAS = {
  '#c5ccb8': 'c', '#433455': 'k', '#93a167': 'g', '#557064': 'G',
  '#9a9a97': 's', '#6f6776': 'S', '#7ca4c5': 'u', '#666092': 'U',
  '#be955c': 'w', '#8d6268': 'W', '#c28d75': 'q', '#9a4f50': 'r',
  '#c6868e': 'p', '#67ad73': 'l', '#387080': 't', '#a593a5': 'm',
  '#8b5580': 'M', '#6e6962': 'n', '#7e9e99': 'e', '#5d6872': 'E',
  '#416aa3': 'b', '#9d9f7f': 'o', '#64b1af': 'a',
};

function lerPng(arquivo) {
  const b = fs.readFileSync(arquivo);
  let o = 8;
  let largura;
  let altura;
  const paleta = [];
  let transparencia = [];
  const dados = [];
  while (o < b.length) {
    const tam = b.readUInt32BE(o);
    const tipo = b.toString('ascii', o + 4, o + 8);
    const d = b.subarray(o + 8, o + 8 + tam);
    if (tipo === 'IHDR') {
      largura = d.readUInt32BE(0);
      altura = d.readUInt32BE(4);
      if (d[8] !== 8 || d[9] !== 3) throw new Error('Esperava PNG indexado de 8 bits');
    }
    if (tipo === 'PLTE') {
      for (let i = 0; i < tam; i += 3) {
        paleta.push('#' + [d[i], d[i + 1], d[i + 2]].map((x) => x.toString(16).padStart(2, '0')).join(''));
      }
    }
    if (tipo === 'tRNS') transparencia = [...d];
    if (tipo === 'IDAT') dados.push(d);
    o += 12 + tam;
  }

  // Desfaz os filtros de linha do PNG
  const bruto = zlib.inflateSync(Buffer.concat(dados));
  const linhas = [];
  let anterior = Buffer.alloc(largura);
  for (let y = 0; y < altura; y++) {
    const filtro = bruto[y * (largura + 1)];
    const linha = Buffer.from(bruto.subarray(y * (largura + 1) + 1, (y + 1) * (largura + 1)));
    for (let x = 0; x < largura; x++) {
      const a = x > 0 ? linha[x - 1] : 0;
      const c = anterior[x];
      const ac = x > 0 ? anterior[x - 1] : 0;
      let p = 0;
      if (filtro === 1) p = a;
      else if (filtro === 2) p = c;
      else if (filtro === 3) p = (a + c) >> 1;
      else if (filtro === 4) {
        const est = a + c - ac;
        const pa = Math.abs(est - a);
        const pc = Math.abs(est - c);
        const pac = Math.abs(est - ac);
        p = pa <= pc && pa <= pac ? a : pc <= pac ? c : ac;
      }
      linha[x] = (linha[x] + p) & 255;
    }
    linhas.push(linha);
    anterior = linha;
  }

  const letra = (indice) => {
    if (transparencia[indice] === 0) return '.';
    const cor = paleta[indice];
    if (!LETRAS[cor]) throw new Error(`Cor sem letra: ${cor}`);
    return LETRAS[cor];
  };
  return { largura, linhas, letra };
}

const png = lerPng(ORIGEM);
const colunas = png.largura / TAM;
const saida = {};
for (const [indice, nome] of Object.entries(TILES)) {
  const tx = (indice % colunas) * TAM;
  const ty = Math.floor(indice / colunas) * TAM;
  saida[nome] = [];
  for (let y = 0; y < TAM; y++) {
    let texto = '';
    for (let x = 0; x < TAM; x++) texto += png.letra(png.linhas[ty + y][tx + x]);
    saida[nome].push(texto);
  }
}

const corpo = Object.entries(saida)
  .map(([nome, linhas]) => `  ${nome}: [\n${linhas.map((l) => `    '${l}',`).join('\n')}\n  ],`)
  .join('\n');

fs.writeFileSync(
  DESTINO,
  `/**
 * tiles-tiny16.js (gerado por ferramentas/extrair-tiny16.js, não edite à mão)
 *
 * Tiles de 16 x 16 px do "Tiny16 Tileset",.
 * Cada letra é um pixel; a cor de cada letra está em PALETA_TINY16 (js/sprites.js).
 *
 */

const TILES_TINY16 = {
${corpo}
};
`,
);
console.log(`${Object.keys(saida).length} tiles gravados em ${path.relative(RAIZ, DESTINO)}`);

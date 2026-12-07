/**
 * ferramentas/extrair-kenney.js
 *
 * Converte os tiles usados do "RPG Urban Pack",
 * (assets/kenney-urbano/tilemap_packed.png) em texto (uma letra por pixel) e
 * grava js/tiles-kenney.js. Mesmo motivo do extrair-tiny16.js: aberto por
 * file://, o navegador não deixa o canvas ler os pixels de uma imagem.
 *
 * Só precisa rodar de novo se mudar a lista de tiles:
 *   node ferramentas/extrair-kenney.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RAIZ = path.join(__dirname, '..');
const ORIGEM = path.join(RAIZ, 'assets', 'kenney-urbano', 'tilemap_packed.png');
const DESTINO = path.join(RAIZ, 'js', 'tiles-kenney.js');
const TAM = 16;

// Índice do tile na folha (27 colunas) -> nome usado no jogo
const TILES = {
  307: 'cone',
  265: 'arvore',
  292: 'arvoreLarga',
};

// Cor original -> letra. As cores ficam em PALETA_KENNEY, no arquivo gerado.
const LETRAS = {
  '#21837c': 'k', '#42dfab': 'h', '#38cbab': 'g', '#30b6af': 'G',
  '#ae5242': 't', '#f5aa57': 'o', '#dc8652': 'O',
  '#7d4552': 'c', '#a09cca': 'r', '#cdc9e7': 'R',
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
const paleta = Object.entries(LETRAS).map(([cor, letra]) => `${letra}: '${cor}'`).join(', ');

fs.writeFileSync(
  DESTINO,
  `/**
 * tiles-kenney.js (gerado por ferramentas/extrair-kenney.js, não edite à mão)
 *
 * Tiles de 16 x 16 px do "RPG Urban Pack",.
 * Cada letra é um pixel.
 */

// Cores originais do pacote
const PALETA_KENNEY = { ${paleta} };

const TILES_KENNEY = {
${corpo}
};
`,
);
console.log(`${Object.keys(saida).length} tiles gravados em ${path.relative(RAIZ, DESTINO)}`);

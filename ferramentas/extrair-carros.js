/** Converte os PNGs RGBA do Tiny Cars em pixels RLE.
 * Sem dependências. Preserva cores e transparência e permite abrir via file://.
 * Executar: node ferramentas/extrair-carros.js
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const raiz = path.join(__dirname, '..');

function lerRGBA(arquivo) {
  const png = fs.readFileSync(arquivo);
  if (!png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw Error('PNG inválido');
  const largura = png.readUInt32BE(16), altura = png.readUInt32BE(20);
  if (png[24] !== 8 || png[25] !== 6 || png[28] !== 0) throw Error('Esperava RGBA de 8 bits sem entrelaçamento');
  const partes = [];
  for (let pos = 8; pos < png.length;) {
    const tamanho = png.readUInt32BE(pos);
    if (png.toString('ascii', pos + 4, pos + 8) === 'IDAT') partes.push(png.subarray(pos + 8, pos + 8 + tamanho));
    pos += tamanho + 12;
  }
  const bruto = zlib.inflateSync(Buffer.concat(partes));
  const passo = largura * 4;
  const pixels = Buffer.alloc(passo * altura);
  for (let y = 0; y < altura; y++) {
    const filtro = bruto[y * (passo + 1)];
    if (filtro > 4) throw Error('Filtro PNG inválido');
    for (let x = 0; x < passo; x++) {
      const i = y * passo + x;
      const a = x >= 4 ? pixels[i - 4] : 0;
      const b = y ? pixels[i - passo] : 0;
      const c = y && x >= 4 ? pixels[i - passo - 4] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
        ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const anterior = [0, a, b, Math.floor((a + b) / 2), paeth][filtro];
      pixels[i] = (bruto[y * (passo + 1) + x + 1] + anterior) & 255;
    }
  }
  return { largura, altura, pixels };
}

const paleta = [0];
const indices = new Map([[0, 0]]);
const carros = {};
for (const [alg, arquivo] of [['bfs', 'red32a.png'], ['dfs', 'blue32a.png']]) {
  const png = lerRGBA(path.join(raiz, 'assets', 'tiny-cars', arquivo));
  if (png.largura !== 256 || png.altura !== 32) throw Error('Esperava oito quadros de 32 × 32');
  carros[alg] = {};
  for (const [direcao, quadro] of Object.entries({ esquerda: 1, cima: 3, direita: 5, baixo: 7 })) {
    const rle = [];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * png.largura + quadro * 32 + x) * 4;
        const cor = png.pixels[i + 3] ? png.pixels.readUInt32BE(i) : 0;
        if (!indices.has(cor)) { indices.set(cor, paleta.length); paleta.push(cor); }
        const indice = indices.get(cor);
        if (rle.length && rle[rle.length - 1] === indice) rle[rle.length - 2]++;
        else rle.push(1, indice);
      }
    }
    carros[alg][direcao] = rle;
  }
}
const saida = `/** Gerado por ferramentas/extrair-carros.js. Tiny Cars.
 * Paleta RGBA e pares [quantidade, índice] por quadro, sem alterar a arte.
 */
const CARROS_TINY = Object.freeze(${JSON.stringify({ tamanho: 32, paleta, carros })});
`;
fs.writeFileSync(path.join(raiz, 'js', 'carros-tiny.js'), saida);
console.log(`Carros extraídos: 8 quadros, ${paleta.length} cores, ${Buffer.byteLength(saida)} bytes.`);

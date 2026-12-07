/** Leitura de PNG RGBA usada somente na conversão offline, sem dependências. */
const fs = require('node:fs');
const zlib = require('node:zlib');

function lerRGBA(arquivo) {
  const png = fs.readFileSync(arquivo);
  if (!png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw Error('PNG inválido');
  const largura = png.readUInt32BE(16), altura = png.readUInt32BE(20);
  if (png[24] !== 8 || png[25] !== 6 || png[28] !== 0) throw Error('Esperava RGBA de 8 bits sem entrelaçamento');
  const partes = [];
  for (let pos = 8; pos + 12 <= png.length;) {
    const tamanho = png.readUInt32BE(pos);
    const tipo = png.toString('ascii', pos + 4, pos + 8);
    if (tipo === 'IEND') break;
    if (tipo === 'IDAT') partes.push(png.subarray(pos + 8, pos + 8 + tamanho));
    pos += tamanho + 12;
  }
  const bruto = zlib.inflateSync(Buffer.concat(partes));
  const passo = largura * 4, pixels = Buffer.alloc(passo * altura);
  for (let y = 0; y < altura; y++) for (let x = 0; x < passo; x++) {
    const filtro = bruto[y * (passo + 1)], i = y * passo + x;
    if (filtro > 4) throw Error('Filtro PNG inválido');
    const a = x >= 4 ? pixels[i - 4] : 0, b = y ? pixels[i - passo] : 0;
    const c = y && x >= 4 ? pixels[i - passo - 4] : 0;
    const p = a + b - c;
    const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
      ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
    pixels[i] = (bruto[y * (passo + 1) + x + 1] + [0, a, b, Math.floor((a + b) / 2), paeth][filtro]) & 255;
  }
  return { largura, altura, pixels };
}

function empacotar(arquivo, regiao = null) {
  const png = lerRGBA(arquivo);
  const r = regiao || { x: 0, y: 0, largura: png.largura, altura: png.altura };
  const paleta = [0], cores = new Map([[0, 0]]);
  const indices = Buffer.alloc(r.largura * r.altura * 2);
  for (let y = 0; y < r.altura; y++) for (let x = 0; x < r.largura; x++) {
    const i = ((r.y + y) * png.largura + r.x + x) * 4;
    const rgba = png.pixels[i + 3] ? png.pixels.readUInt32BE(i) : 0;
    if (!cores.has(rgba)) { cores.set(rgba, paleta.length); paleta.push(rgba); }
    if (paleta.length > 65536) throw Error('Paleta excede 16 bits');
    indices.writeUInt16LE(cores.get(rgba), (y * r.largura + x) * 2);
  }
  return { largura: r.largura, altura: r.altura, paleta, pixels: zlib.deflateSync(indices).toString('base64') };
}

module.exports = { lerRGBA, empacotar };

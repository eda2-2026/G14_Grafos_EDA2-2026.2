/** Gera a folha de sprites animada da fonte das praças (arte original do projeto).
 * Sem dependências. Cada quadro é desenhado pixel a pixel numa grade de caracteres;
 * o resultado vai para js/fonte-dados.js (usado pelo jogo, abre via file://) e para
 * assets/fonte-animada/fonte-agua.png (folha com os quadros lado a lado, para consulta).
 * Executar: node ferramentas/gerar-fonte.js [prévia.png] [escala]
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const raiz = path.join(__dirname, '..');

const LARGURA = 36;
const ALTURA = 44;
const ANCORA = { x: 18, y: 28 }; // centro da bacia: o jogo alinha este pixel ao centro da praça
const QUADROS = 8;
const FPS = 8;

const PALETA = {
  '.': '00000000',
  s: '241e324d', // sombra no chão
  a: 'eee3cf', // borda de pedra, topo
  b: 'c5bba9', // borda de pedra, face
  c: '948d84', // parede da bacia
  d: '7c756d', // parede da bacia, base e juntas
  e: 'd9ceb9', // pedestal, lado iluminado
  f: 'a79f92', // pedestal, lado na sombra
  w: '4f93b8', // água
  W: '39799c', // água sob a borda
  v: '7bbbd6', // água clara
  l: '9fd3e6', // reflexo
  L: 'bfe6f5', // espuma
  h: 'e8f6ff', // brilho
};

const dentro = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

function quadro(f) {
  const t = f / QUADROS; // 0..1: o ciclo fecha no primeiro quadro
  const g = Array.from({ length: ALTURA }, () => Array(LARGURA).fill('.'));
  const pintar = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < LARGURA && y >= 0 && y < ALTURA) g[y][x] = c;
  };
  const cx = ANCORA.x;
  const cy = ANCORA.y;

  // Sombra no chão
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) if (dentro(x, y, cx, cy + 12, 17.5, 6.5)) g[y][x] = 's';

  // Parede da bacia (de frente) e borda de pedra (de cima)
  for (let y = 0; y < ALTURA; y++) {
    for (let x = 0; x < LARGURA; x++) {
      for (let d = 4; d >= 1; d--) if (y >= cy && dentro(x, y, cx, cy + d, 16, 9)) {
        g[y][x] = d >= 3 || x % 6 === 0 ? 'd' : 'c';
      }
    }
  }
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (dentro(x, y, cx, cy, 16, 9)) g[y][x] = y > cy + 5 ? 'b' : 'a';
  }

  // Água da bacia: faixa escura sob a borda de trás e reflexos fixos
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (!dentro(x, y, cx, cy + 1, 13.5, 6.5)) continue;
    g[y][x] = !dentro(x, y, cx, cy + 2.5, 13.5, 6.5) ? 'W' : 'w';
  }
  for (const [x, y] of [[8, 29], [9, 29], [27, 30], [26, 30], [12, 34], [13, 34], [24, 25], [23, 25]]) {
    if (g[y][x] === 'w') g[y][x] = 'v';
  }

  // Ondas que se abrem a partir do pé da fonte (duas por ciclo)
  for (const fase of [t, (t + 0.5) % 1]) {
    const raio = 4.5 + fase * 9.5;
    const cor = fase < 0.45 ? 'L' : 'l';
    for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
      if (fase > 0.95 || !dentro(x, y, cx, cy + 1, 13.5, 6.5) || !'wWvlL'.includes(g[y][x])) continue;
      const anel = Math.hypot((x + 0.5 - cx) / raio, (y + 0.5 - (cy + 3)) / (raio * 0.45));
      if (anel > 0.86 && anel <= 1) g[y][x] = cor;
    }
  }

  // Pedestal: base de pedra, coluna e haste sob a bacia de cima
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (dentro(x, y, cx, cy + 3, 5.5, 2.4)) g[y][x] = y <= cy + 3 ? 'a' : 'b';
  }
  for (let y = 19; y <= cy + 3; y++) {
    for (let x = 16; x <= 19; x++) g[y][x] = x <= 17 ? 'e' : 'f';
  }

  // Bacia de cima: parede, borda e água
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (y >= 17 && (dentro(x, y, cx, 18, 8, 3.5) || dentro(x, y, cx, 19, 8, 3.5))) g[y][x] = y >= 21 || x % 5 === 0 ? 'd' : 'c';
  }
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (dentro(x, y, cx, 17, 8, 3.5)) g[y][x] = y >= 19 ? 'b' : 'a';
    if (dentro(x, y, cx, 17.2, 6, 2)) g[y][x] = y <= 15 ? 'W' : 'w';
  }

  // Cortinas de água que transbordam da bacia de cima para a de baixo
  for (const x of [11, 24]) {
    for (let y = 21; y <= cy + 3; y++) pintar(x, y, (y + f * 2) % 4 < 2 ? 'L' : 'v');
    pintar(x, cy + 4, f % 2 ? 'h' : 'L'); // espuma no encontro com a água
    pintar(x - 1, cy + 4, f % 2 ? 'v' : 'l');
    pintar(x + 1, cy + 4, f % 2 ? 'l' : 'v');
  }
  for (const x of [13, 22]) {
    for (let y = 21; y <= cy + 2; y++) if ((y + f * 2 + 1) % 4 < 2) pintar(x, y, 'l');
  }

  // Jato central: sobe em ondas suaves e termina em leque
  const topo = 7 + Math.round(1.5 * Math.sin(2 * Math.PI * t));
  for (let y = topo + 1; y <= 17; y++) {
    pintar(cx - 1, y, y < topo + 4 ? 'L' : 'l');
    pintar(cx, y, y < topo + 4 ? 'h' : 'L');
  }
  pintar(cx - 1, topo, 'h');
  pintar(cx, topo, 'h');
  pintar(cx - 2, topo + 1, f % 2 ? 'L' : 'l');
  pintar(cx + 1, topo + 1, f % 2 ? 'l' : 'L');
  pintar(cx - 2, topo + 2, 'l');
  pintar(cx + 1, topo + 2, 'l');

  // Gotas em arco: partem do alto do jato e caem na bacia de cima
  const arcos = [[2, 0.0], [-2, 0.5], [4, 0.25], [-4, 0.75], [3, 0.62], [-3, 0.12]];
  for (const [dist, desvio] of arcos) {
    const u = (t + desvio) % 1;
    const x = cx + (dist > 0 ? 0 : -0.0) + dist * u;
    const y = topo + 1 + (16 - topo) * u * u;
    pintar(dist > 0 ? x : x - 1, y, u < 0.8 ? 'h' : 'L');
    if (u > 0.15) pintar(dist > 0 ? x - Math.sign(dist) * 0.8 : x - 1 - Math.sign(dist) * 0.8, y - 1.2 * u, 'l');
    if (u > 0.9) {
      pintar(x - 1, 17, 'L');
      pintar(x + 1, 17, 'L');
    }
  }
  // Marola na água de cima onde o jato cai
  const marola = (t * 2) % 1;
  for (let y = 0; y < ALTURA; y++) for (let x = 0; x < LARGURA; x++) {
    if (!dentro(x, y, cx, 17.2, 6, 2) || y <= 15) continue;
    const anel = Math.hypot((x + 0.5 - cx) / (1.5 + marola * 4), (y + 0.5 - 17.5) / (0.6 + marola * 1.3));
    if (anel > 0.8 && anel <= 1) g[y][x] = 'L';
  }

  // Brilhos que piscam na água da bacia de baixo
  const brilhos = [[7, 31], [28, 32], [11, 35], [25, 35], [15, 33], [22, 33], [6, 29], [29, 29]];
  brilhos.forEach(([x, y], k) => {
    if ((f + k * 3) % 8 < 2 && 'wWvlL'.includes(g[y][x])) g[y][x] = 'h';
  });
  return g.map((linha) => linha.join(''));
}

/* ---- PNG sem dependências (RGBA de 8 bits) ---- */
function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function bloco(tipo, dados) {
  const cab = Buffer.alloc(8);
  cab.writeUInt32BE(dados.length, 0);
  cab.write(tipo, 4, 'ascii');
  const fim = Buffer.alloc(4);
  fim.writeUInt32BE(crc32(Buffer.concat([cab.subarray(4), dados])), 0);
  return Buffer.concat([cab, dados, fim]);
}
function png(largura, altura, rgba) {
  const bruto = Buffer.alloc((largura * 4 + 1) * altura);
  for (let y = 0; y < altura; y++) rgba.copy(bruto, y * (largura * 4 + 1) + 1, y * largura * 4, (y + 1) * largura * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', zlib.deflateSync(bruto)), bloco('IEND', Buffer.alloc(0))]);
}
function folha(quadros, escala = 1) {
  const L = LARGURA * quadros.length * escala;
  const A = ALTURA * escala;
  const rgba = Buffer.alloc(L * A * 4);
  quadros.forEach((q, n) => q.forEach((linha, y) => [...linha].forEach((c, x) => {
    const hex = PALETA[c].padEnd(8, 'f');
    for (let j = 0; j < escala; j++) for (let i = 0; i < escala; i++) {
      const p = ((y * escala + j) * L + (n * LARGURA + x) * escala + i) * 4;
      for (let k = 0; k < 4; k++) rgba[p + k] = parseInt(hex.slice(k * 2, k * 2 + 2), 16);
    }
  })));
  return png(L, A, rgba);
}

const quadros = Array.from({ length: QUADROS }, (_, f) => quadro(f));

if (require.main === module) {
  const previa = process.argv[2];
  if (previa) {
    fs.writeFileSync(previa, folha(quadros, Number(process.argv[3]) || 8));
  } else {
    fs.mkdirSync(path.join(raiz, 'assets', 'fonte-animada'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'assets', 'fonte-animada', 'fonte-agua.png'), folha(quadros));
    const dados = {
      largura: LARGURA, altura: ALTURA, ancoraX: ANCORA.x, ancoraY: ANCORA.y, fps: FPS,
      paleta: PALETA, quadros,
    };
    const texto = '/** Gerado por ferramentas/gerar-fonte.js. Arte original do projeto: fonte das praças em '
      + `${QUADROS} quadros de ${LARGURA} x ${ALTURA} px.\n * Cada quadro é uma grade de caracteres; a paleta usa RGBA em hexadecimal. */\n`
      + `const FONTE_ANIMADA = Object.freeze(${JSON.stringify(dados)});\n`;
    fs.writeFileSync(path.join(raiz, 'js', 'fonte-dados.js'), texto);
    console.log(`Fonte animada: ${QUADROS} quadros de ${LARGURA} x ${ALTURA} px.`);
  }
}

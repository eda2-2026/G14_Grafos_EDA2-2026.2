/**
 * sprites.js
 *
 * Arte da cidade em 32 x 32 px. As árvores vêm dos atlas de vegetação
 * (js/vegetacao.js) e os carros de js/carros-dados.js. Grama, cercas, flores e
 * canteiros vêm dos tiles do cenário (js/tiles-cenario.js). Casas, cone, placa
 * do A, bandeira do B e ícones são arte feita aqui, na mesma paleta e em 3/4
 * (topo e frente visíveis, sombra dura para a direita e para baixo).
 *
 * Cada sprite é uma lista de textos: cada letra é um pixel e a paleta diz a
 * cor de cada letra ('.' é transparente).
 *
 * Os sprites são pintados uma vez num canvas pequeno (1 px da arte = 1 px do
 * canvas) e depois ampliados sem suavização, para os pixels ficarem nítidos.
 */

// Paleta dos tiles do cenário (as mesmas letras de js/tiles-cenario.js)
const PALETA_CENARIO = {
  c: '#c5ccb8', k: '#433455', g: '#93a167', G: '#557064',
  s: '#9a9a97', S: '#6f6776', u: '#7ca4c5', U: '#666092',
  w: '#be955c', W: '#8d6268', q: '#c28d75', r: '#9a4f50',
  p: '#c6868e', l: '#67ad73', t: '#387080', m: '#a593a5',
  M: '#8b5580', n: '#6e6962', e: '#7e9e99', E: '#5d6872',
  b: '#416aa3', o: '#9d9f7f', a: '#64b1af',
};

// Cores de telhado das casas, tiradas da paleta do cenário
// (u = telha clara, U = telha escura, h = brilho da cumeeira e do beiral)
const TELHADOS = {
  azul: { u: '#7ca4c5', U: '#666092', h: '#b3cfe2' },
  vermelho: { u: '#c6868e', U: '#9a4f50', h: '#e6b3b0' },
  verde: { u: '#67ad73', U: '#387080', h: '#a6d39a' },
  marrom: { u: '#be955c', U: '#8d6268', h: '#e0c38f' },
  roxo: { u: '#a593a5', U: '#8b5580', h: '#cdbfcd' },
};

const VARIEDADES_ARVORE = {
  carvalho: { tipo: 'oak', estacao: 'summer' },
  carvalhoFlorido: { tipo: 'oak', estacao: 'spring' },
  sakura: { tipo: 'oak', estacao: 'spring' }, // desenhada por sakura(): folhas rosadas
  carvalhoOutono: { tipo: 'oak', estacao: 'autumn' },
  pinheiro: { tipo: 'pine', estacao: 'summer' },
  pinheiroPrimavera: { tipo: 'pine', estacao: 'spring' },
  pinheiroOutono: { tipo: 'pine', estacao: 'autumn' },
};

const SOMBRA = 'rgba(43, 34, 51, 0.35)';

/* ------------------------------------------------------------------ */
/* Arte original                                                       */
/* ------------------------------------------------------------------ */

const ARTE = {
  // Ícone "Nova cidade": dado
  dado: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kcccccccccccck.',
    '.kckkccccccckck.',
    '.kckkcccccckkck.',
    '.kcccccccccccck.',
    '.kcccccccccccck.',
    '.kccccckkccccck.',
    '.kccccckkccccck.',
    '.kcccccccccccck.',
    '.kcccccccccccck.',
    '.kckkcccccckkck.',
    '.kckkcccccckkck.',
    '.kssssssssssssk.',
    '..kkkkkkkkkkkk..',
    '................',
  ],
};

// Letras 5 x 5 para as placas do A e do B
const LETRAS_5x5 = {
  A: ['.###.', '#...#', '#####', '#...#', '#...#'],
  B: ['####.', '#...#', '####.', '#...#', '####.'],
  seta: ['.#..', '..#.', '####', '..#.', '.#..'],
};

// Algarismos 3 x 5 para os números sobre as ruas
const DIGITOS_3x5 = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
};

const Sprites = (() => {
  const cache = new Map();

  /** Grade vazia (matriz de letras) para montar sprites por código. */
  function grade(largura, altura) {
    return Array.from({ length: altura }, () => Array(largura).fill('.'));
  }

  function paraTexto(g) {
    return g.map((linha) => linha.join(''));
  }

  /** Base geométrica legada; os detalhes finos são desenhados na grade de 32 px. */
  function ampliarGrade(linhas) {
    const largura = Math.max(...linhas.map((linha) => linha.length));
    return linhas.flatMap((linha) => {
      const pixels = [...linha.padEnd(largura, '.')].flatMap((cor) => [cor, cor]);
      return [[...pixels], [...pixels]];
    });
  }

  /** Contorna com 'k' todo pixel transparente vizinho (4 direções) de um pixel pintado. */
  function contornar(g) {
    const alt = g.length;
    const larg = g[0].length;
    const marcar = [];
    for (let y = 0; y < alt; y++) {
      for (let x = 0; x < larg; x++) {
        if (g[y][x] !== '.') continue;
        const pintado = (xx, yy) => yy >= 0 && yy < alt && xx >= 0 && xx < larg && g[yy][xx] !== '.' && g[yy][xx] !== 'k';
        if (pintado(x - 1, y) || pintado(x + 1, y) || pintado(x, y - 1) || pintado(x, y + 1)) marcar.push([x, y]);
      }
    }
    for (const [x, y] of marcar) g[y][x] = 'k';
    return g;
  }

  /** Pinta o sprite num canvas do tamanho da arte (guardado em cache pela chave). */
  function canvas(chave, linhas, paleta, armazenamento = cache) {
    if (armazenamento.has(chave)) return armazenamento.get(chave);
    const cv = document.createElement('canvas');
    cv.width = Math.max(...linhas.map((l) => l.length));
    cv.height = linhas.length;
    const g = cv.getContext('2d');
    linhas.forEach((linha, y) => {
      for (let x = 0; x < linha.length; x++) {
        const cor = paleta[linha[x]];
        if (!cor) continue;
        g.fillStyle = cor;
        g.fillRect(x, y, 1, 1);
      }
    });
    armazenamento.set(chave, cv);
    return cv;
  }

  /* ---------------- Tiles do cenário ---------------- */

  function tile(nome) {
    return canvas(`tile:${nome}`, TILES_CENARIO[nome], PALETA_CENARIO);
  }

  /** Rampa de luminância (0..1) das folhas da sakura: rosa-escuro nas sombras até quase branco. */
  const RAMPA_SAKURA = [
    [0, [0x7a, 0x2c, 0x55]], [0.25, [0xa8, 0x4a, 0x78]], [0.5, [0xd9, 0x6f, 0x9b]],
    [0.72, [0xf2, 0x9f, 0xbd]], [0.9, [0xfb, 0xc8, 0xd9]], [1, [0xff, 0xe8, 0xf0]],
  ];
  const sakuras = new Map();

  function rosa(l) {
    for (let i = 1; i < RAMPA_SAKURA.length; i++) {
      const [b, cb] = RAMPA_SAKURA[i];
      if (l > b) continue;
      const [a, ca] = RAMPA_SAKURA[i - 1];
      return ca.map((v, k) => Math.round(v + (cb[k] - v) * (l - a) / (b - a)));
    }
    return RAMPA_SAKURA[RAMPA_SAKURA.length - 1][1];
  }

  /**
   * Cerejeira em flor: o carvalho de primavera do Vegetacao com as folhas verdes
   * trocadas por rosa, mantendo o relevo da luz. Tronco, contorno, sombra e as
   * flores que já existem na arte ficam como estão.
   */
  function sakura(semente, tamanho) {
    const variante = Math.floor(Cidade.sorteio(semente, 31) * 10);
    const chave = `${variante}:${tamanho}`;
    if (sakuras.has(chave)) return sakuras.get(chave);
    const base = Vegetacao.sprite({ tipo: 'oak', estacao: 'spring', estagio: 2, variante, tamanho });
    const cv = document.createElement('canvas');
    cv.width = base.width;
    cv.height = base.height;
    const g = cv.getContext('2d');
    g.drawImage(base, 0, 0);
    const imagem = g.getImageData(0, 0, cv.width, cv.height);
    const d = imagem.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, verde, b] = [d[i], d[i + 1], d[i + 2]];
      if (d[i + 3] < 255 || verde < r * 0.92 || verde <= b) continue; // só folhas verdes opacas
      const luz = (0.299 * r + 0.587 * verde + 0.114 * b) / 255;
      [d[i], d[i + 1], d[i + 2]] = rosa(Math.min(1, Math.max(0, (luz - 0.15) / 0.78)));
    }
    g.putImageData(imagem, 0, 0);
    cv.limitesCopa = base.limitesCopa;
    cv.vegetacao = base.vegetacao;
    sakuras.set(chave, cv);
    return cv;
  }

  /** Um único acabamento: copas adultas Vegetacao na resolução final de cada porte. */
  function arvore(variedade, semente = 0, porte = 32) {
    const tamanho = porte > 48 ? 64 : porte > 32 ? 48 : 32;
    if (variedade === 'sakura') return sakura(semente, tamanho);
    const especie = VARIEDADES_ARVORE[variedade] || VARIEDADES_ARVORE.carvalho;
    return Vegetacao.sprite({
      ...especie,
      estagio: 2,
      variante: Math.floor(Cidade.sorteio(semente, 31) * 10),
      tamanho,
    });
  }

  /**
   * Colunas ocupadas pela copa gerada ([primeira, última]); null nas
   * palmeiras, que são largas demais para a calçada.
   */
  function copa(variedade, semente = 0, porte = 32) {
    const v = VARIEDADES_ARVORE[variedade];
    if (v.palmeira) return null;
    return arvore(variedade, semente, porte).limitesCopa;
  }

  /** Cores de copa e de folha de palmeira: contam como área verde. */
  function coresVegetacao() {
    return Vegetacao.coresVegetacao();
  }

  /* ---------------- Arte original ---------------- */

  function arte(nome) {
    const chave = `arte32:${nome}`;
    if (cache.has(chave)) return cache.get(chave);
    const g = ampliarGrade(ARTE[nome]);
    for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[y].length - 1; x++) {
      if (g[y][x] === 's' && (x + y) % 5 === 0) g[y][x] = 'c';
      if (g[y][x] === 'w' && x % 5 === 1 && y % 3 === 0) g[y][x] = 'c';
      if (g[y][x] === 'g' && (x + y * 2) % 11 === 0) g[y][x] = 'G';
    }
    return canvas(chave, paraTexto(g), PALETA_CENARIO);
  }

  /* ---------------- Carros ---------------- */

  /** Sprite original em quatro vistas, com contorno duplo opcional em cache. */
  function carro(alg, direcao, destaque = false) {
    const chave = `carro:${alg}:${direcao}:${destaque}`;
    if (cache.has(chave)) return cache.get(chave);
    const tamanho = DADOS_CARROS.tamanho;
    const margem = destaque ? 2 : 0;
    const cv = document.createElement('canvas');
    cv.width = cv.height = tamanho + margem * 2;
    const g = cv.getContext('2d');
    const original = g.createImageData(tamanho, tamanho);
    const dados = original.data;
    const rle = DADOS_CARROS.carros[alg][direcao];
    let pixel = 0;
    for (let i = 0; i < rle.length; i += 2) {
      const cor = DADOS_CARROS.paleta[rle[i + 1]];
      for (let n = 0; n < rle[i]; n++, pixel++) {
        const p = pixel * 4;
        dados[p] = cor >>> 24;
        dados[p + 1] = (cor >>> 16) & 255;
        dados[p + 2] = (cor >>> 8) & 255;
        dados[p + 3] = cor & 255;
      }
    }
    if (destaque) {
      const borda = g.createImageData(cv.width, cv.height);
      // Duas dilatações da silhueta: escuro por fora e creme junto à lataria.
      for (const [raio, cor] of [[2, [37, 32, 45]], [1, [255, 245, 215]]]) {
        for (let y = 0; y < tamanho; y++) {
          for (let x = 0; x < tamanho; x++) {
            if (dados[(y * tamanho + x) * 4 + 3] < 128) continue;
            for (let dy = -raio; dy <= raio; dy++) {
              for (let dx = -raio; dx <= raio; dx++) {
                if (raio === 2 && dx * dx + dy * dy > 5) continue;
                const p = ((y + margem + dy) * cv.width + x + margem + dx) * 4;
                borda.data.set([...cor, 255], p);
              }
            }
          }
        }
      }
      g.putImageData(borda, 0, 0);
      const arte = carro(alg, direcao);
      g.drawImage(arte, margem, margem);
    } else g.putImageData(original, 0, 0);
    cache.set(chave, cv);
    return cv;
  }

  /** Duas vistas 3/4 do cavalete: só o eixo no chão muda; os pés ficam verticais. */
  function barreira(vertical = false) {
    const chave = `barreira32:perspectiva:${vertical}`;
    if (cache.has(chave)) return cache.get(chave);
    const g = grade(32, 32);
    const p = (x, y, cor) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) g[y][x] = cor; };
    const ret = (x, y, w, h, cor) => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) p(i, j, cor);
    };
    // Rasteriza faces com pixels inteiros, sem suavizar as diagonais.
    const face = (vertices, cor) => {
      const xs = vertices.map(([x]) => x), ys = vertices.map(([, y]) => y);
      for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
        for (let x = Math.min(...xs); x < Math.max(...xs); x++) {
          let dentro = false;
          for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
            const [xi, yi] = vertices[i], [xj, yj] = vertices[j];
            if ((yi > y + 0.5) !== (yj > y + 0.5)
              && x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi) dentro = !dentro;
          }
          if (dentro) p(x, y, typeof cor === 'function' ? cor(x, y) : cor);
        }
      }
    };
    const apoio = (x, topo, chao) => {
      ret(x, topo, 3, chao - topo, 'k');
      ret(x + 1, topo, 1, chao - topo, 's');
      ret(x + 2, topo, 1, chao - topo, 'm');
      ret(x - 2, chao, 7, 2, 'k');
      ret(x - 1, chao, 5, 1, 'm');
    };
    if (vertical) {
      // Rua horizontal: a prancha recua em profundidade; as pernas não giram.
      face([[8, 21], [16, 21], [30, 29], [28, 31], [19, 31]], 'z');
      apoio(10, 11, 20);
      apoio(22, 22, 29);
      face([[10, 4], [13, 2], [25, 14], [22, 16]], 'h');
      face([[22, 16], [25, 14], [25, 22], [22, 25]], 'd');
      face([[10, 4], [22, 16], [22, 25], [10, 13]], 'k');
      face([[11, 6], [21, 16], [21, 23], [11, 13]], (x, y) => (x + y) % 9 < 4 ? 'r' : 'w');
      for (let i = 0; i < 12; i++) p(10 + i, 4 + i, 'h');
      for (const [x, y] of [[11, 8], [20, 18]]) { p(x, y, 's'); p(x, y + 3, 'k'); }
      ret(11, 1, 2, 3, 'a'); p(11, 1, 'w');
      ret(22, 12, 2, 3, 'a'); p(22, 12, 'w');
    } else {
      // Rua vertical: frente, topo iluminado e espessura à direita.
      face([[3, 27], [27, 26], [32, 29], [9, 31]], 'z');
      apoio(5, 15, 26);
      apoio(25, 15, 26);
      face([[1, 8], [4, 5], [31, 5], [28, 8]], 'h');
      face([[28, 8], [31, 5], [31, 14], [28, 18]], 'd');
      ret(1, 8, 27, 10, 'k');
      face([[2, 9], [27, 9], [27, 17], [2, 17]], (x, y) => (x + y) % 10 < 5 ? 'r' : 'w');
      for (let x = 2; x < 28; x++) p(x, 8, 'h');
      for (const x of [5, 25]) {
        ret(x, 3, 3, 3, 'a'); p(x, 3, 'w'); ret(x + 1, 6, 1, 2, 'm');
        p(x, 11, 's'); p(x, 15, 'k');
      }
    }
    return canvas(chave, paraTexto(g), {
      k: '#512a2d', m: '#514c4a', s: '#b5b6b2', r: '#d8473b', h: '#f29575', w: '#fff5e4', a: '#ffd25c',
      d: '#953b37', z: 'rgba(43, 34, 51, 0.35)',
    });
  }


  /**
   * Linha de chegada em 3/4, nas mesmas duas vistas do cavalete: faixa
   * quadriculada no chão, atravessando a rua, e um pórtico com a letra B.
   * `vertical` = rua horizontal (a faixa corta a rua de cima a baixo).
   */
  function linhaChegada(vertical = false) {
    const chave = `chegada32:${vertical}`;
    if (cache.has(chave)) return cache.get(chave);
    const g = grade(32, 32);
    const p = (x, y, cor) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) g[y][x] = cor; };
    const ret = (x, y, w, h, cor) => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) p(i, j, typeof cor === 'function' ? cor(i, j) : cor);
    };
    const xadrez = (x, y) => ((x >> 1) + (y >> 1)) % 2 ? 'k' : 'w';
    const mastro = (x, topo, chao) => {
      ret(x, topo, 2, chao - topo, 'm');
      ret(x + 1, topo, 1, chao - topo, 's');
      ret(x - 1, chao, 4, 1, 'z');
      p(x, topo - 1, 'a'); p(x + 1, topo - 1, 'a');
    };
    const letraB = (ox, oy) => LETRAS_5x5.B.forEach((linha, y) => [...linha].forEach((c, x) => {
      if (c === '#') p(ox + x, oy + y, 'w');
    }));
    if (vertical) {
      // Rua horizontal: faixa no chão de cima a baixo; o pórtico recua em profundidade.
      ret(14, 0, 4, 32, xadrez);
      mastro(9, 6, 15);   // mastro do fundo
      mastro(21, 16, 30); // mastro da frente
      // Faixa do pórtico inclinada entre os mastros, com espessura embaixo.
      for (let i = 0; i <= 12; i++) {
        const x = 9 + i, y = 2 + Math.round(i * 14 / 12);
        for (let j = 0; j < 6; j++) p(x, y + j, j === 0 ? 'h' : j === 5 ? 'd' : ((x + j) >> 1) % 2 ? 'k' : 'w');
        p(x, y + 6, 'd');
      }
      ret(13, 3, 5, 5, 'r'); letraB(13, 3); // placa do B no topo
      for (let x = 12; x < 19; x++) { p(x, 2, 'K'); p(x, 8, 'K'); }
      for (let y = 2; y < 9; y++) { p(12, y, 'K'); p(18, y, 'K'); }
    } else {
      // Rua vertical: faixa no chão de lado a lado; pórtico de frente.
      ret(0, 22, 32, 4, xadrez);
      mastro(2, 6, 27);
      mastro(28, 6, 27);
      ret(2, 3, 28, 9, 'K');
      ret(3, 4, 26, 7, 'r');
      for (let x = 3; x < 29; x++) p(x, 4, 'h');
      ret(3, 9, 26, 2, xadrez);
      ret(3, 4, 7, 5, (x, y) => xadrez(x, y + 1));
      ret(22, 4, 7, 5, (x, y) => xadrez(x, y + 1));
      letraB(14, 4);
      for (let x = 3; x < 29; x++) p(x, 12, 'z');
    }
    return canvas(chave, paraTexto(g), {
      K: '#433455', k: '#2b2330', w: '#f4f0dc', r: '#c8413b', h: '#ec8f75', d: '#963b3c',
      m: '#9a9a97', s: '#c5ccb8', a: '#f3c65e', z: 'rgba(43, 34, 51, 0.35)',
    });
  }

  /* ---------------- Casa em 3/4 para um quarteirão de 2 x 2 células ---------------- */

  const PAREDES = {
    creme: { p: '#e6dcc0', P: '#c2b69a' },
    tijolo: { p: '#c28d75', P: '#8d6268' },
    pedra: { p: '#c5ccb8', P: '#9a9a97' },
  };

  /**
   * Casa original de 32 x 32 px: telhado com cumeeira, caimento e chaminé;
   * fachada com porta, janelas e alicerce; sombra dura para a direita e para baixo.
   * `variante` muda a posição da porta e das janelas.
   */
  function casa(telhado, parede, variante) {
    const chave = `casa:${telhado}:${parede}:${variante}`;
    if (cache.has(chave)) return cache.get(chave);
    const g = grade(32, 32);
    const p = (x, y, c) => { if (x >= 0 && x < 32 && y >= 0 && y < 32) g[y][x] = c; };
    const ret = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p(x, y, c); };

    // Sombra (luz vindo de cima, à esquerda)
    ret(29, 4, 30, 29, 'z');
    ret(6, 29, 30, 29, 'z');

    // Fachada
    ret(4, 15, 27, 27, 'p');
    ret(4, 15, 27, 15, 'P'); // sombra do beiral
    ret(23, 16, 26, 25, 'P'); // lado direito mais escuro
    ret(4, 26, 27, 27, 's'); // alicerce
    for (let x = 5; x <= 26; x += 4) p(x, 27, 'S');
    ret(4, 28, 27, 28, 'k');
    for (let y = 15; y <= 28; y++) { p(4, y, 'k'); p(27, y, 'k'); }

    // Porta e janelas
    const porta = [13, 6, 20][variante % 3];
    const janelas = [[6, 20], [13, 21], [6, 13]][variante % 3];
    ret(porta - 1, 18, porta + 4, 18, 'k');
    for (let y = 19; y <= 27; y++) { p(porta - 1, y, 'k'); p(porta + 4, y, 'k'); }
    ret(porta, 19, porta + 3, 27, 'd');
    ret(porta, 19, porta, 27, 'D');
    ret(porta + 1, 21, porta + 2, 21, 'D');
    p(porta + 3, 23, 'y');
    ret(porta - 1, 28, porta + 4, 29, 's'); // degrau
    ret(porta - 1, 29, porta + 4, 29, 'S');
    for (const jx of janelas) {
      ret(jx - 1, 18, jx + 5, 23, 'k');
      ret(jx, 19, jx + 4, 22, 'f');
      ret(jx + 1, 20, jx + 3, 21, 'v');
      p(jx + 1, 20, 'V');
      ret(jx - 1, 24, jx + 5, 24, 'f'); // peitoril
    }

    // Telhado: cumeeira, telhas em fileiras desencontradas e beiral
    ret(4, 1, 27, 1, 'k');
    p(3, 2, 'k'); p(28, 2, 'k');
    ret(4, 2, 27, 2, 'h');
    for (let y = 3; y <= 12; y++) {
      p(2, y, 'k'); p(29, y, 'k');
      for (let x = 3; x <= 28; x++) {
        const fileira = Math.floor((y - 3) / 3);
        const linhaDeTelha = (y - 3) % 3 === 2;
        const emenda = (x + (fileira % 2) * 3) % 6 === 0;
        let cor = linhaDeTelha || emenda ? 'U' : 'u';
        if (x >= 24) cor = linhaDeTelha ? 'k' : 'U'; // lado direito na sombra
        if (y === 3 && x < 24) cor = 'h';
        p(x, y, cor);
      }
    }
    ret(3, 13, 28, 13, 'h'); // borda do beiral pegando luz
    ret(24, 13, 28, 13, 'u');
    ret(2, 14, 29, 14, 'k');
    p(2, 13, 'k'); p(29, 13, 'k');

    // Chaminé
    ret(19, 0, 22, 0, 'k');
    for (let y = 0; y <= 4; y++) { p(19, y, 'k'); p(22, y, 'k'); }
    ret(20, 1, 21, 4, 'b');
    ret(21, 1, 21, 4, 'B');
    ret(19, 5, 22, 5, 'k');

    const paleta = {
      k: '#433455', z: SOMBRA,
      ...TELHADOS[telhado],
      ...PAREDES[parede],
      s: '#9a9a97', S: '#6f6776', f: '#f4f0dc', v: '#7ca4c5', V: '#d6e6ee',
      d: '#8d6268', D: '#5e4048', y: '#f3c65e', b: '#9a4f50', B: '#6e3a40',
    };
    return canvas(chave, paraTexto(g), paleta);
  }

  /** Placa verde de saída com a letra A e uma seta. */
  function placaA() {
    if (cache.has('placaA32')) return cache.get('placaA32');
    const g = grade(16, 16);
    const p = (x, y, c) => { g[y][x] = c; };
    for (let y = 0; y <= 8; y++) for (let x = 1; x <= 14; x++) p(x, y, 'P');
    for (let x = 2; x <= 13; x++) p(x, 1, 'h');
    for (let x = 2; x <= 13; x++) p(x, 7, 'Q');
    LETRAS_5x5.A.forEach((linha, y) => [...linha].forEach((c, x) => { if (c === '#') p(3 + x, 2 + y, 'c'); }));
    LETRAS_5x5.seta.forEach((linha, y) => [...linha].forEach((c, x) => { if (c === '#') p(9 + x, 2 + y, 'c'); }));
    for (let x = 1; x <= 14; x++) { p(x, 0, 'k'); p(x, 8, 'k'); }
    for (let y = 0; y <= 8; y++) { p(1, y, 'k'); p(14, y, 'k'); }
    for (let y = 9; y <= 14; y++) { p(2, y, 'x'); p(3, y, 'X'); } // poste
    for (let x = 1; x <= 4; x++) p(x, 15, 'z');
    const detalhe = ampliarGrade(paraTexto(g));
    for (const x of [4, 26]) { detalhe[3][x] = 'c'; detalhe[14][x] = 'Q'; }
    for (let y = 19; y < 29; y += 3) detalhe[y][5] = 'c';
    for (let x = 5; x < 26; x++) detalhe[2][x] = 'h';
    return canvas('placaA32', paraTexto(detalhe), {
      k: '#433455', P: '#387080', h: '#64b1af', Q: '#2c5866', c: '#f4f0dc',
      x: '#be955c', X: '#8d6268', z: SOMBRA,
    });
  }

  /** Bandeira de chegada: faixa quadriculada e a letra B. */
  function bandeiraB() {
    if (cache.has('bandeiraB32')) return cache.get('bandeiraB32');
    const g = grade(16, 16);
    const p = (x, y, c) => { g[y][x] = c; };
    for (let y = 0; y <= 14; y++) { p(1, y, 'm'); p(2, y, 'M'); } // mastro
    p(1, 0, 'y'); p(2, 0, 'y');
    for (let y = 1; y <= 11; y++) for (let x = 3; x <= 15; x++) p(x, y, 'R');
    for (let y = 2; y <= 3; y++) for (let x = 4; x <= 14; x++) p(x, y, (x + y) % 2 ? 'k' : 'c');
    LETRAS_5x5.B.forEach((linha, y) => [...linha].forEach((c, x) => { if (c === '#') p(7 + x, 5 + y, 'c'); }));
    for (let x = 3; x <= 15; x++) { p(x, 1, 'k'); p(x, 11, 'k'); }
    for (let y = 1; y <= 11; y++) { p(3, y, 'k'); p(15, y, 'k'); }
    for (let x = 0; x <= 4; x++) p(x, 15, 'z');
    const detalhe = ampliarGrade(paraTexto(g));
    for (let y = 9; y < 21; y++) {
      for (const x of [8, 28]) if (detalhe[y][x] === 'R') detalhe[y][x] = 'S';
    }
    for (let x = 8; x < 29; x += 3) detalhe[21][x] = 's';
    for (let y = 5; y < 28; y += 5) detalhe[y][3] = 'c';
    return canvas('bandeiraB32', paraTexto(detalhe), {
      k: '#433455', c: '#f4f0dc', R: '#c8413b', m: '#c5ccb8', M: '#9a9a97', y: '#f3c65e', z: SOMBRA,
      S: '#963b3c', s: '#ec8f75',
    });
  }

  /* ---------------- Ícones (32 x 32) ---------------- */

  function icone(nome) {
    switch (nome) {
      case 'bfs': return carro('bfs', 'direita');
      case 'dfs': return carro('dfs', 'direita');
      case 'barreira': return barreira();
      case 'pontoA': return placaA();
      case 'pontoB': return bandeiraB();
      case 'cidade': return arte('dado');
      default: return canvas(`icone32:${nome}`, linhasIcone32(nome), PALETA_ICONES);
    }
  }

  const PALETA_ICONES = {
    k: '#433455', c: '#f4f0dc', y: '#f3c65e', Y: '#c79a3c', x: '#be955c', X: '#8d6268',
    b: '#9a4f50', R: '#d0463f', B: '#3f6fc4', v: '#c5ccb8',
  };

  function linhasIcone32(nome) {
    if (nome === 'play') {
      const g = grade(32, 32);
      for (let y = 4; y < 28; y++) {
        const largura = Math.floor(Math.min(y - 4, 27 - y) * 0.9);
        for (let x = 10; x <= 10 + largura; x++) g[y][x] = 'k';
      }
      return paraTexto(g);
    }
    const g = ampliarGrade(linhasIcone(nome));
    for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
      if (g[y][x] === 'y' && g[y - 1][x] === 'k') g[y][x] = 'c';
      if (g[y][x] === 'x' && (x + y) % 6 === 0) g[y][x] = 'y';
      if (g[y][x] === 'v' && x % 4 === 0) g[y][x] = 'c';
    }
    return paraTexto(g);
  }

  function linhasIcone(nome) {
    const g = grade(16, 16);
    const p = (x, y, c) => { if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y][x] = c; };
    if (nome === 'play') {
      for (let y = 2; y <= 13; y++) {
        const larg = y <= 7 ? y - 1 : 14 - y;
        for (let x = 0; x < larg; x++) p(4 + x, y, 'k');
      }
      return paraTexto(g);
    }
    if (nome === 'reiniciar') {
      for (let y = 2; y <= 13; y++) {
        for (let x = 2; x <= 13; x++) {
          const raio = Math.hypot(x - 7.5, y - 7.5);
          if (raio >= 3.5 && raio <= 5.5 && !(x < 7 && y < 6)) p(x, y, 'y');
        }
      }
      for (let y = 1; y <= 6; y++) for (let x = 2; x <= y + 2; x++) p(x, y, 'y');
    } else if (nome === 'vassoura') {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const ao = x - y; // ao longo do cabo
          const lado = x + y; // perpendicular ao cabo
          if (ao >= 5 && ao <= 12 && (lado === 15 || lado === 16) && y >= 1) p(x, y, lado === 15 ? 'x' : 'X');
          if (ao >= 3 && ao <= 4 && lado >= 13 && lado <= 18) p(x, y, 'b');
          const meia = 2 + (3 - ao) * 0.45;
          if (ao >= -7 && ao <= 2 && Math.abs(lado - 15.5) <= meia) p(x, y, (lado + ao) % 3 === 0 ? 'Y' : 'y');
        }
      }
    } else if (nome === 'grafo') {
      const nos = [[3, 3], [12, 3], [3, 12], [12, 12]];
      const arestas = [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3]];
      for (const [a, b] of arestas) {
        const [x0, y0] = nos[a];
        const [x1, y1] = nos[b];
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) p(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 'c');
      }
      contornar(g);
      for (const [x, y] of nos) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) p(x + dx, y + dy, Math.abs(dx) === 2 || Math.abs(dy) === 2 ? 'k' : 'y');
      }
      return paraTexto(g);
    } else if (nome === 'velocidade') {
      for (const x0 of [2, 8]) {
        for (let y = 3; y <= 12; y++) {
          const d = y <= 7 ? y - 3 : 12 - y;
          p(x0 + d, y, 'y');
          p(x0 + d + 1, y, 'y');
          p(x0 + d + 2, y, 'Y');
        }
      }
    } else if (nome === 'mover') {
      // Cruz com setas nas quatro pontas
      for (let i = 3; i <= 12; i++) { p(7, i, 'y'); p(8, i, 'y'); p(i, 7, 'y'); p(i, 8, 'y'); }
      for (let d = 0; d < 3; d++) {
        for (let k = 7 - d; k <= 8 + d; k++) {
          p(k, d, 'y'); p(k, 15 - d, 'y'); p(d, k, 'y'); p(15 - d, k, 'y');
        }
      }
    } else if (nome === 'corrida') {
      const miniCarro = (x0, y0, cor) => {
        for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) p(x0 + x, y0 + y, cor);
        for (let y = 0; y < 4; y++) { p(x0 + 2, y0 + y, 'v'); p(x0 + 6, y0 + y, 'v'); }
      };
      miniCarro(2, 3, 'R');
      miniCarro(5, 10, 'B');
    }
    contornar(g);
    return paraTexto(g);
  }

  /** Pinta todos os <canvas data-icone="..."> da página. */
  function pintarIcones(raiz = document) {
    raiz.querySelectorAll('canvas[data-icone]').forEach((cv) => {
      const img = icone(cv.dataset.icone);
      cv.width = img.width;
      cv.height = img.height;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0);
    });
  }

  /* ---------------- Desenho ampliado ---------------- */

  /** Desenha `img` (canvas de arte) com o canto em (x, y), ampliado `escala` vezes. */
  function desenhar(ctx, img, x, y, escala) {
    ctx.drawImage(img, Math.round(x), Math.round(y), img.width * escala, img.height * escala);
  }

  /**
   * Escreve um número com algarismos de pixel (3 x 5), centralizado em (cx, cy),
   * com contorno escuro para ficar legível sobre qualquer fundo. Com `pintado`,
   * a sombra fica só embaixo e à direita, como tinta de sinalização no asfalto.
   */
  function numero(ctx, valor, cx, cy, escala, cor, contorno, pintado = false) {
    const texto = String(valor);
    const larg = (texto.length * 4 - 1) * escala;
    const x0 = Math.round(cx - larg / 2);
    const y0 = Math.round(cy - 2.5 * escala);
    const pintar = (dx, dy, fill) => {
      ctx.fillStyle = fill;
      [...texto].forEach((d, i) => DIGITOS_3x5[d].forEach((linha, y) => [...linha].forEach((bit, x) => {
        if (bit === '1') ctx.fillRect(x0 + (i * 4 + x) * escala + dx, y0 + y * escala + dy, escala, escala);
      })));
    };
    const vizinhos = pintado ? [[1, 0], [0, 1], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [dx, dy] of vizinhos) {
      pintar(dx * escala, dy * escala, contorno);
    }
    pintar(0, 0, cor);
  }

  return { tile, arvore, linhaChegada, coresVegetacao, VARIEDADES: Object.keys(VARIEDADES_ARVORE), DE_CALCADA: Object.keys(VARIEDADES_ARVORE).filter((v) => !VARIEDADES_ARVORE[v].palmeira), copa, arte, carro, barreira, casa, placaA, bandeiraB, icone, pintarIcones, desenhar, numero, PAREDES };
})();

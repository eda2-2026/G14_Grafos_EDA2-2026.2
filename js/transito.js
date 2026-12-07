/**
 * transito.js
 *
 * Carros ambiente e semáforos, só de enfeite: não entram no grafo, não mudam
 * o mapa e nunca bloqueiam o jogador (eles ficam por baixo da rota e dos
 * carrinhos). Os carros andam pelas células de RUA, na faixa da direita
 * (mão direita), viram nas esquinas por sorteio, fazem retorno só nos becos
 * sem saída, mantêm distância do carro da frente e param no semáforo.
 *
 * As posições usam 16 unidades lógicas por célula, como cenario.js. O asfalto
 * vai das unidades 4 a 11; as faixas ficam a 2 unidades do centro (6 e 10).
 * Os sprites são pixel art de meia unidade (1 px da arte), em cores apagadas.
 */

const Transito = (() => {
  const U = 16; // unidades por célula
  const FAIXA = 2; // deslocamento da faixa em relação ao centro da rua

  // 0 direita, 1 baixo, 2 esquerda, 3 cima. A mão da direita de quem anda é (-dy, dx).
  const DIRS = [
    { dx: 1, dy: 0, nome: 'direita' },
    { dx: 0, dy: 1, nome: 'baixo' },
    { dx: -1, dy: 0, nome: 'esquerda' },
    { dx: 0, dy: -1, nome: 'cima' },
  ];
  const oposta = (d) => (d + 2) % 4;
  const eixoDe = (d) => (d % 2 === 0 ? 'h' : 'v');

  /* ---------------- Semáforos: ciclo ---------------- */

  const VERDE = 6; // segundos
  const AMARELO = 1.5;
  const TODOS_VERMELHOS = 1;
  const FASE = VERDE + AMARELO + TODOS_VERMELHOS;
  const CICLO = 2 * FASE;
  const CHANCE_SEMAFORO = 0.3; // fração dos cruzamentos que recebem semáforo

  /** Cores dos dois grupos (h: horizontal, v: vertical) no instante t. */
  function fasesDoCiclo(t, deslocamento) {
    const u = (((t + deslocamento) % CICLO) + CICLO) % CICLO;
    const ativo = u < FASE ? 'h' : 'v';
    const w = u % FASE;
    const cor = w < VERDE ? 'verde' : (w < VERDE + AMARELO ? 'amarelo' : 'vermelho');
    return { h: ativo === 'h' ? cor : 'vermelho', v: ativo === 'v' ? cor : 'vermelho' };
  }

  /** Cor ('verde' | 'amarelo' | 'vermelho') do semáforo para o eixo 'h' ou 'v'. */
  function corDoSemaforo(estado, semaforo, eixo) {
    return fasesDoCiclo(estado.t, semaforo.deslocamento)[eixo];
  }

  /* ---------------- Mapa ---------------- */

  const ehRua = (mapa, l, c) => mapa.dentro(l, c) && mapa.tipo(l, c) === RUA;
  // Mesmo critério do cenário: lote (PREDIO) e fora do mapa não são via.
  const ehVia = (mapa, l, c) => mapa.dentro(l, c) && mapa.tipo(l, c) !== PREDIO;

  function grau(mapa, l, c) {
    let n = 0;
    for (const d of DIRS) if (ehRua(mapa, l + d.dy, c + d.dx)) n++;
    return n;
  }

  /** Cruzamento de verdade: RUA com saída para os dois eixos (T ou cruz). */
  function ehCruzamento(mapa, l, c) {
    return ehRua(mapa, l, c) && grau(mapa, l, c) >= 3;
  }

  // Cantos do poste: o do lado direito de quem chega (chegando por 'direita', o canto de baixo
  // à esquerda). Cada canto atende a um eixo; o canto do outro lado da rua é a alternativa.
  const QUINAS = {
    be: { sx: 0, sy: 1, eixo: 'h', par: 'cd' },
    cd: { sx: 1, sy: 0, eixo: 'h', par: 'be' },
    ce: { sx: 0, sy: 0, eixo: 'v', par: 'bd' },
    bd: { sx: 1, sy: 1, eixo: 'v', par: 'ce' },
  };
  const QUINA_DA_CHEGADA = ['be', 'ce', 'cd', 'bd'];
  const BASE_POSTE = 2.5; // distância da base do poste à borda da célula, em unidades

  /** O canto da célula tem calçada? (Igual ao desenho: lote em volta ou chanfro.) */
  function cantoComCalcada(mapa, l, c, q) {
    const { sx, sy } = QUINAS[q];
    const h = ehVia(mapa, l, c + (sx ? 1 : -1));
    const v = ehVia(mapa, l + (sy ? 1 : -1), c);
    const diagonal = ehVia(mapa, l + (sy ? 1 : -1), c + (sx ? 1 : -1));
    return !h || !v || !diagonal;
  }

  /**
   * Postos de um cruzamento: um poste por canto com calçada que atende a cada sentido de chegada.
   * Sem calçada para algum sentido (cruzamento rodeado de ruas) não há semáforo: devolve null.
   */
  function postosDoCruzamento(mapa, l, c) {
    // Sem semáforo nas bordas do mapa (calçada de borda).
    if (l === 0 || c === 0 || l === mapa.linhas - 1 || c === mapa.colunas - 1) return null;
    const postos = new Map();
    for (let d = 0; d < 4; d++) {
      if (!ehRua(mapa, l - DIRS[d].dy, c - DIRS[d].dx)) continue; // ninguém chega por aí
      const perto = QUINA_DA_CHEGADA[d];
      const escolha = cantoComCalcada(mapa, l, c, perto) ? perto
        : (cantoComCalcada(mapa, l, c, QUINAS[perto].par) ? QUINAS[perto].par : null);
      if (!escolha) return null;
      postos.set(escolha, QUINAS[escolha].eixo);
    }
    return [...postos].map(([quina, eixo]) => ({ quina, eixo }));
  }

  /** Posição (em unidades do mapa) da base de cada poste que o trânsito usa: para o mobiliário reservar. */
  function cantosDeSemaforo(mapa) {
    const lista = [];
    if (!mapa) return lista;
    for (let l = 0; l < mapa.linhas; l++) {
      for (let c = 0; c < mapa.colunas; c++) {
        if (!ehCruzamento(mapa, l, c)) continue;
        for (const p of postosDoCruzamento(mapa, l, c) || []) {
          const q = QUINAS[p.quina];
          lista.push({
            l, c, quina: p.quina, eixo: p.eixo,
            x: c * U + (q.sx ? 14.75 : 1.25),
            y: l * U + (q.sy ? U - 0.5 : BASE_POSTE),
          });
        }
      }
    }
    return lista;
  }

  /** Sorteio estável por posição (para deslocar a fase de cada semáforo). */
  function sorteioPosicao(semente, l, c) {
    let h = Math.imul(semente ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(l + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  /** Mantém os semáforos existentes, cria os dos novos cruzamentos e remove os que deixaram de existir. */
  function reconciliarSemaforos(estado, mapa) {
    const antigos = new Map(estado.semaforos.map((s) => [s.id, s]));
    const novos = [];
    for (let l = 0; l < mapa.linhas; l++) {
      for (let c = 0; c < mapa.colunas; c++) {
        if (!ehCruzamento(mapa, l, c)) continue;
        const postos = postosDoCruzamento(mapa, l, c);
        if (!postos || !postos.length) continue;
        // Só alguns cruzamentos têm semáforo: sorteio estável por posição.
        if (sorteioPosicao(estado.semente + 7919, l, c) >= estado.chanceSemaforo) continue;
        const id = mapa.id(l, c);
        const atual = antigos.get(id);
        novos.push({
          id, l, c, postos,
          deslocamento: atual ? atual.deslocamento : sorteioPosicao(estado.semente, l, c) * CICLO,
        });
      }
    }
    estado.semaforos = novos;
    estado.semaforoPorId = new Map(novos.map((s) => [s.id, s]));
  }

  /* ---------------- Trajetos dentro de uma célula ---------------- */

  const trajetos = new Map();

  /**
   * Trajeto de quem entra por `din` e sai por `dout`, em coordenadas locais (0..16): reta,
   * curva suave (bézier) nas esquinas e um laço no retorno. Amostrado com comprimento acumulado.
   */
  function trajeto(din, dout) {
    const chave = din * 4 + dout;
    if (trajetos.has(chave)) return trajetos.get(chave);
    const a = DIRS[din];
    const b = DIRS[dout];
    const ponto = (d, sinal) => ({
      x: 8 + sinal * d.dx * 8 + -d.dy * FAIXA,
      y: 8 + sinal * d.dy * 8 + d.dx * FAIXA,
    });
    const p0 = ponto(a, -1);
    const p3 = ponto(b, 1);
    let pontos;
    if (dout === din) {
      pontos = [p0, p3];
    } else if (dout === oposta(din)) {
      const c1 = { x: p0.x + a.dx * 9, y: p0.y + a.dy * 9 };
      const c2 = { x: p3.x + a.dx * 9, y: p3.y + a.dy * 9 };
      pontos = amostrar(16, (t) => {
        const u = 1 - t;
        return {
          x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x,
          y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y,
        };
      });
    } else {
      // A curva usa a interseção das duas linhas de faixa como ponto de controle.
      const ctrl = a.dx !== 0 ? { x: p3.x, y: p0.y } : { x: p0.x, y: p3.y };
      pontos = amostrar(12, (t) => {
        const u = 1 - t;
        return {
          x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p3.x,
          y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p3.y,
        };
      });
    }
    let s = 0;
    const amostras = pontos.map((p, i) => {
      if (i > 0) s += Math.hypot(p.x - pontos[i - 1].x, p.y - pontos[i - 1].y);
      return { x: p.x, y: p.y, s };
    });
    const t = { comprimento: s, amostras };
    trajetos.set(chave, t);
    return t;
  }

  function amostrar(n, f) {
    const lista = [];
    for (let i = 0; i <= n; i++) lista.push(f(i / n));
    return lista;
  }

  /** Posição e direção (vetor unitário) a `s` unidades do início do trajeto. */
  function pontoNoTrajeto(t, s) {
    const am = t.amostras;
    let i = 1;
    while (i < am.length - 1 && am[i].s < s) i++;
    const a = am[i - 1];
    const b = am[i];
    const trecho = b.s - a.s || 1;
    const f = Math.max(0, Math.min(1, (s - a.s) / trecho));
    const tx = (b.x - a.x) / trecho;
    const ty = (b.y - a.y) / trecho;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty };
  }

  /* ---------------- Veículos ---------------- */

  // Cores apagadas e variadas (nada de vermelho ou azul vivos, para não lembrar a BFS e a DFS).
  const CORES = [
    '#6f7350', // verde-oliva
    '#8a8a86', // cinza
    '#5e6068', // grafite
    '#9c8b66', // bege queimado
    '#cfcabb', // branco sujo
    '#7a5a46', // marrom
    '#6c7782', // azul-acinzentado muito dessaturado
    '#56654f', // verde-musgo
    '#a8a490', // areia
  ];

  // Silhueta lateral (virada para a direita): colunas de porta-malas, cabine e capô, linhas da
  // cabine e da lataria. `comp` é o comprimento no chão, em unidades, usado nas distâncias.
  const TIPOS = {
    sedan: { peso: 0.32, comp: 4.6, lado: { L: 8, tr: 1, cab: 5, cabH: 2, bodyH: 2 }, larg: 4, frente: ['C', 'V', 'T', 'V', 'C', 'F', 'W'], vmax: 1 },
    hatch: { peso: 0.34, comp: 4.1, lado: { L: 7, tr: 0, cab: 5, cabH: 2, bodyH: 2 }, larg: 4, frente: ['V', 'T', 'V', 'C', 'F', 'W'], vmax: 1 },
    perua: { peso: 0.14, comp: 4.8, lado: { L: 8, tr: 0, cab: 6, cabH: 2, bodyH: 2 }, larg: 4, frente: ['V', 'T', 'T', 'V', 'C', 'F', 'W'], vmax: 0.95 },
    van: { peso: 0.14, comp: 5.2, lado: { L: 9, tr: 0, cab: 7, cabH: 3, bodyH: 2, furgao: true }, larg: 5, frente: ['T', 'T', 'T', 'V', 'C', 'F', 'W'], vmax: 0.9 },
    onibus: { peso: 0.06, comp: 7.4, lado: { L: 14, tr: 0, cab: 14, cabH: 3, bodyH: 2, onibus: true }, larg: 6, frente: ['T', 'T', 'T', 'T', 'T', 'V', 'F', 'W'], vmax: 0.78 },
  };
  const MAX_ONIBUS = 2;

  const TINTA = {
    contorno: '#34303c', pneu: '#27262c', roda: '#8a8780', farol: '#e3dcc0', lanterna: '#8c5348',
    vidro: '#4b5d66', vidroLuz: '#8fa2a8',
  };

  function ajustarCor(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const canal = (v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
    const r = canal((n >> 16) & 255);
    const g = canal((n >> 8) & 255);
    const b = canal(n & 255);
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  }

  function paletaDe(cor) {
    return {
      b: cor, B: ajustarCor(cor, 0.2), d: ajustarCor(cor, -0.28), R: ajustarCor(cor, 0.32),
      g: TINTA.vidro, G: TINTA.vidroLuz, w: TINTA.pneu, h: TINTA.roda, l: TINTA.farol, t: TINTA.lanterna,
      K: TINTA.contorno,
    };
  }

  /** Grade de letras (interior) da vista lateral, virada para a direita. */
  function gradeLateral(e) {
    const { L, tr, cab, cabH, bodyH } = e;
    const H = cabH + bodyH + 1;
    const g = Array.from({ length: H }, () => new Array(L).fill('.'));
    for (let x = 0; x < L; x++) {
      const naCabine = x >= tr && x < tr + cab;
      for (let y = 0; y < cabH && naCabine; y++) {
        const ultima = tr + cab - 1;
        if (y === 0) {
          // Teto: mais curto que a cabine, com o para-brisa (e o vidro traseiro, se houver porta-malas) inclinado
          const dentro = x >= (tr > 0 ? tr + 1 : tr) && x <= ultima - 1;
          g[y][x] = e.onibus || e.furgao ? 'R' : (dentro ? 'R' : '.');
        } else if (e.onibus) {
          g[y][x] = y === 1 ? (x % 3 !== 2 ? 'g' : 'b') : (y === 2 ? 'B' : 'b');
        } else if (e.furgao) {
          g[y][x] = y === 1 ? (x >= ultima - 1 ? 'g' : 'B') : 'b';
        } else {
          const coluna = x - tr;
          g[y][x] = x === ultima || (x === tr && tr > 0) || (cab >= 6 && coluna === Math.floor(cab / 2)) ? 'b' : 'g';
        }
      }
      for (let k = 0; k < bodyH; k++) {
        g[cabH + k][x] = k === 0 ? 'B' : (k === bodyH - 1 ? 'd' : 'b');
      }
    }
    // Reflexo no primeiro vidro de cada janela
    for (let x = 0; x < L; x++) if (g[1][x] === 'g' && (x === 0 || g[1][x - 1] !== 'g') && cabH > 1) g[1][x] = 'G';
    g[cabH][L - 1] = 'l';
    g[cabH][0] = 't';
    // Rodas: duas colunas na traseira e duas na frente, saindo uma linha abaixo da lataria
    const rodas = e.onibus ? [2, L - 4] : [1, L - 3];
    for (const x0 of rodas) {
      for (let x = x0; x < x0 + 2; x++) {
        g[H - 1][x] = 'w';
        g[H - 2][x] = 'w';
      }
    }
    return g;
  }

  /** Vista de frente (baixo) ou de trás (cima): tampas, vidros, teto e a face com as luzes. */
  function gradeFrontal(tipo, sentido) {
    const w = tipo.larg;
    const linhas = tipo.frente.map((k) => k); // do fundo para a frente, no sentido 'baixo'
    // Em 'cima' vemos a traseira: a ordem do teto para a face é a mesma, só o tipo de tampa muda.
    const luz = sentido === 'baixo' ? 'l' : 't';
    const g = [];
    linhas.forEach((k) => {
      const l = new Array(w).fill('.');
      for (let x = 0; x < w; x++) {
        if (k === 'C') l[x] = x === 0 || x === w - 1 ? 'b' : 'B';
        else if (k === 'T') l[x] = x === 0 ? 'B' : (x === w - 1 ? 'b' : 'R');
        else if (k === 'V') l[x] = x === 0 || x === w - 1 ? 'b' : (x === 1 ? 'G' : 'g');
        else if (k === 'F') l[x] = x === 0 || x === w - 1 ? luz : (x === 1 && w > 4 ? 'h' : 'b');
        else if (k === 'W') l[x] = x === 0 || x === w - 1 ? 'w' : 'd';
      }
      g.push(l);
    });
    return g;
  }

  /** Contorno escuro de 1 px em volta da silhueta (4 vizinhos; com `cantos`, os cantos também ficam retos). */
  function comContorno(g, cantos = false) {
    const h = g.length;
    const w = g[0].length;
    const saida = Array.from({ length: h + 2 }, () => new Array(w + 2).fill('.'));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) saida[y + 1][x + 1] = g[y][x];
    const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h && g[y][x] !== '.';
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        if (cheio(x, y)) continue;
        const vizinho = cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)
          || (cantos && (cheio(x - 1, y - 1) || cheio(x + 1, y - 1) || cheio(x - 1, y + 1) || cheio(x + 1, y + 1)));
        if (vizinho) saida[y + 1][x + 1] = 'K';
      }
    }
    return saida;
  }

  function pintar(grade, paleta) {
    const cv = document.createElement('canvas');
    cv.width = grade[0].length;
    cv.height = grade.length;
    const g = cv.getContext('2d');
    grade.forEach((linha, y) => {
      for (let x = 0; x < linha.length; x++) {
        const cor = paleta[linha[x]];
        if (!cor) continue;
        g.fillStyle = cor;
        g.fillRect(x, y, 1, 1);
      }
    });
    return cv;
  }

  const cacheSprites = new Map();

  /** Sprite (canvas offscreen em px da arte) do tipo/cor/direção; a esquerda espelha a direita. */
  function sprite(tipo, cor, dir) {
    const chave = `${tipo}:${cor}:${dir}`;
    if (cacheSprites.has(chave)) return cacheSprites.get(chave);
    const t = TIPOS[tipo];
    const paleta = paletaDe(cor);
    let grade;
    if (dir === 0 || dir === 2) {
      grade = gradeLateral(t.lado);
      if (dir === 2) grade = grade.map((l) => [...l].reverse());
    } else {
      grade = gradeFrontal(t, dir === 1 ? 'baixo' : 'cima');
    }
    const cv = pintar(comContorno(grade, (dir === 1 || dir === 3) && t.larg > 4), paleta); // van e ônibus: cantos retos
    cacheSprites.set(chave, cv);
    return cv;
  }

  function direcaoDoVetor(tx, ty) {
    if (Math.abs(tx) >= Math.abs(ty)) return tx >= 0 ? 0 : 2;
    return ty >= 0 ? 1 : 3;
  }

  /* ---------------- Carros ---------------- */

  const ACELERACAO = 22; // unidades por segundo ao quadrado
  const FREIO_MAX = 60;
  const FREIO_CONFORTO = 32;
  const FOLGA = 1.4; // distância mínima entre para-choques
  const RECUO_SEMAFORO = 5.5; // a frente do carro para antes da linha de retenção (5,5 u antes da célula)
  const MAX_CARROS = 30;

  function escolherTipo(rnd, onibus) {
    let r = rnd();
    for (const [nome, t] of Object.entries(TIPOS)) {
      if (nome === 'onibus' && onibus >= MAX_ONIBUS) continue;
      if ((r -= t.peso) < 0) return nome;
    }
    return 'sedan';
  }

  /** Saída da célula: segue reto ou vira (reto pesa mais); retorno só sem outra opção. */
  function escolherSaida(mapa, l, c, din, rnd = Math.random) {
    const opcoes = [];
    for (const d of [din, (din + 1) % 4, (din + 3) % 4]) {
      if (ehRua(mapa, l + DIRS[d].dy, c + DIRS[d].dx)) opcoes.push({ d, peso: d === din ? 2.2 : 1 });
    }
    if (!opcoes.length) return oposta(din);
    let r = rnd() * opcoes.reduce((s, o) => s + o.peso, 0);
    for (const o of opcoes) if ((r -= o.peso) < 0) return o.d;
    return opcoes[opcoes.length - 1].d;
  }

  function posicionar(carro) {
    const t = trajeto(carro.din, carro.dout);
    const p = pontoNoTrajeto(t, Math.max(0, Math.min(t.comprimento, carro.p)));
    carro.x = carro.c * U + p.x;
    carro.y = carro.l * U + p.y;
    carro.tx = p.tx;
    carro.ty = p.ty;
    carro.dir = direcaoDoVetor(p.tx, p.ty);
  }

  /** Cria um carro numa célula de rua, entrando por `din`; `p` é a distância já andada na célula. */
  function criarCarro(mapa, estado, l, c, din, p, rnd = Math.random, opcoes = {}) {
    const onibus = estado.carros.filter((k) => k.tipo === 'onibus').length;
    const tipo = opcoes.tipo || escolherTipo(rnd, onibus);
    const cor = opcoes.cor || CORES[Math.floor(rnd() * CORES.length)];
    const dout = opcoes.dout !== undefined ? opcoes.dout : escolherSaida(mapa, l, c, din, rnd);
    const vmax = opcoes.vmax || (15 + rnd() * 6) * TIPOS[tipo].vmax;
    const carro = {
      id: estado.proximoId++, tipo, cor, comp: TIPOS[tipo].comp, l, c, din, dout, p, vmax,
      v: opcoes.v !== undefined ? opcoes.v : vmax * 0.6, passou: false, alfa: opcoes.alfa === undefined ? 0 : opcoes.alfa,
      x: 0, y: 0, tx: 1, ty: 0, dir: 0,
    };
    posicionar(carro);
    return carro;
  }

  /** O ponto do novo carro livra os outros? (distância mínima entre centros, com folga) */
  function lugarLivre(estado, carro) {
    return !estado.carros.some((o) => Math.hypot(o.x - carro.x, o.y - carro.y) < (o.comp + carro.comp) / 2 + FOLGA + 1);
  }

  function celulasDeRua(mapa) {
    const lista = [];
    for (let l = 0; l < mapa.linhas; l++) for (let c = 0; c < mapa.colunas; c++) if (ehRua(mapa, l, c)) lista.push({ l, c });
    return lista;
  }

  /** Um carro a cada ~12 células de rua, no máximo MAX_CARROS. */
  function quantidadeAlvo(nRuas) {
    return Math.min(MAX_CARROS, Math.floor(nRuas / 12));
  }

  /** Coloca carros (com aparecimento gradual) até chegar a `alvo`; cantos sem lugar livre são pulados. */
  function povoar(estado, mapa, alvo, aparecer) {
    const ruas = celulasDeRua(mapa);
    if (!ruas.length) return;
    for (let tentativa = 0; tentativa < alvo * 12 && estado.carros.length < alvo; tentativa++) {
      const { l, c } = ruas[Math.floor(Math.random() * ruas.length)];
      // Chega por uma das direções cujo trecho de trás é rua (ou qualquer uma, em beco).
      const dins = [0, 1, 2, 3].filter((d) => ehRua(mapa, l - DIRS[d].dy, c - DIRS[d].dx));
      const din = dins.length ? dins[Math.floor(Math.random() * dins.length)] : Math.floor(Math.random() * 4);
      const p = Math.random() * U;
      const carro = criarCarro(mapa, estado, l, c, din, p, Math.random, { alfa: aparecer ? 0 : 1 });
      if (lugarLivre(estado, carro)) estado.carros.push(carro);
    }
  }

  function criar(mapa, opcoes = {}) {
    const estado = {
      carros: [], semaforos: [], semaforoPorId: new Map(), t: 0, proximoId: 1, chanceSemaforo: opcoes.chanceSemaforo ?? CHANCE_SEMAFORO,
      semente: Math.floor(Math.random() * 1e9), linhas: 0, colunas: 0,
    };
    if (!mapa || !(mapa.linhas > 0 && mapa.colunas > 0)) return estado;
    estado.linhas = mapa.linhas;
    estado.colunas = mapa.colunas;
    reconciliarSemaforos(estado, mapa);
    povoar(estado, mapa, quantidadeAlvo(celulasDeRua(mapa).length), false);
    return estado;
  }

  /** Depois de uma edição do mapa: semáforos novos, carros em células inválidas saem e outros entram. */
  function ajustar(estado, mapa) {
    if (!estado || !mapa || !(mapa.linhas > 0 && mapa.colunas > 0)) return;
    if (estado.linhas !== mapa.linhas || estado.colunas !== mapa.colunas) {
      Object.assign(estado, criar(mapa)); // outro tamanho de mapa: recomeça
      return;
    }
    reconciliarSemaforos(estado, mapa);
    estado.carros = estado.carros.filter((k) => ehRua(mapa, k.l, k.c));
    for (const k of estado.carros) corrigirSaida(mapa, k);
    povoar(estado, mapa, quantidadeAlvo(celulasDeRua(mapa).length), true);
  }

  /** Se a saída escolhida deixou de ser rua, escolhe outra mantendo o mesmo ponto relativo no trajeto. */
  function corrigirSaida(mapa, k) {
    const d = DIRS[k.dout];
    if (ehRua(mapa, k.l + d.dy, k.c + d.dx)) return;
    const antes = trajeto(k.din, k.dout).comprimento;
    k.dout = escolherSaida(mapa, k.l, k.c, k.din);
    const depois = trajeto(k.din, k.dout).comprimento;
    k.p = Math.min(depois, k.p * depois / antes);
    k.passou = false;
    posicionar(k);
  }

  /** Quanto o carro ainda pode andar (do centro) por causa do carro da frente. */
  function folgaDoLider(estado, carro) {
    let livre = Infinity;
    for (const o of estado.carros) {
      if (o === carro) continue;
      const dx = o.x - carro.x;
      const dy = o.y - carro.y;
      const frente = dx * carro.tx + dy * carro.ty;
      if (frente <= 0 || frente > 40) continue;
      const lado = Math.abs(dx * carro.ty - dy * carro.tx);
      if (lado > 2.6) continue;
      // Mesma direção: vira líder. Carros parados que atravessam: só cedem os de id menor (evita impasse).
      const alinhado = o.tx * carro.tx + o.ty * carro.ty > 0.2;
      if (!alinhado && !(o.v < 1.5 && o.id < carro.id)) continue;
      livre = Math.min(livre, frente - (carro.comp + o.comp) / 2 - FOLGA);
    }
    return livre;
  }

  /** Quanto o carro ainda pode andar até a linha de retenção do próximo semáforo (Infinity se livre). */
  function folgaDoSemaforo(estado, mapa, carro, trecho) {
    const d = DIRS[carro.dout];
    const proximo = estado.semaforoPorId.get(mapa.id(carro.l + d.dy, carro.c + d.dx));
    if (!proximo || carro.passou) return Infinity;
    const cor = corDoSemaforo(estado, proximo, eixoDe(carro.dout));
    if (cor === 'verde') return Infinity;
    // Dentro de outro cruzamento, a linha fica na saída da célula; fora, antes da faixa de pedestres.
    const recuo = estado.semaforoPorId.has(mapa.id(carro.l, carro.c)) ? 1 : RECUO_SEMAFORO;
    const permitido = trecho.comprimento - carro.p - carro.comp / 2 - recuo;
    const paraFrear = (carro.v * carro.v) / (2 * FREIO_MAX);
    if (permitido < -0.5 || (carro.v > 0.5 && permitido < paraFrear - 0.3)) { // já passou da linha ou não dá mais para parar
      carro.passou = true;
      return Infinity;
    }
    return permitido;
  }

  function atualizarCarro(estado, mapa, carro, dt) {
    if (!ehRua(mapa, carro.l, carro.c)) return false;
    corrigirSaida(mapa, carro);
    let trecho = trajeto(carro.din, carro.dout);
    const fator = carro.dout === carro.din ? 1 : (carro.dout === oposta(carro.din) ? 0.4 : 0.6);
    const limite = carro.vmax * fator;
    const livre = Math.min(folgaDoLider(estado, carro), folgaDoSemaforo(estado, mapa, carro, trecho));
    const seguro = Math.sqrt(2 * FREIO_CONFORTO * Math.max(0, livre));
    const alvo = Math.min(limite, seguro);
    carro.v = carro.v < alvo ? Math.min(alvo, carro.v + ACELERACAO * dt) : Math.max(alvo, carro.v - FREIO_MAX * dt);
    let mover = Math.min(carro.v * dt, Math.max(0, livre));
    if (livre <= 0) carro.v = 0;
    carro.p += mover;
    while (carro.p >= trecho.comprimento) {
      // Passa para a próxima célula, entrando pela direção de saída
      const d = DIRS[carro.dout];
      const l = carro.l + d.dy;
      const c = carro.c + d.dx;
      if (!ehRua(mapa, l, c)) { carro.p = trecho.comprimento; break; }
      carro.p -= trecho.comprimento;
      carro.l = l;
      carro.c = c;
      carro.din = carro.dout;
      carro.dout = escolherSaida(mapa, l, c, carro.din);
      carro.passou = false;
      trecho = trajeto(carro.din, carro.dout);
    }
    if (carro.alfa < 1) carro.alfa = Math.min(1, carro.alfa + dt / 0.8);
    posicionar(carro);
    return true;
  }

  function atualizar(estado, mapa, dt) {
    if (!estado || !mapa || !(dt > 0)) return;
    if (estado.linhas !== mapa.linhas || estado.colunas !== mapa.colunas) ajustar(estado, mapa);
    dt = Math.min(dt, 0.1);
    estado.t += dt;
    const validos = [];
    for (const carro of estado.carros) if (atualizarCarro(estado, mapa, carro, dt)) validos.push(carro);
    if (validos.length !== estado.carros.length) estado.carros = validos;
  }

  /* ---------------- Desenho ---------------- */

  // Cabeçote 4 x 8 px da arte (lâmpadas 2 x 2) e poste de 1 px; desenhado a cada quadro porque a cor muda.
  const LAMPADAS = {
    vermelho: { y: 1, apagada: '#4a3430', acesa: '#d35c4e', brilho: '#ffb4a0', halo: '#7a3a32' },
    amarelo: { y: 3, apagada: '#4a4330', acesa: '#e3b43e', brilho: '#fff0a8', halo: '#7a6422' },
    verde: { y: 5, apagada: '#2f4437', acesa: '#5fc47a', brilho: '#c8ffd4', halo: '#2f7344' },
  };
  const cacheSemaforos = new Map();

  /** Sprite do cabeçote para a cor acesa (com o poste na coluna `poste`). */
  function spriteSemaforo(cor, poste) {
    const chave = `${cor}:${poste}`;
    if (cacheSemaforos.has(chave)) return cacheSemaforos.get(chave);
    const cv = document.createElement('canvas');
    cv.width = 4;
    cv.height = 9;
    const g = cv.getContext('2d');
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) px(x, y, '#2e2c34');
    px(0, 0, '#46434d');
    px(1, 0, '#46434d');
    for (const [nome, l] of Object.entries(LAMPADAS)) {
      const acesa = nome === cor;
      for (let y = l.y; y < l.y + 2; y++) for (let x = 1; x < 3; x++) px(x, y, acesa ? l.acesa : l.apagada);
      if (acesa) {
        px(1, l.y, l.brilho); // brilho de 1 px
        px(0, l.y, l.halo);
        px(3, l.y, l.halo);
        px(0, l.y + 1, l.halo);
        px(3, l.y + 1, l.halo);
      }
    }
    px(poste, 8, '#5b5963');
    cacheSemaforos.set(chave, cv);
    return cv;
  }

  /** Desenha os carros (por profundidade) e depois os semáforos, ampliados `escala` px por unidade. */
  function desenhar(ctx, estado, escala) {
    if (!estado || !ctx) return;
    const arte = escala / 2; // 1 px da arte
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const ordem = estado.carros.filter((k) => k.alfa > 0).sort((a, b) => a.y - b.y);
    for (const k of ordem) {
      const s = sprite(k.tipo, k.cor, k.dir);
      const horizontal = k.dir === 0 || k.dir === 2;
      // O centro do carro (no chão) fica no meio do sprite, um pouco abaixo na vista lateral.
      const x0 = Math.round((k.x * escala - s.width * arte / 2) / arte) * arte;
      const y0 = Math.round((k.y * escala - s.height * arte * (horizontal ? 0.62 : 0.6)) / arte) * arte;
      ctx.globalAlpha = k.alfa;
      ctx.fillStyle = 'rgba(37, 32, 45, 0.24)';
      ctx.beginPath();
      const rx = (horizontal ? k.comp * 0.52 : TIPOS[k.tipo].larg * 0.34) * escala;
      const ry = (horizontal ? 0.95 : k.comp * 0.4) * escala;
      ctx.ellipse(k.x * escala, k.y * escala + (horizontal ? 1.3 : 0.9) * escala, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(s, x0, y0, s.width * arte, s.height * arte);
    }
    ctx.globalAlpha = 1;
    const semaforos = [];
    for (const sem of estado.semaforos) {
      const cores = fasesDoCiclo(estado.t, sem.deslocamento);
      for (const p of sem.postos) {
        const q = QUINAS[p.quina];
        const x = sem.c * U + (q.sx ? U - 2.5 : 0.5);
        // A base do poste fica a 2,5 u da borda de cima ou a 0,5 u da de baixo; o cabeçote sobe 4,5 u.
        const y = sem.l * U + (q.sy ? U - 0.5 : BASE_POSTE) - 4.5;
        semaforos.push({ x, y, cor: cores[p.eixo], poste: q.sx ? 2 : 1 });
      }
    }
    semaforos.sort((a, b) => a.y - b.y);
    for (const s of semaforos) {
      const cv = spriteSemaforo(s.cor, s.poste);
      ctx.drawImage(cv, Math.round(s.x * escala / arte) * arte, Math.round(s.y * escala / arte) * arte, cv.width * arte, cv.height * arte);
    }
    ctx.restore();
  }

  /** Só para testes e depuração: coloca um carro na célula (l, c), entrando por `din` com `p` já andado. */
  function adicionarCarro(estado, mapa, l, c, din, p = 0, opcoes = {}) {
    if (!estado || !ehRua(mapa, l, c)) return null;
    const carro = criarCarro(mapa, estado, l, c, din, p, Math.random, { alfa: 1, ...opcoes });
    estado.carros.push(carro);
    return carro;
  }

  return Object.freeze({
    criar, ajustar, atualizar, desenhar,
    cantosDeSemaforo, corDoSemaforo, fasesDoCiclo, adicionarCarro, spriteDoCarro: sprite, spriteDoSemaforo: spriteSemaforo,
    CICLO, VERDE, AMARELO, TODOS_VERMELHOS, TIPOS, CORES,
  });
})();

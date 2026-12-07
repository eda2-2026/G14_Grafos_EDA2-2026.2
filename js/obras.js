/**
 * obras.js
 *
 * Máquinas e operários nas ruas interditadas, só de enfeite (não entram no
 * grafo). O chão de cada obra é desenhado em js/cenario.js; aqui ficam as
 * partes que se mexem: escavadeira cavando, rolo compressor indo e vindo,
 * caminhão de terra, operário de pá, de martelete e de bandeira.
 *
 * A variação (buraco, trincheira, asfalto, remendo) vem de variacaoObra() para
 * o chão e o equipamento combinarem. As posições usam 16 unidades por célula;
 * os desenhos têm resolução dobrada, como em js/personagens.js.
 */

const Obras = (() => {
  const CORES = {
    Y: '#f3c65e', y: '#c99a3a', O: '#e07b39', o: '#e8651f', K: '#2b2330', S: '#6f6776',
    s: '#9a9a97', g: '#9fd4e6', d: '#8d6268', D: '#be955c', w: '#fff6e0', h: '#f2c230', t: '#c5ccb8',
  };
  const PELES = ['#f1c9a5', '#d9a47c', '#a86f4c', '#6e4630'];

  const CONE = ['.o.', 'owo', 'ooo', 'KKK'];

  // Escavadeira de lado, virada para a direita; o braço é desenhado por cima.
  const ESCAVADEIRA = [
    '.yyyyy.....',
    '.ygggY.....',
    '.ygggYYYYY.',
    '.YYYYYYYYY.',
    '.YYYYYYYYy.',
    'KKKKKKKKKKK',
    'KsKsKsKsKsK',
    '.KKKKKKKKK.',
  ];
  const PIVO_ESCAVADEIRA = [9, 3];

  // Rolo compressor de lado: rolo de aço à esquerda, roda traseira à direita.
  const ROLO = [
    '.....SSSSS',
    '.....ShhhS',
    '..sssYYYYYYYY',
    '.ssssYYYYYYYYKK',
    'sssSsYYYYYYYKKKK',
    'sssSsKYYYYYYKKKK',
    '.sssS.KKKKKK.KKK',
  ];

  // Caminhão basculante carregado de terra.
  const CAMINHAO = [
    '..dddddd........',
    '.OOOOOOOOO......',
    '.OOOOOOOOO.OOO..',
    '.OOOOOOOOO.OggO.',
    '.OOOOOOOOOOOOOO.',
    'KKKKKKKKKKKKKKK.',
    '..KKK....KKK.KKK',
    '..KsK....KsK.KsK',
  ];

  const COR_OPERARIO = { r: '#f08a2e', R: '#f7a850', c: '#3b3a46', s: '#292731', h: '#f2c230' };

  // Pixels da pá, relativos ao canto do desenho do operário (virado para a direita):
  // [coluna, linha, letra da cor]. d = cabo, s = lâmina, D = terra jogada.
  const PA = [
    [[6, 4, 'd'], [6, 5, 'd'], [6, 6, 'd'], [6, 7, 'd'], [6, 8, 'd'], [6, 9, 's'], [7, 9, 's']], // enterrada
    [[6, 1, 'd'], [6, 2, 'd'], [6, 3, 'd'], [6, 4, 'd'], [6, 5, 'd'], [7, 0, 's'], [8, 0, 's'], [8, -1, 'D']], // levantada
  ];

  function criar(mapa, semente) {
    const via = (l, c) => mapa.dentro(l, c) && mapa.tipo(l, c) !== PREDIO;
    const elementos = [];
    for (let l = 0; l < mapa.linhas; l++) {
      for (let c = 0; c < mapa.colunas; c++) {
        if (mapa.tipo(l, c) !== BARREIRA) continue;
        const ruaH = (via(l, c - 1) || via(l, c + 1)) && !(via(l - 1, c) || via(l + 1, c));
        const sorte = (k) => sorteio(semente, l * 977 + c, 70 + k);
        const espelho = sorte(0) < 0.5;
        const pele = () => PELES[Math.floor(sorte(1) * PELES.length)];
        // Posições pensadas para a rua horizontal; na vertical os eixos trocam.
        const pos = (x, y) => (ruaH ? { x: c * 16 + x, y: l * 16 + y } : { x: c * 16 + y, y: l * 16 + x });
        const add = (tipo, x, y, extra = {}) => elementos.push({ tipo, ...pos(x, y), espelho, fase: sorte(2) * 10, ...extra });

        switch (variacaoObra(l, c, semente)) {
          case 'buraco':
            add('escavadeira', espelho ? 11.5 : 4.5, 12.5);
            add('operario', espelho ? 3 : 13.5, 5.5, { ferramenta: 'pa', pele: pele() });
            add('cone', espelho ? 14 : 2, 14.5);
            break;
          case 'trincheira':
            add('caminhao', espelho ? 10.5 : 5.5, 4.2);
            add('operario', espelho ? 3.5 : 12.5, 13, { ferramenta: 'pa', pele: pele() });
            add('cone', espelho ? 1.5 : 14.5, 14.5);
            break;
          case 'asfalto':
            add('rolo', 8, 12, { fase: sorte(2) * 6 });
            add('operario', espelho ? 2.5 : 13.5, 5.5, { ferramenta: 'bandeira', pele: pele() });
            add('cone', espelho ? 14 : 2, 14.5);
            break;
          default: // remendo aberto
            add('operario', espelho ? 10 : 6, 12, { ferramenta: 'martelete', pele: pele() });
            add('operario', espelho ? 4 : 12.5, 6, { ferramenta: 'pa', pele: pele() });
            add('cone', 2, 14.5);
            add('cone', 14, 14.5);
        }
      }
    }
    return { elementos, tempo: 0 };
  }

  function atualizar(obras, dt, animar = true) {
    if (animar) obras.tempo += dt;
  }

  /** Pinta uma grade de letras com o canto superior esquerdo em (x0, y0), pixels de meia unidade. */
  function grade(ctx, linhas, x0, y0, pixel, espelho, cores = CORES) {
    const largura = Math.max(...linhas.map((l) => l.length));
    linhas.forEach((linha, j) => {
      for (let i = 0; i < linha.length; i++) {
        const cor = cores[linha[i]];
        if (!cor) continue;
        ctx.fillStyle = cor;
        ctx.fillRect(x0 + (espelho ? largura - 1 - i : i) * pixel, y0 + j * pixel, pixel, pixel);
      }
    });
    return largura;
  }

  function sombra(ctx, x, y, largura, escala) {
    ctx.fillStyle = 'rgba(36, 34, 50, 0.3)';
    ctx.fillRect(Math.round((x - largura / 4) * escala), Math.round(y * escala) - escala / 4, Math.round(largura * escala / 2), escala / 2);
  }

  /** Origem do desenho: x centraliza a grade; y é o chão (a grade termina nele). */
  function origem(x, y, largura, altura, escala, subir = 0) {
    return [Math.round((x - largura / 4) * escala), Math.round(y * escala) - Math.round((altura / 2 + subir) * escala)];
  }

  function escavadeira(ctx, e, t, escala) {
    const pixel = escala / 2;
    const largura = ESCAVADEIRA[0].length;
    const [x0, y0] = origem(e.x, e.y, largura, ESCAVADEIRA.length, escala);
    sombra(ctx, e.x, e.y, largura, escala);
    grade(ctx, ESCAVADEIRA, x0, y0, pixel, e.espelho);
    const sentido = e.espelho ? -1 : 1;
    const pivoX = e.espelho ? largura - 1 - PIVO_ESCAVADEIRA[0] : PIVO_ESCAVADEIRA[0];
    // Dois segmentos (lança e braço) e a caçamba; o ângulo oscila como quem cava.
    const w = t * 1.6 + e.fase;
    const a1 = -0.6 + 0.3 * Math.sin(w);
    const a2 = 1.0 + 0.7 * Math.sin(w + 1.2);
    let px = pivoX;
    let py = PIVO_ESCAVADEIRA[1];
    const segmento = (angulo, comprimento, cor) => {
      for (let k = 0; k <= comprimento; k++) {
        const i = Math.round(px + sentido * Math.cos(angulo) * k);
        const j = Math.round(py + Math.sin(angulo) * k);
        ctx.fillStyle = cor;
        ctx.fillRect(x0 + i * pixel, y0 + j * pixel, pixel, pixel);
        ctx.fillRect(x0 + i * pixel, y0 + (j + 1) * pixel, pixel, pixel);
      }
      px += sentido * Math.cos(angulo) * comprimento;
      py += Math.sin(angulo) * comprimento;
    };
    segmento(a1, 6, CORES.Y);
    segmento(a1 + a2, 5, CORES.y);
    // Caçamba de aço na ponta.
    const bi = Math.round(px);
    const bj = Math.round(py);
    ctx.fillStyle = CORES.s;
    ctx.fillRect(x0 + bi * pixel, y0 + bj * pixel, pixel * 2, pixel * 2);
    ctx.fillStyle = CORES.d;
    ctx.fillRect(x0 + (bi + (e.espelho ? -1 : 0)) * pixel, y0 + (bj - 1) * pixel, pixel, pixel);
  }

  function rolo(ctx, e, t, escala) {
    const pixel = escala / 2;
    const largura = ROLO[3].length;
    // Anda para um lado e para o outro sobre o remendo; vira de frente para onde vai.
    const w = t * 0.9 + e.fase;
    const x = e.x + Math.sin(w) * 1.2;
    const espelho = Math.cos(w) < 0;
    const [x0, y0] = origem(x, e.y, largura, ROLO.length, escala, Math.abs(Math.sin(t * 25)) * 0.12);
    sombra(ctx, x, e.y, largura, escala);
    grade(ctx, ROLO, x0, y0, pixel, espelho);
    // Faixa clara que gira no rolo de aço.
    const giro = Math.floor(t * 8) % 4;
    ctx.fillStyle = CORES.t;
    ctx.fillRect(x0 + (espelho ? largura - 1 - giro : giro) * pixel, y0 + 4 * pixel, pixel, pixel);
  }

  function caminhao(ctx, e, t, escala) {
    const pixel = escala / 2;
    const largura = CAMINHAO[0].length;
    const [x0, y0] = origem(e.x, e.y, largura, CAMINHAO.length, escala, Math.max(0, Math.sin(t * 5 + e.fase)) * 0.08);
    sombra(ctx, e.x, e.y, largura, escala);
    grade(ctx, CAMINHAO, x0, y0, pixel, e.espelho);
  }

  function cone(ctx, e, escala) {
    const pixel = escala / 2;
    const [x0, y0] = origem(e.x, e.y, CONE[0].length, CONE.length, escala);
    grade(ctx, CONE, x0, y0, pixel, false);
  }

  function operario(ctx, e, t, escala) {
    const pixel = escala / 2;
    const vira = e.ferramenta === 'pa' ? (e.espelho ? 'esquerda' : 'direita') : 'baixo';
    const quadro = Personagens.quadro('pessoa', vira, 'parado');
    const ciclo = Math.floor(t * 2.2 + e.fase) % 2;
    const subir = e.ferramenta === 'martelete' ? ciclo * 0.15 : 0;
    const [x0, y0] = origem(e.x, e.y, quadro[0].length, quadro.length, escala, subir);
    sombra(ctx, e.x, e.y, quadro[0].length, escala);
    grade(ctx, quadro, x0, y0, pixel, false, { ...COR_OPERARIO, p: e.pele });
    const largura = quadro[0].length;
    const ponto = (i, j, cor) => {
      ctx.fillStyle = cor;
      ctx.fillRect(x0 + (vira === 'esquerda' ? largura - 1 - i : i) * pixel, y0 + j * pixel, pixel, pixel);
    };
    if (e.ferramenta === 'pa') {
      for (const [i, j, cor] of PA[ciclo]) ponto(i, j, CORES[cor]);
    } else if (e.ferramenta === 'martelete') {
      // Martelete: cabo na altura das mãos, haste que vibra e poeira no chão.
      for (const i of [2, 3, 4]) ponto(i, 6, CORES.S);
      ponto(3, 7, CORES.s);
      ponto(3, 8 + ciclo, CORES.s);
      ponto(3, 9 + ciclo, CORES.K);
      if (ciclo) { ponto(1, 9, CORES.t); ponto(5, 9, CORES.t); } else { ponto(0, 8, CORES.t); ponto(6, 8, CORES.t); }
    } else {
      // Bandeirinha: placa de PARE (vermelha) que alterna com SIGA (verde).
      const parar = Math.floor(t / 1.6 + e.fase) % 2 === 0;
      const placa = parar ? '#c0504d' : '#4f9d5a';
      for (const i of [6, 7, 8]) { ponto(i, -1, placa); ponto(i, 0, placa); }
      ponto(7, -2, placa);
      ponto(7, 0, CORES.w);
      for (const j of [1, 2, 3, 4, 5]) ponto(7, j, CORES.d);
    }
  }

  /** Desenha as obras ampliadas `escala` vezes; tudo ordenado pela profundidade (y dos pés). */
  function desenhar(ctx, obras, escala) {
    const t = obras.tempo;
    for (const e of [...obras.elementos].sort((a, b) => a.y - b.y)) {
      if (e.tipo === 'escavadeira') escavadeira(ctx, e, t, escala);
      else if (e.tipo === 'rolo') rolo(ctx, e, t, escala);
      else if (e.tipo === 'caminhao') caminhao(ctx, e, t, escala);
      else if (e.tipo === 'cone') cone(ctx, e, escala);
      else operario(ctx, e, t, escala);
    }
  }

  return Object.freeze({ criar, atualizar, desenhar });
})();

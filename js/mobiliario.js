/**
 * mobiliario.js
 *
 * Mobiliário urbano estático desenhado no fundo da cidade, só de enfeite: não
 * entra no grafo, não altera o mapa e nunca bloqueia o jogador. Postes de luz,
 * hidrantes, lixeiras, caixas de correio e elétrica, bicicletários e pontos de
 * ônibus ficam nas calçadas, encostados no meio-fio.
 *
 * Posicionamento: só em calçada (célula de rua com lote ou borda do mapa ao lado),
 * nunca em cruzamentos nem nas células vizinhas a um (faixa de pedestres, linha de
 * retenção e semáforos), nunca em frente a portas de prédios, sob troncos de
 * árvores da calçada ou em ruas interditadas. Os sorteios usam sorteio(semente, ...)
 * com chaves absolutas, então editar o mapa longe de um trecho não muda o trecho.
 *
 * As posições usam 16 unidades por célula (1 pixel de arte = 0,5 unidade). Cada
 * objeto é um sprite de pixels desenhado com a luz no alto à esquerda e a sombra
 * para a direita e para baixo, no acabamento dos prédios.
 */

const Mobiliario = (() => {
  const T = 16;
  const SOMBRA = 'rgba(46, 55, 35, 0.32)';

  // Cores próprias: nenhuma coincide com os materiais que detalharMateriais32 texturiza.
  const PALETA = {
    k: '#303a2e', // contorno
    a: '#7d8678', b: '#464e43', // poste: luz e sombra
    y: '#f6ecb8', Y: '#d2c27c', // lâmpada
    h: '#d2a845', H: '#9c7428', j: '#ecd27e', // ocre: hidrante e placas
    g: '#7b8076', G: '#545a50', M: '#a3aa9a', // lixeira cinza e metal claro
    r: '#5e8f78', R: '#40695a', q: '#8cbba2', // lixeira de reciclagem
    t: '#587d84', T: '#3d5c63', v: '#82a6a9', // caixa de correio
    e: '#8c9684', E: '#667060', f: '#b6bfac', // caixa elétrica
    w: '#9a7650', W: '#6e5139', x: '#c8a06e', // banco de madeira
    c: '#bcd3cf', C: '#8bacaa', // vidro do abrigo
    o: '#7c8478', O: '#565e52', // telhado do abrigo
    p: '#dccb92', P: '#a4905a', u: '#68726a', U: '#4c564d', // painel e cartaz
    s: '#4f7d62', S: '#35553f', z: '#f3eed8', // placa de rua
    n: '#464e43',
  };

  /** Um sprite é uma lista de linhas; `ax` é a coluna do eixo (centro do pé). */
  const sprite = (linhas, ax = linhas[0].length / 2) => ({ linhas, ax, w: linhas[0].length / 2, h: linhas.length / 2 });

  function criarPoste(placa) {
    const largura = placa ? 10 : 6;
    const ajuste = (s) => s.padEnd(largura, '.');
    const linhas = ['..kk..', '.kkkk.', 'kyyyYk', 'kyyYYk', '.kYYk.', '..kk..'].map(ajuste);
    const letreiro = ['kkkkkk', 'kszzsk', 'kkkkkk'];
    for (let i = 0; i < 9; i++) linhas.push(ajuste('..ab' + (placa && i < 3 ? letreiro[i] : '')));
    linhas.push(ajuste('..ab..'), ajuste('.kabk.'), ajuste('.kkkk.'));
    return sprite(linhas, 3);
  }

  function criarAbrigo(frente) {
    const linhas = [
      '.'.repeat(14) + 'kkkkkk',
      '.'.repeat(14) + 'khjjhk',
      '.'.repeat(14) + 'khkkhk',
      '.'.repeat(14) + 'kkkkkk',
      '.kkkkkkkkkkkkkk.ab..',
      'kMMMooooooooooOkab..',
      'kMooooooooooooOkab..',
      'kOOOOOOOOOOOOOOkab..',
    ];
    if (frente) {
      linhas.push('kncCCCCCCCCCCCnkab..', 'knCcCCCCCCCCCCnkab..', 'knCCcCCCCCCCCCnkab..', 'knCCCcCCCCCCCCnkab..');
      linhas.push('knxxxxxxxxxxxxnkab..', 'knWWWWWWWWWWWWnkab..', 'kn.W........W.nkab..');
    } else {
      linhas.push('kn' + 'u'.repeat(12) + 'nkab..');
      for (const marcas of ['ppppppppppp', 'pPPppPPpPPp', 'ppPPPppppPp']) linhas.push('knu' + marcas.slice(0, 10) + 'unkab..');
      linhas.push('kn' + 'u'.repeat(12) + 'nkab..', 'kn' + 'U'.repeat(12) + 'nkab..', 'kn' + '.'.repeat(12) + 'nkab..');
    }
    linhas.push('kkk..........kkkkk..');
    return sprite(linhas, 8);
  }

  const SPRITES = {
    poste: criarPoste(false),
    posteComPlaca: criarPoste(true),
    hidrante: sprite(['..kk..', '.kjhk.', '.khHk.', 'khhhHk', '.khHk.', '.khHk.', 'khhhHk', 'kkkkkk']),
    lixeira: sprite(['.kkkk.', 'kMMMgk', 'kkkkkk', 'kgggGk', 'kgGgGk', 'kgGgGk', 'kgggGk', '.kkkk.']),
    reciclagem: sprite(['.kkkk.', 'kqqqrk', 'kkkkkk', 'krrrRk', 'krzzRk', 'krzzRk', 'krrrRk', '.kkkk.']),
    correio: sprite(['.kkkk.', 'kvvttk', 'kttttk', 'kthhtk', 'kttTTk', 'kTTTTk', '.k..k.', '.k..k.']),
    caixaEletrica: sprite(['kkkkkkkk', 'kffffffk', 'keeekeek', 'keeekeEk', 'kEEEkEEk', 'kkkkkkkk']),
    bicicletario: sprite(['.aa...aa..', 'n..n..n..n', 'n..n..n..n', 'n..n..n..n', 'k..k..k..k']),
    abrigoFrente: criarAbrigo(true),
    abrigoCostas: criarAbrigo(false),
  };

  // Tipos sorteados como peça principal de um trecho de calçada (os postes têm regra própria).
  const PRINCIPAIS = [
    { tipo: 'hidrante', peso: 3, lados: 'todos' },
    { tipo: 'lixeira', peso: 3, lados: 'todos' },
    { tipo: 'reciclagem', peso: 1.5, lados: 'todos' },
    { tipo: 'correio', peso: 1.5, lados: 'todos' },
    { tipo: 'caixaEletrica', peso: 1.5, lados: 'todos' },
    { tipo: 'bicicletario', peso: 2, lados: 'horizontais' },
    { tipo: 'abrigoOnibus', peso: 2, lados: 'horizontais' },
  ];
  const CHANCE_PECA = 0.45; // chance de um trecho de calçada ganhar uma peça principal
  const CHANCE_POSTE = 0.65; // chance de uma posição regular de poste ser usada
  const PASSO_POSTE = 3; // um poste a cada 3 células, em cada lado da rua
  const FOLGA = 3; // espaço mínimo entre objetos do mesmo trecho
  const FOLGA_ISOLADOS = 7; // hidrante e ponto de ônibus ficam mais afastados dos demais
  const MARGEM_PORTA = 3.5; // espaço livre de cada lado de uma porta

  const LADOS = {
    cima: { dl: -1, dc: 0, horizontal: true, indice: 0 },
    baixo: { dl: 1, dc: 0, horizontal: true, indice: 1 },
    esq: { dl: 0, dc: -1, horizontal: false, indice: 2 },
    dir: { dl: 0, dc: 1, horizontal: false, indice: 3 },
  };
  // Mão direita: quem anda na metade de cima da rua vai para o oeste, e assim por diante.
  const SENTIDOS = { cima: { dx: -1, dy: 0 }, baixo: { dx: 1, dy: 0 }, esq: { dx: 0, dy: 1 }, dir: { dx: 0, dy: -1 } };

  let ultimos = { objetos: [], pontosOnibus: [] };

  /** Sprite de cada objeto, conforme o lado da calçada (o abrigo de costas fica na calçada de baixo). */
  function spriteDe(tipo, lado) {
    if (tipo === 'abrigoOnibus') return SPRITES[lado === 'cima' ? 'abrigoFrente' : 'abrigoCostas'];
    return SPRITES[tipo];
  }

  /** Posição do pé (base do objeto) e retângulo na tela de um objeto numa célula. */
  function geometria(lado, l, c, t, sp, espelho) {
    const ax = espelho ? sp.linhas[0].length - sp.ax : sp.ax;
    const x = lado === 'esq' ? c * T + 2.5 : lado === 'dir' ? c * T + 13.5 : c * T + t;
    const y = lado === 'cima' ? l * T + 3 : lado === 'baixo' ? l * T + 14 : l * T + t;
    return { x, y, ax, x0: x - ax / 2, x1: x - ax / 2 + sp.w, y0: y - sp.h, y1: y };
  }

  /**
   * Calcula os objetos do mapa (sem desenhar). `portas` são as portas dos prédios
   * ({ x, frente } em unidades) e `arvores(l, c, lado)` diz se há tronco de árvore
   * naquele lado da calçada. Devolve { objetos, pontosOnibus }.
   */
  function planejar(mapa, semente, { portas = [], arvores = null } = {}) {
    const objetos = [];
    const pontosOnibus = [];
    if (!mapa || mapa.linhas < 1 || mapa.colunas < 1) return { objetos, pontosOnibus };
    const alturaMapa = mapa.linhas * T;
    const via = (l, c) => mapa.dentro(l, c) && mapa.tipo(l, c) !== PREDIO;
    const cruzamento = (l, c) => via(l, c) && (via(l, c - 1) || via(l, c + 1)) && (via(l - 1, c) || via(l + 1, c));
    const perto = (l, c) => cruzamento(l, c) || cruzamento(l - 1, c) || cruzamento(l + 1, c)
      || cruzamento(l, c - 1) || cruzamento(l, c + 1);
    const portasDaLinha = new Map();
    for (const p of portas) {
      const l = Math.floor(p.frente / T);
      if (!portasDaLinha.has(l)) portasDaLinha.set(l, []);
      portasDaLinha.get(l).push(p.x);
    }
    const fase = Math.floor(sorteio(semente, 5001) * PASSO_POSTE);

    for (const lado of Object.keys(LADOS)) {
      const L = LADOS[lado];
      const apto = (l, c) => mapa.dentro(l, c) && via(l, c) && mapa.tipo(l, c) !== BARREIRA && !perto(l, c)
        && !via(l + L.dl, c + L.dc) && !(arvores && arvores(l, c, lado));
      // Trechos: sequências de células aptas ao longo da calçada, entre cruzamentos.
      const trechos = [];
      const externo = L.horizontal ? mapa.linhas : mapa.colunas;
      const interno = L.horizontal ? mapa.colunas : mapa.linhas;
      for (let a = 0; a < externo; a++) {
        let atual = null;
        for (let b = 0; b < interno; b++) {
          const l = L.horizontal ? a : b;
          const c = L.horizontal ? b : a;
          if (apto(l, c)) {
            if (!atual) trechos.push(atual = []);
            atual.push({ l, c });
          } else atual = null;
        }
      }

      for (const trecho of trechos) {
        const chave = mapa.id(trecho[0].l, trecho[0].c) * 4 + L.indice;
        const colocados = [];

        // Tenta pôr `tipo` perto de `preferido` (posição na célula), varrendo meio a meio.
        const tentar = (tipo, cel, preferido, espelho) => {
          const sp = spriteDe(tipo, lado);
          const ax = espelho ? sp.linhas[0].length - sp.ax : sp.ax;
          const esquerda = ax / 2;
          const direita = sp.w - ax / 2;
          // Faixa permitida da posição ao longo da calçada, dentro da célula.
          const lo = L.horizontal ? esquerda + 0.5 : 6;
          const hi = L.horizontal ? T - direita - 0.5 : 15.5;
          if (hi < lo) return null;
          const passos = Math.round((hi - lo) * 2);
          const inicio = Math.round((Math.min(hi, Math.max(lo, preferido)) - lo) * 2);
          for (let k = 0; k <= passos * 2; k++) {
            const i = inicio + (k % 2 ? -1 : 1) * Math.ceil(k / 2);
            if (i < 0 || i > passos) continue;
            const t = lo + i / 2;
            const g = geometria(lado, cel.l, cel.c, t, sp, espelho);
            if (g.y0 < 0 || g.y1 > alturaMapa) continue;
            // Portas: só a calçada de cima fica sob a fachada de um prédio.
            const isolado = tipo === 'hidrante' || tipo === 'abrigoOnibus';
            if (lado === 'cima' && (portasDaLinha.get(cel.l) || []).some((px) => px > g.x0 - MARGEM_PORTA && px < g.x1 + MARGEM_PORTA)) continue;
            const livre = colocados.every((o) => {
              const folga = isolado || o.isolado ? FOLGA_ISOLADOS : FOLGA;
              const a0 = L.horizontal ? o.x0 : o.y0;
              const a1 = L.horizontal ? o.x1 : o.y1;
              const b0 = L.horizontal ? g.x0 : g.y0;
              const b1 = L.horizontal ? g.x1 : g.y1;
              return b0 >= a1 + folga || a0 >= b1 + folga;
            });
            if (!livre) continue;
            const obj = { tipo, lado, l: cel.l, c: cel.c, x: g.x, y: g.y, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1,
              w: sp.w, h: sp.h, espelho, isolado };
            colocados.push(obj);
            return obj;
          }
          return null;
        };

        // Postes de luz em intervalo regular (o lado de baixo/direita fica defasado).
        trecho.forEach((cel) => {
          const indice = L.horizontal ? cel.c : cel.l;
          const id = mapa.id(cel.l, cel.c) * 4 + L.indice;
          if ((indice + fase + (L.indice % 2)) % PASSO_POSTE !== 0) return;
          if (sorteio(semente, id, 5002) >= CHANCE_POSTE) return;
          const placa = false; // sem placas de rua nas calçadas
          const espelho = lado === 'dir' || (L.horizontal && sorteio(semente, id, 5004) < 0.5);
          const obj = tentar(placa ? 'posteComPlaca' : 'poste', cel, 4 + sorteio(semente, id, 5005) * 8, espelho);
          if (obj) obj.chave = id;
        });

        // Uma peça principal por trecho.
        if (sorteio(semente, chave, 5010) < CHANCE_PECA) {
          const aceitos = PRINCIPAIS.filter((p) => p.lados === 'todos' || L.horizontal);
          const total = aceitos.reduce((soma, p) => soma + p.peso, 0);
          let alvo = sorteio(semente, chave, 5011) * total;
          const escolhido = aceitos.find((p) => (alvo -= p.peso) < 0) || aceitos[0];
          const inicio = Math.floor(sorteio(semente, chave, 5012) * trecho.length);
          const preferido = 3 + sorteio(semente, chave, 5013) * 10;
          const espelho = sorteio(semente, chave, 5014) < 0.5;
          for (let k = 0; k < trecho.length; k++) {
            const obj = tentar(escolhido.tipo, trecho[(inicio + k) % trecho.length], preferido, espelho);
            if (obj) break;
          }
        }

        for (const o of colocados) {
          objetos.push(o);
          if (o.tipo === 'abrigoOnibus') {
            // Vaga do ônibus na faixa junto ao meio-fio, no sentido da mão direita.
            const faixa = lado === 'cima' ? o.l * T + 5.5 : lado === 'baixo' ? o.l * T + 10.5
              : lado === 'esq' ? o.c * T + 5.5 : o.c * T + 10.5;
            pontosOnibus.push({
              id: `${o.l}:${o.c}:${lado}`, l: o.l, c: o.c, lado, eixo: L.horizontal ? 'h' : 'v',
              x: L.horizontal ? o.x : faixa, y: L.horizontal ? faixa : o.y,
              meioFio: { x: L.horizontal ? o.x : (lado === 'esq' ? o.c * T + 3.5 : o.c * T + 12.5),
                y: L.horizontal ? (lado === 'cima' ? o.l * T + 3.5 : o.l * T + 12.5) : o.y },
              sentido: { ...SENTIDOS[lado] },
            });
          }
        }
      }
    }
    objetos.sort((a, b) => a.y - b.y || a.x - b.x);
    return { objetos, pontosOnibus };
  }

  /** Pinta o sprite com a base centrada em (x, y), em unidades; cada pixel mede 0,5. */
  function pintar(g, objeto) {
    const sp = spriteDe(objeto.tipo, objeto.lado);
    const colunas = sp.linhas[0].length;
    const x0 = objeto.x0;
    const y0 = objeto.y0;
    // Sombra para a direita e para baixo; o poste projeta uma sombra longa e fina.
    g.fillStyle = SOMBRA;
    if (objeto.tipo === 'poste' || objeto.tipo === 'posteComPlaca') {
      g.fillRect(objeto.x + 1.5, objeto.y - 0.5, 2.5, 0.5);
      g.fillRect(objeto.x + 2.5, objeto.y - 1, 2, 0.5);
    } else {
      g.fillRect(x0 + 1, objeto.y - 0.5, sp.w, 1);
      g.fillRect(x0 + sp.w, objeto.y - 1.5, 0.5, 1);
    }
    sp.linhas.forEach((linha, j) => {
      const texto = objeto.espelho ? [...linha].reverse().join('') : linha;
      let i = 0;
      while (i < colunas) {
        const letra = texto[i];
        let k = i;
        while (k < colunas && texto[k] === letra) k++;
        const cor = PALETA[letra];
        if (cor) {
          g.fillStyle = cor;
          g.fillRect(x0 + i * 0.5, y0 + j * 0.5, (k - i) * 0.5, 0.5);
        }
        i = k;
      }
    });
  }

  /**
   * Planeja e desenha o mobiliário em `g` (unidades lógicas, como desenharTudo).
   * Guarda os objetos e os pontos de ônibus do último cenário desenhado.
   */
  function desenhar(g, mapa, semente, opcoes = {}) {
    ultimos = planejar(mapa, semente, opcoes);
    for (const objeto of ultimos.objetos) pintar(g, objeto);
    return ultimos;
  }

  return Object.freeze({
    desenhar,
    planejar,
    pintar,
    SPRITES,
    PALETA,
    /** Objetos do último cenário: { tipo, lado, l, c, x, y (pé), x0, x1, y0, y1, w, h }. */
    get objetos() { return ultimos.objetos; },
    /** Pontos de ônibus: { id, l, c, lado, eixo, x, y (vaga na faixa), meioFio, sentido: { dx, dy } }. */
    get pontosOnibus() { return ultimos.pontosOnibus; },
  });
})();

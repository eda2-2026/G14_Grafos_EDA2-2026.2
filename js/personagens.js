/** Vistas em oito direções, com os pés no chão e a cabeça sempre em pé. */
const Personagens = (() => {
  const DIRECOES = Object.freeze(['direita', 'baixoDireita', 'baixo', 'baixoEsquerda', 'esquerda', 'cimaEsquerda', 'cima', 'cimaDireita']);
  const VETORES = Object.freeze(Object.fromEntries(DIRECOES.map((d, i) => [d,
    Object.freeze({ x: Math.round(Math.cos(i * Math.PI / 4) * 1e6) / 1e6, y: Math.round(Math.sin(i * Math.PI / 4) * 1e6) / 1e6 })])));

  function direcao(dx, dy, anterior = 'baixo') {
    if (Math.hypot(dx, dy) < 0.001) return anterior;
    return DIRECOES[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
  }

  function orientar(a, dx, dy) {
    a.direcao = direcao(dx, dy, a.direcao);
  }

  function vetor(d) { return VETORES[d] || VETORES.baixo; }

  // Cada vista tem silhueta própria: frente, costas, perfil e diagonais.
  // `passo` troca as pernas; `parado` recolhe as patas ao sentar.
  const VISTAS = {
    pessoa: {
      baixo: {
        base: ['..hhh..', '.hhhhh.', '.hppph.', '..ppp..', '.RRrrr.', 'pRrrrp.', '.rrrrr.', '..ccc..', '.cc.cc.', '.ss.ss.'],
        passo: ['..c.c..', '..s.s..'], parado: ['..ccc..', '..sss..'],
      },
      cima: {
        base: ['..hhh..', '.hhhhh.', '.hhhhh.', '..hhh..', '.RRrrr.', 'prrrrp.', '.rrrrr.', '..ccc..', '.cc.cc.', '.ss.ss.'],
        passo: ['..c.c..', '..s.s..'], parado: ['..ccc..', '..sss..'],
      },
      direita: {
        base: ['..hhh..', '..hhhh.', '..hhpp.', '...ppp.', '..Rrr..', '..Rrpp.', '..rrr..', '..ccc..', '.cc.c..', '.ss.s..'],
        passo: ['..c.cc.', '..s.ss.'], parado: ['..ccc..', '..sss..'],
      },
      baixoDireita: {
        base: ['..hhh..', '.hhhhh.', '..hppp.', '...ppp.', '..RRrr.', '.pRrrp.', '..rrrr.', '..ccc..', '.cc.cc.', '.ss.ss.'],
        passo: ['..c.cc.', '..s.ss.'], parado: ['..ccc..', '..sss..'],
      },
      cimaDireita: {
        base: ['..hhh..', '.hhhhh.', '..hhhp.', '...hhp.', '..RRrr.', '.prrrp.', '..rrrr.', '..ccc..', '.cc.cc.', '.ss.ss.'],
        passo: ['..c.cc.', '..s.ss.'], parado: ['..ccc..', '..sss..'],
      },
    },
    cao: {
      direita: {
        base: ['t.....dd.', '.t...dddk', '.ddddddd.', '.DDDDDDd.', '.d.d..d.d', 'd...d..d.'],
        passo: ['..dd..dd.', '..d..d...'], parado: ['.DDDDDd..', '.dd..dd..'],
      },
      baixo: {
        base: ['...t...', '..ddd..', '.dDDDd.', '.dDDDd.', '.DdddD.', '.dkdkd.', '.ddkdd.', '.d...d.'],
        passo: ['.ddkdd.', '..d.d..'], parado: ['.DDdDD.', '.dd.dd.'],
      },
      cima: {
        base: ['..ddd..', '.DdddD.', '..ddd..', '.dDDDd.', '.dDDDd.', '..dtd..', '.d.t.d.', '.d...d.'],
        passo: ['..dtd..', '..d.d..'], parado: ['.DDtDD.', '.dd.dd.'],
      },
      baixoDireita: {
        base: ['t........', '.t.dddd..', '..dDDddd.', '.dDDDdkd.', '..dDdddk.', '.d..d..d.', 'd....d...'],
        passo: ['..d..d.d.', '..d...d..'], parado: ['..DDDDdd.', '..dd..dd.'],
      },
      cimaDireita: {
        base: ['.....ddd.', '....DdddD', '..dddDdd.', '.dDDddd..', 'tDDDDd...', '.td.d.d..', '..d...d..'],
        passo: ['.td..d...', '...d..d..'], parado: ['.tDDDd...', '..dd.dd..'],
      },
    },
    gato: {
      direita: {
        base: ['t....g.g', '.t...ggg', '.ggggggk', '.GGGGG..', '.g.g.g.g', '.g...g..'],
        passo: ['..g.g.g.', '..g...g.'], parado: ['.gggggg.', '.GG..GG.'],
      },
      baixo: {
        base: ['...t...', '..ggg..', '..GGG..', '.gGGGg.', '.g.g.g.', '.gkgkg.', '..gkg..', '.g...g.'],
        passo: ['..gkg..', '..g.g..'], parado: ['.GGgGG.', '.gg.gg.'],
      },
      cima: {
        base: ['.g...g.', '.ggggg.', '..ggg..', '..GGG..', '.gGGGg.', '..gtg..', '.g.t.g.', '.g...g.'],
        passo: ['..gtg..', '..g.g..'], parado: ['.GGtGG.', '.gg.gg.'],
      },
      baixoDireita: {
        base: ['t........', '.t.ggg...', '..gGGg.g.', '.gGGgggg.', '..GGgggk.', '.g..g..g.', '.g...g...'],
        passo: ['..g..g.g.', '..g...g..'], parado: ['..GGGgg..', '..gg..gg.'],
      },
      cimaDireita: {
        base: ['.....g.g.', '.....ggg.', '..gggGgg.', '.gGGggg..', 'tGGGgg...', '.tg.g.g..', '..g...g..'],
        passo: ['.tg..g...', '...g..g..'], parado: ['.tGGGg...', '..gg.gg..'],
      },
    },
    // Carrinho de picolé: guarda-sol (u/U), mastro (m), caixa branca (w/W) e rodas (k).
    // Sempre desenhado com a ação 'andar'; as duas últimas linhas repetem nas fases.
    carrinho: (() => {
      const lado = {
        base: ['..uuuuu..', '.uUuuuUu.', '....m....', '.wwwwwww.', '.wwwwwww.', '.WWWWWWW.', '..k...k..', '..k...k..'],
        passo: ['..k...k..', '..k...k..'], parado: ['..k...k..', '..k...k..'],
      };
      const frente = {
        base: ['.uuuuu.', 'uuUuUuu', '...m...', '.wwwww.', '.wwwww.', '.WWWWW.', '.k...k.', '.k...k.'],
        passo: ['.k...k.', '.k...k.'], parado: ['.k...k.', '.k...k.'],
      };
      return { direita: lado, baixoDireita: lado, cimaDireita: lado, baixo: frente, cima: frente };
    })(),
  };

  const ESPELHOS = { esquerda: 'direita', baixoEsquerda: 'baixoDireita', cimaEsquerda: 'cimaDireita' };
  const cache = new Map();
  function quadro(tipo, d, acao = 'parado', passo = 0) {
    const fase = Math.floor(passo) % 2;
    const chave = `${tipo}:${d}:${acao}:${fase}`;
    if (cache.has(chave)) return cache.get(chave);
    const vista = VISTAS[tipo][ESPELHOS[d] || d] || VISTAS[tipo].baixo;
    let grade = [...vista.base];
    if (acao !== 'andar' || fase) grade.splice(-2, 2, ...(acao === 'andar' ? vista.passo : vista.parado));
    if (acao === 'jogar' && tipo === 'pessoa') {
      const linhas = grade.map((l) => [...l]);
      const x = d === 'cima' || d === 'baixo' ? 3 : 5;
      linhas[1][x] = 'p';
      linhas[2][x] = 'p';
      linhas[3][x] = 'r';
      grade = linhas.map((l) => l.join(''));
    } else if (tipo !== 'pessoa' && acao === 'parado' && fase) {
      // Abana a ponta do rabo sem mudar o rumo do corpo.
      grade = grade.map((l, y) => y === 0 ? l.replace('t', '.') : y === 1 ? l.replace('.', 't') : l);
    }
    if (ESPELHOS[d]) grade = grade.map((l) => [...l].reverse().join(''));
    grade = Object.freeze(grade);
    cache.set(chave, grade);
    return grade;
  }

  /** (x, y) é o centro dos pés; a sombra permanece no chão durante saltos. */
  function desenhar(ctx, grade, cores, x, y, escala, subir = 0) {
    const pixel = escala / 2;
    const largura = grade[0].length;
    const x0 = Math.round((x - largura / 4) * escala);
    const yBase = Math.round(y * escala);
    ctx.fillStyle = 'rgba(36, 34, 50, 0.3)';
    ctx.fillRect(x0 + pixel, yBase - pixel / 2, (largura - 2) * pixel, pixel);
    const y0 = yBase - Math.round((grade.length / 2 + subir) * escala);
    grade.forEach((linha, j) => {
      for (let i = 0; i < largura; i++) {
        if (!cores[linha[i]]) continue;
        ctx.fillStyle = cores[linha[i]];
        ctx.fillRect(x0 + i * pixel, y0 + j * pixel, pixel, pixel);
      }
    });
  }

  // Pontos de contato acompanham o focinho e a mão em todas as vistas.
  function boca(a) {
    const v = vetor(a.direcao);
    return { x: a.x + v.x * 1.8, y: a.y - 1.5 + v.y * 0.8 };
  }
  function mao(a) {
    const v = vetor(a.direcao);
    return { x: a.x + v.x * 1.3, y: a.y - 2.8 + v.y * 0.4 };
  }

  return Object.freeze({ DIRECOES, direcao, orientar, vetor, quadro, desenhar, boca, mao });
})();

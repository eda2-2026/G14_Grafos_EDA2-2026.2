/**
 * pedestres.js
 *
 * Pessoas andando pelas calçadas, só de enfeite: não entram no grafo nem
 * atrapalham os carrinhos. Cada pessoa anda na calçada de um lado da rua
 * (a faixa cinza de 3 px), atravessa os cruzamentos em linha reta e dá
 * meia-volta quando a calçada acaba. Portas acessíveis permitem visitas aos
 * prédios: a pessoa entra, permanece dentro e sai pela mesma porta.
 *
 * As posições usam 16 unidades lógicas por célula; os sprites têm resolução
 * dobrada (7 x 10 px), com vistas de frente, costas e perfil em personagens.js,
 * compatível com os tiles de 32 x 32.
 */

const Pedestres = (() => {
  // Lado da calçada dentro da célula de rua: vizinho que precisa ser lote,
  // eixo em que a pessoa anda e a coluna/linha do meio da calçada.
  const LADOS = {
    esq: { dl: 0, dc: -1, eixo: 'l', meio: 1 },
    dir: { dl: 0, dc: 1, eixo: 'l', meio: 14 },
    cima: { dl: -1, dc: 0, eixo: 'c', meio: 1 },
    baixo: { dl: 1, dc: 0, eixo: 'c', meio: 14 },
  };

  const ROUPAS = ['#c0504d', '#4f81bd', '#e2b54a', '#6aa36f', '#8e6bb5', '#e07b39', '#f2efe6', '#3d4450'];
  const CABELOS = ['#2b2220', '#5a3a26', '#a8743a', '#e0c070', '#8a8a8a'];
  const PELES = ['#f1c9a5', '#d9a47c', '#a86f4c', '#6e4630'];
  const CALCA = '#3b3a46';

  function via(mapa, l, c) {
    return mapa.dentro(l, c) && mapa.tipo(l, c) !== PREDIO;
  }

  function temCalcada(mapa, l, c, lado) {
    const L = LADOS[lado];
    return via(mapa, l, c) && !via(mapa, l + L.dl, c + L.dc);
  }

  /** Todos os trechos de calçada: (linha, coluna, lado). */
  function trechos(mapa) {
    const lista = [];
    for (let l = 0; l < mapa.linhas; l++) {
      for (let c = 0; c < mapa.colunas; c++) {
        for (const lado of Object.keys(LADOS)) if (temCalcada(mapa, l, c, lado)) lista.push({ l, c, lado });
      }
    }
    return lista;
  }

  function novaPessoa(trecho) {
    const r = Math.random;
    const roupa = ROUPAS[Math.floor(r() * ROUPAS.length)];
    const luz = '#' + roupa.slice(1).match(/../g).map((canal) => Math.min(255, parseInt(canal, 16) + 25).toString(16).padStart(2, '0')).join('');
    return {
      l: trecho.l,
      c: trecho.c,
      lado: trecho.lado,
      pos: 2 + r() * 12, // posição ao longo da célula, em px da arte
      sentido: r() < 0.5 ? 1 : -1,
      vel: 3 + r() * 3, // px da arte por segundo
      passo: r(),
      estado: 'passeando',
      espera: 0,
      entrada: null,
      percurso: 0,
      roupa,
      luz,
      cabelo: CABELOS[Math.floor(r() * CABELOS.length)],
      pele: PELES[Math.floor(r() * PELES.length)],
    };
  }

  /** Uma pessoa a cada ~12 trechos de calçada, no máximo 35. */
  function criar(mapa, entradas = []) {
    const lista = trechos(mapa);
    const quantas = Math.min(35, Math.floor(lista.length / 12));
    const pessoas = [];
    for (let i = 0; i < quantas && lista.length; i++) {
      // Parte das pessoas começa perto das fachadas com portas acessíveis.
      const entrada = i % 3 === 0 && entradas.length ? entradas[Math.floor(Math.random() * entradas.length)] : null;
      const p = novaPessoa(entrada || lista[Math.floor(Math.random() * lista.length)]);
      if (entrada) {
        p.pos = Math.max(0, Math.min(15.9, entrada.pos + (Math.random() < 0.5 ? -3 : 3)));
        p.sentido = p.pos < entrada.pos ? 1 : -1;
      }
      pessoas.push(p);
    }
    return pessoas;
  }

  /** Depois de uma edição, quem ficou sem calçada vai para outra calçada. */
  function ajustar(pessoas, mapa, entradas = []) {
    let lista = null;
    for (let i = pessoas.length - 1; i >= 0; i--) {
      const p = pessoas[i];
      if (p.entrada) {
        const entrada = entradas.find((e) => e.id === p.entrada.id && e.l === p.l && e.c === p.c);
        if (entrada) {
          p.entrada = entrada;
          continue;
        }
        // Uma edição pode transformar a fachada em rua ou parque.
        p.estado = 'passeando';
        p.entrada = null;
        p.percurso = 0;
        p.espera = 5;
      }
      if (temCalcada(mapa, p.l, p.c, p.lado) || (via(mapa, p.l, p.c) && p.atravessando)) continue;
      lista = lista || trechos(mapa);
      if (lista.length) pessoas[i] = novaPessoa(lista[Math.floor(Math.random() * lista.length)]);
      else pessoas.splice(i, 1);
    }
  }

  function atualizar(pessoas, mapa, dt, entradas = []) {
    for (const p of pessoas) {
      p.espera = Math.max(0, p.espera - dt);
      if (p.estado === 'dentro') {
        if (p.espera === 0) p.estado = 'saindo';
        continue;
      }
      p.passo = (p.passo + dt * p.vel / 3) % 1;
      if (p.entrada) {
        const distancia = p.entrada.calcadaY - p.entrada.y;
        p.percurso = Math.max(0, Math.min(distancia, p.percurso + (p.estado === 'entrando' ? 1 : -1) * p.vel * dt));
        if (p.estado === 'entrando' && p.percurso === distancia) {
          p.estado = 'dentro';
          p.espera = 4 + Math.random() * 10;
        } else if (p.estado === 'saindo' && p.percurso === 0) {
          p.estado = 'passeando';
          p.entrada = null;
          p.espera = 8 + Math.random() * 12;
          p.sentido = Math.random() < 0.5 ? 1 : -1;
        }
        continue;
      }
      const antes = p.pos;
      p.pos += p.sentido * p.vel * dt;
      if (p.espera === 0 && !p.atravessando) {
        const entrada = entradas.find((e) => e.l === p.l && e.c === p.c && e.lado === p.lado
          && e.pos >= Math.min(antes, p.pos) && e.pos <= Math.max(antes, p.pos));
        if (entrada && Math.random() < 0.65) {
          p.pos = entrada.pos;
          p.entrada = entrada;
          p.estado = 'entrando';
          p.percurso = 0;
          continue;
        }
      }
      if (p.pos >= 0 && p.pos < 16) continue;

      // Saiu da célula: segue na calçada, atravessa a rua ou dá meia-volta
      const { eixo } = LADOS[p.lado];
      const dl = eixo === 'l' ? p.sentido : 0;
      const dc = eixo === 'c' ? p.sentido : 0;
      const l1 = p.l + dl;
      const c1 = p.c + dc;
      const segue = temCalcada(mapa, l1, c1, p.lado);
      const atravessa = !segue && via(mapa, l1, c1) && temCalcada(mapa, l1 + dl, c1 + dc, p.lado);
      if (segue || atravessa) {
        p.l = l1;
        p.c = c1;
        p.pos -= 16 * p.sentido;
        p.atravessando = atravessa;
      } else {
        p.sentido = -p.sentido;
        p.pos = Math.min(15.9, Math.max(0, p.pos));
      }
    }
  }

  /** Desenha as pessoas (pés no meio da calçada) ampliadas `escala` vezes. */
  function desenhar(ctx, pessoas, escala) {
    const ordem = pessoas.filter((p) => p.estado !== 'dentro').sort((a, b) => posicao(a).y - posicao(b).y);
    for (const p of ordem) {
      const { x, y } = posicao(p);
      ctx.save();
      // A pessoa desaparece só ao cruzar a porta, e reaparece ao sair.
      if (p.entrada) ctx.globalAlpha *= Math.min(1, (y - p.entrada.y) / 1.5);
      const cores = { h: p.cabelo, p: p.pele, r: p.roupa, R: p.luz, c: CALCA, s: '#292731' };
      const { eixo } = LADOS[p.lado];
      const direcao = p.entrada ? (p.estado === 'entrando' ? 'cima' : 'baixo')
        : Personagens.direcao(eixo === 'c' ? p.sentido : 0, eixo === 'l' ? p.sentido : 0);
      const quadro = Personagens.quadro('pessoa', direcao, 'andar', p.passo < 0.5 ? 0 : 1);
      Personagens.desenhar(ctx, quadro, cores, x, y + 0.5, escala);
      ctx.restore();
    }
  }

  function posicao(p) {
    if (p.entrada) return { x: p.entrada.x, y: p.entrada.calcadaY - p.percurso };
    const { eixo, meio } = LADOS[p.lado];
    const ao = Math.floor(p.pos);
    return eixo === 'l'
      ? { x: p.c * 16 + meio, y: p.l * 16 + ao }
      : { x: p.c * 16 + ao, y: p.l * 16 + meio };
  }

  return Object.freeze({ criar, ajustar, atualizar, desenhar });
})();

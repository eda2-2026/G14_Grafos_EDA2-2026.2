/**
 * brincadeiras.js
 *
 * Pessoas com cães e gatos circulando pelos parques e praças, só de enfeite.
 * Cada parque vem de ZONAS_LAZER (js/cenario.js) como uma grade de passagem:
 * células livres de árvore, banco, canteiro e fonte. As pessoas escolhem um
 * destino qualquer no parque e vão até ele pela rota da BFS nessa grade (o
 * mesmo algoritmo do jogo), param um pouco e escolhem outro destino.
 *
 * Cenas:
 *  - passeio: a pessoa circula com o cão na guia, seguindo o rastro dela;
 *  - buscar: a pessoa circula com o cão solto; ao parar, joga a bolinha, o cão
 *    corre (também pela BFS) até ela e a traz de volta;
 *  - gato: a pessoa circula com um gato atrás; quando ela para, o gato brinca
 *    e dá botes. Outro gato passeia sozinho pelo parque, com longas pausas;
 *  - picolé: um vendedor puxa o carrinho devagar pelo parque (o rastro dele
 *    guia o carrinho) e para de tempos em tempos, com o sininho piscando.
 *    O primeiro parque sempre tem um; nos outros, metade tem.
 *
 * Posições em unidades lógicas (16 por célula do mapa); os sprites usam meia
 * unidade por pixel, como os pedestres. Tudo é sorteado pela semente do
 * parque, então o mesmo mapa mostra as mesmas brincadeiras.
 * As oito vistas de personagens.js acompanham cada trecho da rota e do rastro.
 */

const Brincadeiras = (() => {
  const ROUPAS = ['#c0504d', '#4f81bd', '#e2b54a', '#6aa36f', '#8e6bb5', '#e07b39', '#3d4450'];
  const CABELOS = ['#2b2220', '#5a3a26', '#a8743a', '#e0c070', '#8a8a8a'];
  const PELES = ['#f1c9a5', '#d9a47c', '#a86f4c', '#6e4630'];
  const CAES = [
    { d: '#a8743a', D: '#7a5228' }, // caramelo
    { d: '#e8d9b8', D: '#b9a47c' }, // creme
    { d: '#3a3238', D: '#221e24' }, // preto
    { d: '#c98a4a', D: '#8f5a2c' }, // dourado
  ];
  const SOMBRINHAS = [['#e4577a', '#b53a5a'], ['#f0a030', '#c07818'], ['#3fb0c9', '#2a8aa0'], ['#6cbf5a', '#4a9440']];
  const GATOS = [
    { g: '#e08a3c', G: '#a85e24' }, // laranja
    { g: '#8a8a96', G: '#5e5e6a' }, // cinza
    { g: '#2f2b33', G: '#1c1a20' }, // preto
    { g: '#efe9dd', G: '#c4bcaa' }, // branco
  ];

  /* ---------------- Grade de passagem e BFS ---------------- */

  function centro(z, i) {
    return { x: z.x + (i % z.colunas) * z.cel + z.cel / 2, y: z.y + Math.floor(i / z.colunas) * z.cel + z.cel / 2 };
  }

  function celulaDe(z, x, y) {
    const c = Math.max(0, Math.min(z.colunas - 1, Math.floor((x - z.x) / z.cel)));
    const l = Math.max(0, Math.min(z.linhas - 1, Math.floor((y - z.y) / z.cel)));
    return l * z.colunas + c;
  }

  /** Célula livre mais próxima de (x, y), para quem estiver numa célula bloqueada. */
  function livreMaisPerto(z, x, y) {
    const i = celulaDe(z, x, y);
    if (z.livre[i]) return i;
    let melhor = z.livres[0];
    let dMelhor = Infinity;
    for (const j of z.livres) {
      const p = centro(z, j);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < dMelhor) { dMelhor = d; melhor = j; }
    }
    return melhor;
  }

  /** Rota da BFS entre duas células livres: lista de pontos (centros das células). */
  function rota(z, de, ate) {
    const pai = new Int32Array(z.livre.length).fill(-1);
    pai[de] = de;
    const fila = [de];
    for (let k = 0; k < fila.length && pai[ate] < 0; k++) {
      const v = fila[k];
      const l = Math.floor(v / z.colunas);
      const c = v % z.colunas;
      for (const [dl, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const l2 = l + dl;
        const c2 = c + dc;
        if (l2 < 0 || l2 >= z.linhas || c2 < 0 || c2 >= z.colunas) continue;
        const u = l2 * z.colunas + c2;
        if (!z.livre[u] || pai[u] >= 0) continue;
        pai[u] = v;
        fila.push(u);
      }
    }
    if (pai[ate] < 0) return [];
    const caminho = [];
    for (let v = ate; v !== de; v = pai[v]) caminho.push(centro(z, v));
    return caminho.reverse();
  }

  /* ---------------- Quem anda ---------------- */

  function agente(z, rnd, vel) {
    const p = centro(z, z.livres[Math.floor(rnd() * z.livres.length)]);
    return { x: p.x, y: p.y, rota: [], vel, direcao: rnd() < 0.5 ? 'esquerda' : 'direita', andando: false, espera: rnd() * 2, rastro: [] };
  }

  function irPara(z, a, celula) {
    a.rota = rota(z, livreMaisPerto(z, a.x, a.y), celula);
  }

  function destinoAleatorio(z, rnd) {
    return z.livres[Math.floor(rnd() * z.livres.length)];
  }

  /** Avança pela rota; devolve true quando a rota acabou. */
  function mover(a, dt, vel = a.vel) {
    let passo = vel * dt;
    a.andando = a.rota.length > 0;
    while (passo > 0 && a.rota.length) {
      const alvo = a.rota[0];
      const dx = alvo.x - a.x;
      const dy = alvo.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && passo > 0) Personagens.orientar(a, dx, dy);
      if (d <= passo) {
        a.x = alvo.x;
        a.y = alvo.y;
        a.rota.shift();
        passo -= d;
      } else {
        a.x += dx / d * passo;
        a.y += dy / d * passo;
        passo = 0;
      }
    }
    registrarRastro(a);
    return a.rota.length === 0;
  }

  /** Guarda pontos a cada meia unidade, para o bicho seguir o mesmo caminho. */
  function registrarRastro(a) {
    const ultimo = a.rastro[a.rastro.length - 1];
    if (!ultimo || Math.hypot(a.x - ultimo.x, a.y - ultimo.y) >= 0.5) {
      a.rastro.push({ x: a.x, y: a.y });
      if (a.rastro.length > 80) a.rastro.shift();
    }
  }

  /**
   * O bicho segue o rastro do dono, `distancia` unidades atrás. Sem rastro
   * suficiente, fica ao lado dele; nunca encosta (mínimo de 2,5 unidades).
   */
  function seguir(bicho, dono, distancia, velMax, dt) {
    const passos = Math.round(distancia / 0.5);
    const alvo = dono.rastro.length > passos
      ? dono.rastro[dono.rastro.length - 1 - passos]
      : { x: dono.x - Personagens.vetor(dono.direcao).x * 3, y: dono.y - Personagens.vetor(dono.direcao).y * 3 };
    const dx = alvo.x - bicho.x;
    const dy = alvo.y - bicho.y;
    const d = Math.hypot(dx, dy);
    const pertoDoDono = Math.hypot(dono.x - bicho.x, dono.y - bicho.y) < 2.5 && dono.rastro.length <= passos;
    bicho.andando = d > 0.4 && !pertoDoDono;
    if (!bicho.andando) {
      return;
    }
    const passo = Math.min(d, velMax * dt);
    bicho.x += dx / d * passo;
    bicho.y += dy / d * passo;
    if (passo > 0) Personagens.orientar(bicho, dx, dy);
  }

  /** Andar sozinho: destino aleatório, pausa entre `pausa[0]` e `pausa[1]` segundos. */
  function vagar(z, a, rnd, dt, pausa) {
    if (a.espera > 0) {
      a.espera -= dt;
      a.andando = false;
      if (a.espera <= 0) irPara(z, a, destinoAleatorio(z, rnd));
      return false;
    }
    if (mover(a, dt)) {
      a.espera = pausa[0] + rnd() * (pausa[1] - pausa[0]);
      a.andando = false;
      return true; // chegou agora
    }
    return false;
  }

  /* ---------------- Cenas ---------------- */

  function roupaDe(rnd) {
    const roupa = ROUPAS[Math.floor(rnd() * ROUPAS.length)];
    const luz = '#' + roupa.slice(1).match(/../g).map((c) => Math.min(255, parseInt(c, 16) + 25).toString(16).padStart(2, '0')).join('');
    return { h: CABELOS[Math.floor(rnd() * CABELOS.length)], p: PELES[Math.floor(rnd() * PELES.length)], r: roupa, R: luz, c: '#3b3a46', s: '#292731' };
  }

  function coresCao(rnd) {
    const c = CAES[Math.floor(rnd() * CAES.length)];
    return { ...c, t: c.d, k: '#1c1a20' };
  }

  function coresGato(rnd) {
    const c = GATOS[Math.floor(rnd() * GATOS.length)];
    return { ...c, t: c.g, k: '#3c7a3c' };
  }

  function criar(zonas) {
    const cenas = [];
    for (const z0 of zonas) {
      const z = { ...z0, livres: [] };
      for (let i = 0; i < z.livre.length; i++) if (z.livre[i]) z.livres.push(i);
      if (!z.livres.length) continue;
      const rnd = Cidade.aleatorio(z.semente);
      const quantas = Math.max(1, Math.min(3, Math.floor(z.livres.length / 70)));
      for (let k = 0; k < quantas; k++) {
        const tipo = ['passeio', 'buscar', 'gato'][Math.floor(rnd() * 3)];
        const pessoa = { ...agente(z, rnd, 3 + rnd() * 1.5), cores: roupaDe(rnd) };
        const cena = { z, rnd, tipo, t: 0, pessoa };
        if (tipo === 'gato') {
          cena.gato = { ...agente(z, rnd, 6), x: pessoa.x, y: pessoa.y, cores: coresGato(rnd), bote: 0 };
          cena.solto = { ...agente(z, rnd, 2.5), cores: coresGato(rnd) };
        } else {
          cena.cao = { ...agente(z, rnd, 14), x: pessoa.x, y: pessoa.y, cores: coresCao(rnd) };
          cena.estado = 'andar';
        }
        cenas.push(cena);
      }
      // Vendedor de picolé: o primeiro parque sempre tem um; nos demais, a sorte do parque decide.
      // Sorteio à parte, para não mudar as cenas de cães e gatos de cada semente.
      const rndVenda = Cidade.aleatorio((z.semente ^ 0x5bd1e995) >>> 0);
      if (!cenas.some((c) => c.tipo === 'picole') || rndVenda() < 0.5) cenas.push(vendedor(z, rndVenda));
    }
    return cenas;
  }

  function vendedor(z, rnd) {
    const [u, U] = SOMBRINHAS[Math.floor(rnd() * SOMBRINHAS.length)];
    const pessoa = {
      ...agente(z, rnd, 2.2 + rnd() * 0.6),
      cores: { h: u, p: PELES[Math.floor(rnd() * PELES.length)], r: '#f6f3ec', R: '#ffffff', c: '#3b3a46', s: '#292731' },
    };
    const carrinho = { ...agente(z, rnd, 4), x: pessoa.x, y: pessoa.y, cores: { u, U, m: '#8a7a62', w: '#f4f1ea', W: '#c9c4b8', k: '#2b2a33' } };
    return { z, rnd, tipo: 'picole', t: 0, pessoa, carrinho };
  }

  function atualizar(cenas, dt) {
    for (const c of cenas) {
      c.t += dt;
      if (c.tipo === 'picole') atualizarPicole(c, dt);
      else if (c.tipo === 'passeio') atualizarPasseio(c, dt);
      else if (c.tipo === 'buscar') atualizarBuscar(c, dt);
      else atualizarGato(c, dt);
    }
  }

  /** Anda devagar puxando o carrinho e para um tempo no mesmo lugar, chamando a freguesia. */
  function atualizarPicole(c, dt) {
    vagar(c.z, c.pessoa, c.rnd, dt, [4, 8]);
    registrarRastro(c.pessoa);
    seguir(c.carrinho, c.pessoa, 3.5, 4, dt);
  }

  function atualizarPasseio(c, dt) {
    vagar(c.z, c.pessoa, c.rnd, dt, [1, 3]);
    registrarRastro(c.pessoa);
    seguir(c.cao, c.pessoa, 4, 6, dt);
  }

  function atualizarBuscar(c, dt) {
    const { z, rnd, pessoa, cao } = c;
    if (c.estado === 'andar') {
      if (vagar(z, pessoa, rnd, dt, [2.2, 2.2])) {
        // Parou: escolhe onde a bolinha cai, a 8–24 unidades, numa célula livre.
        const opcoes = z.livres.filter((i) => {
          const p = centro(z, i);
          const d = Math.hypot(p.x - pessoa.x, p.y - pessoa.y);
          return d >= 8 && d <= 24;
        });
        if (opcoes.length) {
          const alvo = opcoes[Math.floor(rnd() * opcoes.length)];
          const ate = centro(z, alvo);
          Personagens.orientar(pessoa, ate.x - pessoa.x, ate.y - pessoa.y);
          c.bola = { de: Personagens.mao(pessoa), ate, t: 0, celula: alvo };
          c.estado = 'jogar';
          c.tEstado = 0;
        }
      }
      seguir(cao, pessoa, 3, 7, dt);
      return;
    }
    c.tEstado += dt;
    if (c.estado === 'jogar') {
      pessoa.andando = false;
      cao.andando = false;
      if (c.tEstado >= 0.35) { // a bolinha saiu da mão: o cão corre até onde ela vai cair
        irPara(z, cao, c.bola.celula);
        c.estado = 'correr';
      }
    } else if (c.estado === 'correr') {
      c.bola.t = Math.min(1, c.bola.t + dt / 0.9);
      if (mover(cao, dt) && c.bola.t >= 1) {
        c.estado = 'pegar';
        c.tEstado = 0;
      }
    } else if (c.estado === 'pegar') {
      cao.andando = false;
      if (c.tEstado >= 0.35) {
        cao.rota = rota(z, livreMaisPerto(z, cao.x, cao.y), livreMaisPerto(z, pessoa.x + (cao.x < pessoa.x ? -2 : 2), pessoa.y));
        c.estado = 'voltar';
      }
    } else if (c.estado === 'voltar') {
      if (mover(cao, dt)) {
        c.estado = 'entregar';
        c.tEstado = 0;
        Personagens.orientar(cao, pessoa.x - cao.x, pessoa.y - cao.y);
      }
    } else if (c.estado === 'entregar') {
      cao.andando = false;
      if (c.tEstado >= 1.3) {
        c.bola = null;
        cao.rastro = [];
        pessoa.rastro = [];
        if (rnd() < 0.5) {
          pessoa.espera = 0.01; // sai andando logo para jogar de novo
          pessoa.rota = [];
        } else {
          pessoa.espera = 0.3;
        }
        c.estado = 'andar';
      }
    }
  }

  function atualizarGato(c, dt) {
    const { z, rnd, pessoa, gato, solto } = c;
    vagar(z, pessoa, rnd, dt, [3, 6]);
    if (pessoa.andando) {
      seguir(gato, pessoa, 4, 5, dt);
      gato.bote = 0;
    } else {
      // Dono parado: o gato fica do lado e dá botes de brincadeira.
      gato.andando = false;
      gato.bote = Math.max(0, Math.sin(c.t * 4)) * 1.5;
    }
    vagar(z, solto, rnd, dt, [3, 8]);
  }

  /* ---------------- Desenho ---------------- */

  function ponto(ctx, x, y, escala, cor, tamanho = 1) {
    const pixel = escala / 2;
    ctx.fillStyle = cor;
    ctx.fillRect(Math.round(x * escala - pixel * tamanho / 2), Math.round(y * escala - pixel * tamanho / 2), pixel * tamanho, pixel * tamanho);
  }

  function quadroPessoa(c, p) {
    const acao = c.estado === 'jogar' ? 'jogar' : p.andando ? 'andar' : 'parado';
    return Personagens.quadro('pessoa', p.direcao, acao, Math.floor(c.t * 6));
  }

  function desenhar(ctx, cenas, escala) {
    // Tudo junto e ordenado pelos pés: quem está mais abaixo fica na frente.
    const itens = [];
    for (const c of cenas) {
      const { pessoa } = c;
      itens.push({ y: pessoa.y, f: () => Personagens.desenhar(ctx, quadroPessoa(c, pessoa), pessoa.cores, pessoa.x, pessoa.y, escala) });
      if (c.carrinho) {
        const k = c.carrinho;
        const quadro = Personagens.quadro('carrinho', k.direcao, 'andar', 0);
        itens.push({ y: k.y, f: () => {
          Personagens.desenhar(ctx, quadro, k.cores, k.x, k.y, escala);
          if (!pessoa.andando && !k.andando) { // parado: o sininho pisca dos dois lados do guarda-sol
            const lado = Math.floor(c.t * 4) % 2 ? 1 : -1;
            ponto(ctx, k.x + lado * 3, k.y - 4.5, escala, '#ffe27a', 1);
          }
        } });
      }
      if (c.cao) {
        const cao = c.cao;
        const quadro = Personagens.quadro('cao', cao.direcao, cao.andando ? 'andar' : 'parado', Math.floor(c.t * (cao.andando ? 9 : 5)));
        itens.push({ y: cao.y, f: () => Personagens.desenhar(ctx, quadro, cao.cores, cao.x, cao.y, escala) });
        if (c.tipo === 'passeio') {
          itens.push({ y: Math.max(pessoa.y, cao.y) + 0.01, f: () => guia(ctx, pessoa, cao, escala) });
        }
        if (c.bola) {
          const b = c.bola;
          let x;
          let y;
          if (c.estado === 'jogar') { x = b.de.x; y = b.de.y; }
          else if (c.estado === 'correr' && b.t < 1) {
            x = b.de.x + (b.ate.x - b.de.x) * b.t;
            y = b.de.y + (b.ate.y - 0.5 - b.de.y) * b.t - Math.sin(Math.PI * b.t) * 7;
          } else if (c.estado === 'correr' || c.estado === 'pegar') { x = b.ate.x; y = b.ate.y - 0.5; }
          else ({ x, y } = Personagens.boca(cao)); // na boca, conforme a direção
          itens.push({ y: y + 0.6, f: () => ponto(ctx, x, y, escala, '#d8e04a', 2) });
        }
      }
      if (c.gato) {
        for (const g of [c.gato, c.solto]) {
          const quadro = Personagens.quadro('gato', g.direcao, g.andando ? 'andar' : 'parado', Math.floor(c.t * (g.andando ? 7 : 1.5)));
          itens.push({ y: g.y, f: () => Personagens.desenhar(ctx, quadro, g.cores, g.x, g.y, escala, g.bote || 0) });
        }
      }
    }
    itens.sort((a, b) => a.y - b.y).forEach((i) => i.f());
  }

  /** Guia do cão: da mão da pessoa até a coleira, com uma leve barriga. */
  function guia(ctx, pessoa, cao, escala) {
    const { x: ax, y: ay } = Personagens.mao(pessoa);
    const { x: bx, y: by } = Personagens.boca(cao);
    for (let k = 0; k <= 1; k += 0.1) {
      ponto(ctx, ax + (bx - ax) * k, ay + (by - ay) * k + Math.sin(k * Math.PI) * 0.8, escala, '#5a3a26', 0.5);
    }
  }

  return Object.freeze({ criar, atualizar, desenhar });
})();

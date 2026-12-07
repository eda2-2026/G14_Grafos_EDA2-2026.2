/** Ciclistas decorativos nas ruas livres; pedalada sincronizada à distância. */
const Ciclistas = (() => {
  const ROUPAS = ['#c45450', '#4b82b7', '#e0ae45', '#669b68', '#9370b0', '#e98244'];
  const PELES = ['#efc7a3', '#d7a079', '#a66d4b', '#754a35'];
  const BIKES = ['#4f99a4', '#cb6559', '#e2b44c', '#8171a3', '#71965c', '#d6d6bb'];
  const sprites = new Map();
  const centro = (mapa, v) => ({ x: mapa.colunaDe(v) * 16 + 8, y: mapa.linhaDe(v) * 16 + 8 });
  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const unitario = (a, b) => { const d = distancia(a, b); return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; };

  function trajeto(mapa, caminho) {
    const centros = caminho.map((v) => centro(mapa, v));
    const cantos = centros.map((p, i) => {
      const antes = i ? unitario(centros[i - 1], p) : null;
      const depois = i + 1 < centros.length ? unitario(p, centros[i + 1]) : null;
      const curva = antes && depois && (antes.x !== depois.x || antes.y !== depois.y);
      const dx = curva ? antes.x + depois.x : (antes || depois).x;
      const dy = curva ? antes.y + depois.y : (antes || depois).y;
      return { x: p.x - dy * 2, y: p.y + dx * 2 };
    });
    const pontos = [cantos[0]];
    for (let i = 1; i + 1 < cantos.length; i++) {
      const p = cantos[i], a = cantos[i - 1], b = cantos[i + 1];
      const entrada = unitario(a, p), saida = unitario(p, b);
      if (entrada.x === saida.x && entrada.y === saida.y) { pontos.push(p); continue; }
      const raio = Math.min(2, distancia(a, p) / 3, distancia(p, b) / 3);
      const inicio = { x: p.x - entrada.x * raio, y: p.y - entrada.y * raio };
      const fim = { x: p.x + saida.x * raio, y: p.y + saida.y * raio };
      pontos.push(inicio);
      for (let j = 1; j <= 4; j++) {
        const t = j / 4, u = 1 - t;
        pontos.push({ x: u * u * inicio.x + 2 * u * t * p.x + t * t * fim.x,
          y: u * u * inicio.y + 2 * u * t * p.y + t * t * fim.y });
      }
    }
    pontos.push(cantos[cantos.length - 1]);
    return pontos;
  }

  function planejar(c, origem, mapa, grafo) {
    const fila = [origem], pais = new Map([[origem, null]]), distancias = new Map([[origem, 0]]);
    for (let i = 0; i < fila.length; i++) for (const v of grafo.vizinhos(fila[i])) {
      if (pais.has(v)) continue;
      pais.set(v, fila[i]); distancias.set(v, distancias.get(fila[i]) + 1); fila.push(v);
    }
    const distantes = fila.filter((v) => distancias.get(v) >= 4);
    const destinos = distantes.length ? distantes : fila.slice(1);
    if (!destinos.length) { c.rota = []; c.caminho = [origem]; return; }
    c.destino = destinos[Math.floor(c.rnd() * destinos.length)];
    c.caminho = [];
    for (let v = c.destino; v !== null; v = pais.get(v)) c.caminho.push(v);
    c.caminho.reverse();
    const pontos = trajeto(mapa, c.caminho);
    // Inclui a posição atual para trocar de destino sem saltos.
    c.rota = [{ x: c.x, y: c.y }, ...pontos].filter((p, i, lista) => !i || distancia(p, lista[i - 1]) > 0.001);
    c.trecho = 1;
  }

  function criar(mapa, grafo, semente = 1) {
    const vertices = [...grafo.adj.keys()].filter((v) => grafo.vizinhos(v).length);
    const quantidade = Math.min(10, Math.ceil(vertices.length / 40));
    const ciclistas = [];
    for (let i = 0; i < quantidade; i++) {
      const rnd = Cidade.aleatorio(semente + i * 977 + 739);
      const origem = vertices[Math.floor((i + rnd()) * vertices.length / quantidade)];
      const c = { ...centro(mapa, origem), rnd, vel: 7 + rnd() * 4, pedal: rnd(), direcao: 'direita',
        variante: i % ROUPAS.length, pele: PELES[Math.floor(rnd() * PELES.length)], rota: [], caminho: [] };
      planejar(c, origem, mapa, grafo);
      if (c.rota.length > 2) {
        c.x = c.rota[1].x; c.y = c.rota[1].y; c.trecho = 2;
        const proximo = c.rota[c.trecho];
        c.direcao = Personagens.direcao(proximo.x - c.x, proximo.y - c.y);
      }
      ciclistas.push(c);
    }
    return ciclistas;
  }

  function ajustar(ciclistas, mapa, grafo) {
    const vertices = [...grafo.adj.keys()].filter((v) => grafo.vizinhos(v).length);
    for (let i = ciclistas.length - 1; i >= 0; i--) {
      const c = ciclistas[i];
      if (c.caminho.every((v) => grafo.temVertice(v)) && c.rota.length) continue;
      if (!vertices.length) { ciclistas.splice(i, 1); continue; }
      let origem = mapa.id(Math.floor(c.y / 16), Math.floor(c.x / 16));
      if (!grafo.vizinhos(origem).length) {
        origem = vertices.reduce((melhor, v) => distancia(c, centro(mapa, v)) < distancia(c, centro(mapa, melhor)) ? v : melhor);
        Object.assign(c, centro(mapa, origem));
      }
      planejar(c, origem, mapa, grafo);
    }
  }

  function atualizar(ciclistas, mapa, grafo, dt) {
    for (const c of ciclistas) {
      let restante = c.vel * Math.max(0, Math.min(dt, 0.1));
      while (restante > 0.0001) {
        if (c.trecho >= c.rota.length || !c.rota.length) planejar(c, c.destino, mapa, grafo);
        const alvo = c.rota[c.trecho];
        if (!alvo) break;
        const d = distancia(c, alvo);
        if (d < 0.001) { c.trecho++; continue; }
        const passo = Math.min(restante, d), dx = (alvo.x - c.x) / d, dy = (alvo.y - c.y) / d;
        c.x += dx * passo; c.y += dy * passo;
        c.direcao = Personagens.direcao(dx, dy, c.direcao);
        c.pedal = (c.pedal + passo / 6) % 1;
        restante -= passo;
        if (passo === d) c.trecho++;
      }
    }
  }

  function sprite(c) {
    const fase = Math.floor(c.pedal * 4) % 4;
    const chave = `${c.variante}:${c.pele}:${c.direcao}:${fase}`;
    if (sprites.has(chave)) return sprites.get(chave);
    const cv = document.createElement('canvas'); cv.width = 22; cv.height = 24;
    const g = cv.getContext('2d'), v = Personagens.vetor(c.direcao);
    const tinta = '#303341', aro = '#c2c6b4';
    const pixel = (x, y, cor) => { g.fillStyle = cor; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const bloco = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const linha = (a, b, cor) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
      for (let i = 0; i <= n; i++) pixel(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, cor);
    };
    const tras = { x: 11 - v.x * 5, y: 17 - v.y * 3 };
    const frente = { x: 11 + v.x * 5, y: 17 + v.y * 3 };
    const banco = { x: 11 - v.x, y: 13 - v.y };
    const pedal = { x: 11, y: 16 }, guidao = { x: frente.x - v.x, y: frente.y - 5 };
    const raioX = Math.abs(v.x) > 0.5 ? 2 : 1;
    for (const roda of [tras, frente]) {
      for (let y = -2; y <= 2; y++) for (let x = -raioX; x <= raioX; x++) {
        const raio = x * x / (raioX * raioX) + y * y / 4;
        if (raio <= 1.45) pixel(roda.x + x, roda.y + y, raio >= 0.55 ? tinta : aro);
      }
      linha({ x: roda.x - (fase % 2 ? 0 : raioX), y: roda.y - (fase % 2 ? 1 : 0) },
        { x: roda.x + (fase % 2 ? 0 : raioX), y: roda.y + (fase % 2 ? 1 : 0) }, tinta);
    }
    const corBike = BIKES[c.variante];
    linha(tras, banco, corBike); linha(banco, pedal, corBike); linha(pedal, tras, corBike);
    linha(pedal, guidao, corBike); linha(banco, guidao, corBike); linha(guidao, frente, tinta);
    bloco(banco.x - 1, banco.y - 1, 3, 1, tinta); bloco(guidao.x - 1, guidao.y, 3, 1, tinta);
    const ombro = { x: banco.x + v.x * 2, y: banco.y - 5 };
    const cabeca = { x: ombro.x + v.x, y: ombro.y - 3 };
    for (const lado of [-1, 1]) {
      const angulo = fase * Math.PI / 2;
      const pe = { x: pedal.x + Math.cos(angulo) * lado * 1.5, y: pedal.y + Math.sin(angulo) * lado };
      const joelho = { x: banco.x + v.x * 2 + Math.cos(angulo) * lado, y: banco.y + 1 };
      linha(banco, joelho, '#434451'); linha(joelho, pe, '#434451'); bloco(pe.x, pe.y, 2, 1, tinta);
    }
    linha(banco, ombro, tinta); bloco(ombro.x - 1, ombro.y, 3, 4, ROUPAS[c.variante]);
    linha({ x: ombro.x + v.x, y: ombro.y + 1 }, { x: guidao.x, y: guidao.y - 1 }, c.pele);
    bloco(cabeca.x - 1, cabeca.y, 3, 3, c.pele);
    if (v.y < -0.5) bloco(cabeca.x - 1, cabeca.y + 1, 3, 2, '#514237');
    if (Math.abs(v.x) > 0.5) pixel(cabeca.x + Math.sign(v.x) * 2, cabeca.y + 1, c.pele);
    bloco(cabeca.x - 2, cabeca.y - 1, 5, 2, tinta); bloco(cabeca.x - 1, cabeca.y - 1, 3, 1, '#f0d46b');
    if (Math.abs(v.x) < 0.5) {
      // Frente e costas mostram os dois braços e a largura do guidão.
      bloco(ombro.x - 2, ombro.y, 5, 3, ROUPAS[c.variante]);
      bloco(guidao.x - 3, guidao.y, 7, 1, tinta);
      for (const lado of [-1, 1]) linha({ x: ombro.x + lado * 2, y: ombro.y + 1 },
        { x: guidao.x + lado * 3, y: guidao.y - 1 }, c.pele);
    }
    if (sprites.size >= 512) sprites.delete(sprites.keys().next().value);
    sprites.set(chave, cv);
    return cv;
  }

  const REDUCAO = 0.45; // cavaleiro com a mesma altura dos pedestres (Personagens.REDUCAO = 0.6)

  function desenhar(ctx, ciclistas, escala) {
    for (const c of [...ciclistas].sort((a, b) => a.y - b.y)) {
      // Ciclista menor que os carros: sprite reduzido (REDUCAO) em relação ao pixel da arte.
      const imagem = sprite(c), pixel = escala / 2 * REDUCAO;
      ctx.fillStyle = 'rgba(36, 34, 50, 0.25)';
      ctx.fillRect(Math.round((c.x - 1) * escala), Math.round(c.y * escala), 2 * escala, escala / 2 * REDUCAO);
      ctx.drawImage(imagem, Math.round(c.x * escala - 11 * pixel), Math.round(c.y * escala - 19 * pixel),
        imagem.width * pixel, imagem.height * pixel);
    }
  }

  return Object.freeze({ criar, ajustar, atualizar, desenhar });
})();

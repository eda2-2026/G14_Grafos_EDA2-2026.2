/** Monumentos originais em pixel art: uma quadra, com edifício e adro próprios. */
const Historicos = (() => {
  const C = {
    contorno: '#514b49', pedra: '#c2b99c', luz: '#e4d9b9', sombra: '#998e77',
    junta: '#a99e84', fundo: '#48474a', telha: '#606775', telhaLuz: '#818798',
    telhaSombra: '#454c5a', piso: '#aaa18e', pisoLuz: '#c7bdab', pisoJunta: '#938c7e',
    porta: '#6d5145', portaLuz: '#93715a', ferro: '#555452',
  };

  function desenhar(g, x, y, W, H, tipo, semente) {
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    const ret = (x, y, w, h, cor) => {
      g.fillStyle = cor;
      g.fillRect(x, y, w, h);
    };
    const rnd = Cidade.aleatorio(semente);
    adro(ret, W, H, rnd);
    if (tipo === 'catedral') catedral(ret, W, H);
    else teatro(ret, W, H);
    jardins(ret, W, H);
    g.restore();
    return tipo === 'catedral' ? 36 : 24;
  }

  function alvenaria(ret, x, y, w, h, base = C.pedra) {
    ret(x, y, w, h, base);
    for (let dy = 2; dy < h; dy += 3) {
      ret(x, y + dy, w, 0.5, C.junta);
      for (let dx = (dy % 2) * 3 + 1; dx < w; dx += 6) {
        ret(x + dx, y + dy - 2, 0.5, 2, C.junta);
        ret(x + dx + 0.5, y + dy - 1.5, Math.min(2, w - dx - 0.5), 0.5, C.luz);
      }
    }
    ret(x, y, 1, h, C.luz);
    ret(x + w - 1.5, y, 1.5, h, C.sombra);
    ret(x, y + h - 1, w, 1, C.contorno);
  }

  /** Arco ogival em degraus, com moldura de pedra e vitrais opcionais. */
  function arco(ret, x, y, w, h, vitral = false, porta = false, redondo = false) {
    for (let dy = 0; dy < h; dy += 0.5) {
      const recuo = redondo && dy < w / 2
        ? Math.ceil((w / 2 - Math.sqrt((w / 2) ** 2 - (dy - w / 2) ** 2)) * 2) / 2
        : redondo ? 0 : Math.max(0, Math.ceil((w / 2 - dy * 0.65) * 2) / 2);
      const largura = w - recuo * 2;
      if (largura <= 0) continue;
      ret(x + recuo, y + dy, largura, 0.5, C.luz);
      if (largura <= 2 || dy < 2) continue;
      ret(x + recuo + 1, y + dy, largura - 2, 0.5, porta ? C.porta : C.fundo);
      if (vitral && dy > 3 && dy < h - 1) {
        for (let dx = recuo + 1.5; dx < w - recuo - 1; dx++) {
          const cores = ['#7d94a7', '#b26d77', '#c5aa66', '#71958e'];
          ret(x + dx, y + dy, 0.5, 0.5, cores[(Math.floor(dx) + Math.floor(dy / 2)) % cores.length]);
        }
      }
    }
    ret(x + w / 2 - 0.25, y + 3, 0.5, h - 3, porta ? C.portaLuz : C.pedra);
    ret(x, y + h, w, 1, C.sombra);
    if (porta) {
      for (let dx = 2; dx < w - 1; dx += 2) ret(x + dx, y + h / 2, 0.5, h / 2, C.portaLuz);
      ret(x + w / 2 - 1, y + h - 4, 0.5, 0.5, '#d7b76b');
    }
  }

  function fleche(ret, cx, y, largura, altura) {
    for (let dy = 0; dy < altura; dy += 0.5) {
      const r = Math.floor(dy / altura * largura) / 2;
      ret(cx - r, y + dy, r, 0.5, C.telhaLuz);
      ret(cx, y + dy, r + 0.5, 0.5, C.telhaSombra);
    }
    ret(cx - 0.5, y - 3, 1, 4, C.ferro);
    ret(cx - 1.5, y - 2, 3, 0.5, C.ferro);
  }

  /** Polígono rasterizado: planos inclinados sem suavização nas diagonais. */
  function plano(ret, pontos, cor) {
    const minY = Math.min(...pontos.map((p) => p[1]));
    const maxY = Math.max(...pontos.map((p) => p[1]));
    for (let y = minY; y < maxY; y += 0.5) {
      const cortes = [];
      pontos.forEach(([ax, ay], i) => {
        const [bx, by] = pontos[(i + 1) % pontos.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) cortes.push(ax + (y - ay) / (by - ay) * (bx - ax));
      });
      cortes.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cortes.length; i += 2) {
        const x = Math.round(cortes[i] * 2) / 2;
        ret(x, y, Math.round((cortes[i + 1] - x) * 2) / 2, 0.5, cor);
      }
    }
  }

  function cornija(ret, x, y, w) {
    ret(x - 0.5, y, w + 1, 0.5, C.luz);
    ret(x, y + 0.5, w, 1, C.sombra);
    for (let dx = 1; dx < w - 1; dx += 2) {
      ret(x + dx, y + 1, 0.5, 1, C.luz);
      ret(x + dx + 0.5, y + 1.5, 0.5, 0.5, C.contorno);
    }
    ret(x - 0.5, y + 2, w + 1, 0.5, C.luz);
  }

  function estatua(ret, x, y, dourada = false) {
    const luz = dourada ? '#dfc178' : C.luz;
    const sombra = dourada ? '#927344' : C.sombra;
    ret(x + 0.5, y, 1, 1, luz);
    ret(x, y + 1, 2, 1, luz);
    ret(x + 0.5, y + 2, 1.5, 2.5, sombra);
    ret(x + 0.5, y + 2, 0.5, 2, luz);
    ret(x - 0.5, y + 4.5, 3, 1, C.pedra);
  }

  function cupula(ret, cx, base, rx, altura) {
    // Tambor, calota curva, nervuras meridianas e anéis de cobre.
    ret(cx - rx + 1, base - 2, rx * 2 - 2, 5, C.sombra);
    for (let dx = -rx + 2; dx < rx - 1; dx += 3) {
      ret(cx + dx, base, 1, 2, C.fundo);
      ret(cx + dx - 0.5, base, 0.5, 2, C.luz);
    }
    for (let dy = 0; dy <= altura; dy += 0.5) {
      const curva = Math.sqrt(Math.max(0, 1 - (1 - dy / altura) ** 2));
      const raio = Math.round(rx * curva * 2) / 2;
      for (let dx = -raio; dx <= raio; dx += 0.5) {
        const longitude = raio ? dx / raio : 0;
        const nervura = Math.abs(longitude) < 0.035 || Math.abs(Math.abs(longitude) - 0.55) < 0.035;
        const anel = Math.abs(dy - altura * 0.4) < 0.3 || Math.abs(dy - altura * 0.8) < 0.3;
        const cor = Math.abs(longitude) > 0.95 ? '#344e50' : nervura ? '#a5b69a'
          : anel ? '#3d6462' : longitude < -0.2 ? '#7b9e90' : longitude < 0.4 ? '#5c857d' : '#3d6563';
        ret(cx + dx, base - altura + dy, 0.5, 0.5, cor);
      }
    }
    ret(cx - rx, base + 0.5, rx * 2, 0.5, '#b7b48b');
    ret(cx - 1.5, base - altura - 2, 3, 2, '#aa9056');
    ret(cx - 0.5, base - altura - 5, 1, 3, '#dec27e');
    ret(cx - 1, base - altura - 4, 2, 0.5, '#f1dba3');
  }

  function adro(ret, W, H, rnd) {
    ret(0, 0, W, H, C.piso);
    for (let y = 0; y < H; y += 4) {
      ret(0, y, W, 0.5, C.pisoJunta);
      for (let x = y % 8 ? 0 : 3; x < W; x += 6) {
        ret(x, y, 0.5, 4, C.pisoJunta);
        if (rnd() < 0.6) ret(x + 1, y + 1, Math.min(3, W - x - 1), 0.5, C.pisoLuz);
      }
    }
    // Mureta e grade, com abertura em frente ao portal.
    for (const y of [1, H - 4]) {
      for (let x = 1; x < W - 1; x += 2) {
        if (y > H / 2 && Math.abs(x - W / 2) < 6) continue;
        ret(x, y, 0.5, 3, C.ferro);
        ret(x, y + 1, 1.5, 0.5, C.ferro);
      }
      for (let x = 1; x < W - 1; x += 10) {
        if (y > H / 2 && Math.abs(x - W / 2) < 6) continue;
        ret(x, y - 1, 2, 5, C.sombra);
        ret(x - 0.5, y - 1, 3, 1, C.luz);
      }
    }
  }

  function catedral(ret, W, H) {
    const cx = W / 2;
    const frente = H - 18;
    const largura = W - 10;
    const esquerda = 5;
    const torre = Math.max(9, Math.floor(largura * 0.25));
    const alturaTorre = Math.max(44, Math.min(76, Math.round(H * 0.63)));
    const topo = frente - alturaTorre;
    const fachadaH = Math.max(39, Math.round(alturaTorre * 0.72));
    const nave = largura - torre * 2;
    const nx = esquerda + torre;
    const telhadoY = 8;
    const telhadoH = Math.max(12, frente - fachadaH + 4 - telhadoY);

    // Nave comprida ao fundo, telhado de ardósia em duas águas e contrafortes.
    alvenaria(ret, esquerda + 3, telhadoY + 7, largura - 6, frente - telhadoY - 7);
    ret(nx - 1, telhadoY, nave + 2, telhadoH, C.telhaSombra);
    for (let dx = 0; dx < nave + 2; dx += 0.5) {
      const recuo = Math.ceil(Math.abs(dx - (nave + 2) / 2) * 0.7);
      ret(nx - 1 + dx, telhadoY + recuo, 0.5, telhadoH - recuo,
        dx < (nave + 2) / 2 ? C.telha : C.telhaSombra);
    }
    for (let yy = telhadoY + 8; yy < telhadoY + telhadoH; yy += 4) {
      ret(nx, yy, nave / 2, 0.5, C.telhaLuz);
      for (let xx = nx + 1; xx < cx; xx += 2) ret(xx + (yy % 8 ? 0.5 : 0), yy - 2, 0.5, 2, '#515b6c');
    }
    ret(cx - 0.5, telhadoY, 1, telhadoH, C.telhaLuz);
    for (let yy = telhadoY + 12; yy < topo + 20; yy += 9) {
      for (const xx of [esquerda + 1, W - esquerda - 4]) {
        ret(xx, yy, 3, 5, C.sombra);
        ret(xx, yy, 3, 1, C.luz);
        arco(ret, xx + 0.5, yy + 2, 2, 5, true);
      }
    }
    fleche(ret, cx, Math.max(6, topo - 5), 5, 15);

    // Fachada central, frontão e rosácea com raios de pedra.
    alvenaria(ret, nx, frente - fachadaH, nave, fachadaH);
    for (let dy = 0; dy < 7; dy += 0.5) {
      const metade = dy / 7 * nave / 2;
      ret(cx - metade, frente - fachadaH - 7 + dy, metade * 2, 0.5, C.pedra);
      ret(cx - metade, frente - fachadaH - 7 + dy, 1, 0.5, C.luz);
      ret(cx + metade - 0.5, frente - fachadaH - 7 + dy, 0.5, 0.5, C.luz);
    }
    const ry = frente - fachadaH + 8;
    const raio = Math.min(5.5, nave / 2 - 1);
    for (let yy = -raio; yy <= raio; yy += 0.5) {
      for (let xx = -raio; xx <= raio; xx += 0.5) {
        const d = Math.hypot(xx, yy);
        if (d > raio) continue;
        const angulo = Math.atan2(yy, xx);
        const rendilhado = Math.abs(Math.sin(angulo * 6)) < 0.19 || Math.abs(d - raio * 0.55) < 0.4;
        const cor = d > raio - 1 || rendilhado ? C.luz
          : ['#79939f', '#a17a94', '#b5a377'][(Math.floor((angulo + Math.PI) * 3) + 1) % 3];
        ret(cx + xx, ry + yy, 0.5, 0.5, cor);
      }
    }
    // Galeria de esculturas sob a rosácea, arquivoltas e colunelos do portal.
    const galeriaY = ry + raio + 2;
    cornija(ret, nx, galeriaY, nave);
    for (let xx = nx + 1; xx < nx + nave - 2; xx += 3) {
      arco(ret, xx, galeriaY + 3, 2.5, 6);
      estatua(ret, xx + 0.25, galeriaY + 4);
    }
    cornija(ret, nx, galeriaY + 9, nave);
    const portalY = galeriaY + 12;
    const portalH = frente - portalY - 1;
    arco(ret, cx - 5.5, portalY, 11, portalH);
    arco(ret, cx - 4, portalY + 2, 8, portalH - 2, false, true);
    for (const xx of [cx - 6, cx + 5.5]) {
      ret(xx, frente - portalH + 5, 0.5, portalH - 5, C.luz);
    }

    // Torres góticas simétricas: campanários, colunelos, pináculos e vitrais.
    for (const tx of [esquerda, W - esquerda - torre]) {
      alvenaria(ret, tx, topo, torre, alturaTorre);
      ret(tx - 0.5, topo, torre + 1, 1.5, C.luz);
      ret(tx, topo + 3, torre, 1, C.sombra);
      const sinoH = Math.max(10, Math.floor(alturaTorre * 0.27));
      for (const dx of [2, torre - 4]) {
        arco(ret, tx + dx, topo + 6, 2.5, sinoH);
        for (let yy = topo + 11; yy < topo + 5 + sinoH; yy += 2) ret(tx + dx + 1, yy, 1, 0.5, '#7c7669');
      }
      cornija(ret, tx, topo + sinoH + 7, torre);
      const vitralY = topo + sinoH + 12;
      arco(ret, tx + torre / 2 - 2.5, vitralY, 5, Math.max(8, frente - vitralY - 18), true);
      cornija(ret, tx, frente - 17, torre);
      arco(ret, tx + torre / 2 - 2.5, frente - 12, 5, 11, false, true);
      for (const dx of [0, torre - 2]) {
        ret(tx + dx, topo + 3, 1.5, alturaTorre - 4, C.luz);
        ret(tx + dx + 1, topo + 3, 0.5, alturaTorre - 4, C.sombra);
        for (let yy = topo + 9; yy < frente - 4; yy += 9) {
          ret(tx + dx - 0.5, yy, 2.5, 1, C.luz);
          ret(tx + dx + 0.5, yy + 1, 1.5, 0.5, C.contorno);
        }
        fleche(ret, tx + dx + 0.5, topo - 4, 2, 4);
      }
      for (let dx = 2; dx < torre - 1; dx += 2) ret(tx + dx, topo - 1.5, 1, 1.5, C.luz);
      ret(tx - 1, frente - 1, torre + 2, 2, C.sombra);
    }
    // Degraus e caminho central até a rua.
    for (let i = 0; i < 3; i++) {
      ret(cx - 6 - i, frente + 1 + i * 1.5, 12 + i * 2, 1, C.luz);
      ret(cx - 6 - i, frente + 2 + i * 1.5, 12 + i * 2, 0.5, C.sombra);
    }
    ret(cx - 4, frente + 6, 8, H - frente - 6, C.pisoLuz);
    for (let yy = frente + 8; yy < H; yy += 4) ret(cx - 4, yy, 8, 0.5, C.pisoJunta);
  }

  function teatro(ret, W, H) {
    const x = 5;
    const w = W - 10;
    const frente = H - 19;
    const fachadaH = Math.max(34, Math.min(43, Math.round(H * 0.36)));
    const topo = frente - fachadaH;
    const cx = W / 2;
    // Mansarda de quatro águas: faces inclinadas, espigões e cúpula nervurada.
    alvenaria(ret, x + 1, 10, w - 2, frente - 10, '#bdac8d');
    const fundoY = 10;
    const quebraY = Math.max(15, topo - 9);
    plano(ret, [[x - 1, fundoY + 7], [x + 6, fundoY], [cx, fundoY + 3], [cx, quebraY], [x - 1, topo + 2]], '#74948a');
    plano(ret, [[cx, fundoY + 3], [x + w - 6, fundoY], [x + w + 1, fundoY + 7], [x + w + 1, topo + 2], [cx, quebraY]], '#3e6563');
    plano(ret, [[x - 1, topo + 2], [cx, quebraY], [x + w + 1, topo + 2]], '#527b74');
    for (let yy = fundoY + 8; yy < topo - 4; yy += 3) {
      ret(x + 1, yy, cx - x - 1, 0.5, '#8caa98');
      ret(cx + 0.5, yy + 0.5, w / 2 - 1, 0.5, '#355754');
      for (let xx = x + 3; xx < x + w - 1; xx += 4) ret(xx + (yy % 2) * 0.5, yy - 2, 0.5, 2, '#527970');
    }
    ret(cx - 0.5, fundoY + 3, 1, Math.max(1, quebraY - fundoY - 3), '#b5baa0');
    if (topo - fundoY > 30) {
      for (const xx of [x + 3, x + w - 8]) {
        const yy = fundoY + 14;
        ret(xx, yy + 2, 5, 7, C.sombra);
        plano(ret, [[xx - 1, yy + 3], [xx + 2.5, yy - 1], [xx + 6, yy + 3]], '#3c5558');
        arco(ret, xx + 1, yy + 3, 3, 5, false, false, true);
        ret(xx + 1.5, yy + 5, 2, 0.5, '#9aada2');
        ret(xx - 0.5, yy + 9, 6, 1, C.luz);
      }
    }
    const baseCupula = topo - 5;
    const alturaCupula = Math.max(10, Math.min(24, (topo - fundoY) * 0.7));
    cupula(ret, cx, baseCupula, Math.min(14, w * 0.32), alturaCupula);
    for (const xx of [x + 4, x + w - 4]) {
      cupula(ret, xx, topo - 1, 3.5, 6);
      estatua(ret, xx - 0.5, topo - 13, true);
    }

    // Fachada neoclássica, pilastras, portas arqueadas e bandeiras de veludo.
    alvenaria(ret, x, topo, w, fachadaH, '#cdbb9c');
    ret(x - 1, topo, w + 2, 2, C.luz);
    ret(x, topo + 2, w, 1, C.sombra);
    for (const px of [x + 2, x + w - 5]) {
      arco(ret, px, topo + 5, 3, 9, false, false, true);
      ret(px, frente - 13, 3, 8, '#954e52');
      ret(px + 1, frente - 13, 0.5, 7, '#c37a70');
      ret(px, frente - 6, 3, 1, '#d0ad66');
    }
    for (const px of [cx - 6.5, cx - 1.5, cx + 3.5]) {
      arco(ret, px, topo + 5, 3.5, 9, false, false, true);
      ret(px + 0.5, topo + 9, 2.5, 0.5, '#819a97');
      ret(px + 0.5, topo + 12.5, 2.5, 1, '#954e52');
    }
    cornija(ret, x, topo + 15, w);
    // Sacada de ferro corrida, apoiada em mísulas esculpidas.
    ret(cx - 8, topo + 13.5, 16, 0.5, C.ferro);
    for (let xx = cx - 8; xx <= cx + 8; xx += 1.5) {
      ret(xx, topo + 12, 0.5, 2, C.ferro);
      ret(xx + 0.5, topo + 12.5, 0.5, 0.5, '#a78e61');
    }
    ret(cx - 8, topo + 18, 16, 2.5, '#a68c5f');
    const letras = { T: ['111', '010', '010', '010', '010'], E: ['111', '100', '110', '100', '111'],
      A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'], O: ['111', '101', '101', '101', '111'] };
    [...'TEATRO'].forEach((letra, i) => letras[letra].forEach((linha, yy) => [...linha].forEach((p, xx) => {
      if (p === '1') ret(cx - 5.75 + i * 2 + xx * 0.5, topo + 18 + yy * 0.5, 0.5, 0.5, '#f0dfb0');
    })));
    for (const px of [cx - 8, cx - 2.25, cx + 3.5]) {
      arco(ret, px - 0.5, frente - 13, 5.5, 12, false, false, true);
      arco(ret, px, frente - 12, 4.5, 11, false, true, true);
      ret(px - 0.5, frente - 13, 5.5, 0.5, C.luz);
      ret(px + 1.75, frente - 14, 1, 1.5, '#ded1ae');
    }
    // Pilastras menores entre as portas e baixos-relevos nos painéis laterais.
    for (const xx of [cx - 3, cx + 2.75]) {
      ret(xx, frente - 11, 0.5, 10, C.luz);
      ret(xx - 0.5, frente - 2, 1.5, 1, C.pedra);
    }
    for (const xx of [x + 2, x + w - 4]) estatua(ret, xx, topo + 17);
    for (const px of [x + 6, x + w - 8]) {
      ret(px - 0.5, topo + 4, 3, 1, C.luz);
      ret(px, topo + 5, 2, fachadaH - 8, C.luz);
      ret(px + 1.5, topo + 5, 0.5, fachadaH - 8, C.sombra);
      ret(px + 0.5, topo + 6, 0.5, fachadaH - 10, '#f3e2bd');
      ret(px - 1, topo + 4, 4, 1, '#dccba5');
      ret(px - 1, topo + 5, 0.5, 1.5, C.sombra);
      ret(px + 2, topo + 5, 0.5, 1.5, C.sombra);
      ret(px - 1, frente - 3, 4, 2, C.luz);
    }
    for (let dy = 0; dy < 8; dy += 0.5) {
      const meia = dy / 8 * (w / 2 + 1);
      ret(cx - meia, topo - 8 + dy, meia * 2, 0.5, C.pedra);
      ret(cx - meia, topo - 8 + dy, 1, 0.5, C.luz);
      ret(cx + meia - 1, topo - 8 + dy, 1, 0.5, C.luz);
    }
    cornija(ret, x - 1, topo + 1, w + 2);
    for (const xx of [x + 1, x + w - 3]) estatua(ret, xx, topo - 5, true);
    // Máscaras de comédia e tragédia no tímpano.
    for (const [dx, triste] of [[-3, false], [1, true]]) {
      ret(cx + dx, topo - 4, 2.5, 3, C.luz);
      ret(cx + dx + 0.5, topo - 3.5, 0.5, 0.5, C.contorno);
      ret(cx + dx + 1.5, topo - 3.5, 0.5, 0.5, C.contorno);
      ret(cx + dx + 0.5, topo - (triste ? 2 : 1.5), 1.5, 0.5, C.sombra);
    }
    for (let i = 0; i < 4; i++) {
      ret(x - 1 - i * 0.5, frente + i * 1.5, w + 2 + i, 1, C.luz);
      ret(x - 1 - i * 0.5, frente + i * 1.5 + 1, w + 2 + i, 0.5, C.sombra);
    }
    // Cartazes protegidos por pequenas molduras de bronze.
    for (const px of [6, W - 10]) {
      ret(px, H - 11, 4, 5, '#8e7752');
      ret(px + 0.5, H - 10.5, 3, 3.5, '#e4d3ac');
      ret(px + 1, H - 10, 2, 1, '#954e52');
      ret(px + 1, H - 8, 2, 0.5, C.sombra);
    }
  }

  function jardins(ret, W, H) {
    for (const x of [1, W - 4]) {
      for (let y = 12; y < H - 18; y += 10) {
        ret(x, y, 3, 6, C.sombra);
        ret(x + 0.5, y + 0.5, 2, 5, '#55642e');
        for (let dy = 1; dy < 5; dy++) ret(x + 0.5, y + dy, 1, 0.5, '#879b5c');
      }
    }
    for (const x of [6, W - 10]) {
      ret(x, H - 15, 4, 2, '#55642e');
      ret(x + 0.5, H - 15.5, 3, 1, '#6b7b3a');
      ret(x + 1, H - 15, 0.5, 0.5, '#d5ba8a');
    }
    for (const x of [W / 2 - 8, W / 2 + 7]) {
      ret(x, H - 12, 0.5, 5, C.ferro);
      ret(x - 0.5, H - 13, 1.5, 2, C.ferro);
      ret(x, H - 12.5, 0.5, 1, '#e1c87f');
      ret(x - 0.5, H - 7, 1.5, 0.5, C.ferro);
    }
  }

  return Object.freeze({ desenhar });
})();

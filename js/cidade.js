/** Configuração e geometria da cidade, independentes de canvas e de DOM. */
const Cidade = (() => {
  const CONFIG = Object.freeze({ linhas: 27, colunas: 35, tile: 32, escala: 2 });
  const PADRAO = Object.freeze({
    larguras: Object.freeze([4, 3, 4, 3, 4, 3, 4]),
    alturas: Object.freeze([5, 8, 10]),
  });

  /** Hash estável: editar uma célula não sorteia novamente os demais prédios. */
  function sorteio(semente, a, b = 0) {
    let h = Math.imul(semente ^ 0x9e3779b9, 0x85ebca6b)
      ^ Math.imul(a + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(b + 0x27d4eb2f, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  function aleatorio(semente) {
    let indice = 0;
    return () => sorteio(semente, indice++);
  }

  function eixos(tamanho, intervalos) {
    const ruas = new Set([0, tamanho - 1]);
    let posicao = 0;
    let i = 0;
    while (posicao < tamanho - 1) {
      posicao += Math.max(1, Math.floor(intervalos[i++ % intervalos.length])) + 1;
      if (posicao < tamanho) ruas.add(posicao);
    }
    return ruas;
  }

  /** A largura/altura dos quarteirões pode variar sem alterar o renderizador. */
  function criarLayout(linhas, colunas, padrao = PADRAO) {
    return {
      horizontais: eixos(linhas, padrao.alturas),
      verticais: eixos(colunas, padrao.larguras),
    };
  }

  /** Reserva uma ou duas quadras inteiras, antes de sortear os becos. */
  function escolherHistoricos(layout, aleatorio) {
    const hs = [...layout.horizontais].sort((a, b) => a - b);
    const vs = [...layout.verticais].sort((a, b) => a - b);
    const candidatas = [];
    for (let l = 1; l < hs.length; l++) {
      for (let c = 1; c < vs.length; c++) {
        const linhas = hs[l] - hs[l - 1] - 1;
        const colunas = vs[c] - vs[c - 1] - 1;
        if (linhas >= 5 && colunas >= 3) candidatas.push({
          linha: hs[l - 1] + 1, coluna: vs[c - 1] + 1, linhas, colunas,
          chave: aleatorio(),
        });
      }
    }
    candidatas.sort((a, b) => a.chave - b.chave);
    const quantidade = aleatorio() < 0.5 ? 1 : 2;
    return candidatas.slice(0, quantidade).map((quadra, i) => ({
      linha: quadra.linha, coluna: quadra.coluna,
      linhas: quadra.linhas, colunas: quadra.colunas,
      historico: i === 0 ? 'catedral' : 'teatro',
    }));
  }

  /**
   * Particiona somente células PREDIO em retângulos sem sobreposição.
   * Lotes estreitos e compridos acompanham os quarteirões e deixam becos livres.
   * Os ids usam coordenadas absolutas: detalhes de outros lotes permanecem estáveis.
   */
  function lotes(mapa, semente, tamanhoMaximo = { colunas: 3, linhas: 4 }) {
    const usados = new Set();
    const resultado = [];
    // Se o jogador abrir uma rua no monumento, a quadra volta a lotes comuns.
    // O desenho nunca cobre uma rua criada pela ferramenta de edição.
    for (const quadra of mapa.historicos || []) {
      const ids = [];
      for (let dl = 0; dl < quadra.linhas; dl++) {
        for (let dc = 0; dc < quadra.colunas; dc++) ids.push(mapa.id(quadra.linha + dl, quadra.coluna + dc));
      }
      if (!ids.every((id) => mapa.celulas[id] === PREDIO)) continue;
      ids.forEach((id) => usados.add(id));
      resultado.push({ ...quadra,
        semente: Math.floor(sorteio(semente, mapa.id(quadra.linha, quadra.coluna), 100) * 0xffffffff) });
    }
    const disponivel = (l, c) => mapa.dentro(l, c)
      && mapa.tipo(l, c) === PREDIO && !usados.has(mapa.id(l, c));
    for (let l = 0; l < mapa.linhas; l++) {
      for (let c = 0; c < mapa.colunas; c++) {
        if (!disponivel(l, c)) continue;
        const id = mapa.id(l, c);
        let largura = 1;
        while (largura < tamanhoMaximo.colunas && disponivel(l, c + largura)) largura++;
        // Quatro células viram dois prédios; três formam um único lote maior.
        if (largura === 3 && disponivel(l, c + 3)) largura = 2;
        let altura = 1;
        while (altura < tamanhoMaximo.linhas
          && Array.from({ length: largura }, (_, dc) => disponivel(l + altura, c + dc)).every(Boolean)) altura++;
        for (let dl = 0; dl < altura; dl++) {
          for (let dc = 0; dc < largura; dc++) usados.add(mapa.id(l + dl, c + dc));
        }
        resultado.push({ linha: l, coluna: c, linhas: altura, colunas: largura,
          semente: Math.floor(sorteio(semente, id, 100) * 0xffffffff) });
      }
    }
    return resultado;
  }

  return Object.freeze({ CONFIG, PADRAO, sorteio, aleatorio, criarLayout, escolherHistoricos, lotes });
})();

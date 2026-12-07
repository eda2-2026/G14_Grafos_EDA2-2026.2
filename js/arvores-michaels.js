/** Free 32x32 Pixel Art Trees v2. Recortes sem alterações. */
const MichaelsTrees = (() => {
  const imagens = new Map();
  const cache = new Map();
  let carregamento = null;
  let paleta = null;

  function carregar() {
    if (!carregamento) carregamento = Promise.all(Object.entries(MICHAELS_TREES_PIXELS).map(async ([chave, dados]) => {
      imagens.set(chave, await PixelsSprites.carregar(dados));
    }));
    return carregamento;
  }

  function sprite({ tipo = 'tree1', estacao = 'summer', variante = 0 } = {}) {
    const imagem = imagens.get(`${tipo}:${estacao}`);
    if (!imagem) throw new Error('Folha de árvores MichaelsGameLab indisponível.');
    const colunas = imagem.largura / 32;
    const quantidade = colunas * (imagem.altura / 32);
    variante = Math.abs(Math.floor(variante)) % quantidade;
    const chave = `${tipo}:${estacao}:${variante}`;
    if (cache.has(chave)) return cache.get(chave);
    const cv = PixelsSprites.recortar(imagem, variante % colunas * 32, Math.floor(variante / colunas) * 32, 32, 32);
    const g = cv.getContext('2d');
    const dados = g.getImageData(0, 0, 32, 24).data;
    let primeira = 32, ultima = 0;
    for (let i = 0; i < dados.length; i += 4) if (dados[i + 3] >= 200) {
      primeira = Math.min(primeira, (i / 4) % 32);
      ultima = Math.max(ultima, (i / 4) % 32);
    }
    cv.limitesCopa = [primeira, ultima];
    cv.michaels = { tipo, estacao, variante };
    cache.set(chave, cv);
    return cv;
  }

  function coresVegetacao() {
    if (!paleta) {
      const cores = new Set();
      for (const imagem of imagens.values()) {
        for (const cor of PixelsSprites.cores(imagem)) cores.add(cor);
      }
      paleta = [...cores];
    }
    return paleta;
  }

  return Object.freeze({ carregar, sprite, coresVegetacao });
})();

/** Vegetacao: recortes dos sprites originais, sem repintura ou filtros. */
const Vegetacao = (() => {
  const TIPOS = ['oak', 'pine', 'bush', 'rock'];
  const ESTACOES = ['spring', 'summer', 'autumn', 'winter'];
  const imagens = new Map();
  const cache = new Map();
  let carregamento = null;
  let paleta = null;

  function carregar() {
    if (!carregamento) {
      carregamento = Promise.all(Object.entries(PIXELS_VEGETACAO).map(async ([chave, dados]) => {
        imagens.set(chave, await PixelsSprites.carregar(dados));
      }));
    }
    return carregamento;
  }

  function sprite({ tipo = 'oak', estacao = 'summer', estagio = 2, variante = 0, tamanho = 32, sombra = true } = {}) {
    if (!TIPOS.includes(tipo) || !ESTACOES.includes(estacao) || ![32, 48, 64].includes(tamanho)) {
      throw new Error('Sprite Vegetacao desconhecido.');
    }
    estagio = Math.max(0, Math.min(2, Math.floor(estagio)));
    variante = ((Math.floor(variante) % 10) + 10) % 10;
    const chave = `${tipo}:${estacao}:${estagio}:${variante}:${tamanho}:${sombra}`;
    if (cache.has(chave)) return cache.get(chave);
    const imagem = imagens.get(`${tamanho}:${sombra ? 'with_shadow' : 'no_shadow'}`);
    if (!imagem) throw new Error('O pacote Vegetacao ainda está carregando.');
    const linha = (TIPOS.indexOf(tipo) * 4 + ESTACOES.indexOf(estacao)) * 3 + estagio;
    const cv = PixelsSprites.recortar(imagem, variante * tamanho, linha * tamanho, tamanho, tamanho);
    const g = cv.getContext('2d');
    const dados = g.getImageData(0, 0, tamanho, Math.ceil(tamanho * 0.75)).data;
    let primeira = tamanho, ultima = 0;
    for (let i = 0; i < dados.length; i += 4) {
      if (dados[i + 3] < 200) continue;
      const x = (i / 4) % tamanho;
      primeira = Math.min(primeira, x);
      ultima = Math.max(ultima, x);
    }
    cv.limitesCopa = [primeira, ultima];
    cv.vegetacao = { tipo, estacao, estagio, variante, tamanho, sombra };
    if (cache.size >= 512) cache.delete(cache.keys().next().value);
    cache.set(chave, cv);
    return cv;
  }

  function coresVegetacao() {
    if (!paleta) {
      const imagem = imagens.get('32:no_shadow');
      if (!imagem) throw new Error('A vegetação Vegetacao ainda está carregando.');
      paleta = PixelsSprites.cores(imagem, 36 * 32); // exclui as linhas de pedras
    }
    return paleta;
  }

  return Object.freeze({ carregar, sprite, coresVegetacao, TIPOS, ESTACOES });
})();

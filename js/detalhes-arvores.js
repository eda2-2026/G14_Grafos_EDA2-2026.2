/** Harmoniza as copas simples com a paleta e os detalhes de folhas do Seedgrown. */
const DetalhesArvores = (() => {
  const cache = new Map();
  const paletas = new Map();

  function paletaReferencia(tipo, estacao) {
    const chave = `${tipo}:${estacao}`;
    if (paletas.has(chave)) return paletas.get(chave);
    const referencia = Seedgrown.sprite({ tipo: tipo === 'pine' ? 'pine' : 'oak', estacao, estagio: 2, tamanho: 32 });
    const dados = referencia.getContext('2d').getImageData(0, 0, 32, 32).data;
    const folhas = new Map(), tronco = new Map();
    for (let i = 0; i < dados.length; i += 4) {
      const r = dados[i], g = dados[i + 1], b = dados[i + 2], y = Math.floor(i / 4 / 32);
      if (dados[i + 3] !== 255) continue;
      const rgb = (r << 16) | (g << 8) | b;
      if (y < 25 && Math.max(r, g, b) - Math.min(r, g, b) > 15
        && (tipo !== 'pine' && estacao === 'autumn' ? r > b * 1.2 : g > r * 0.82 && g > b * 1.1)) folhas.set(rgb, [r, g, b]);
      if (y > 18 && r > g * 1.12 && g > b * 1.05) tronco.set(rgb, [r, g, b]);
    }
    const ordenar = (cores) => [...cores.values()].sort((a, b) => (a[0] * 3 + a[1] * 6 + a[2]) - (b[0] * 3 + b[1] * 6 + b[2]));
    const paleta = { folhas: ordenar(folhas), tronco: ordenar(tronco) };
    if (paleta.folhas.length < 3) throw Error('Paleta de folhagem incompleta');
    if (paleta.tronco.length < 2) paleta.tronco = [[61, 44, 30], [105, 76, 44], [157, 118, 66]];
    paletas.set(chave, paleta);
    return paleta;
  }

  function refinar(base, { tipo, estacao, semente, tamanho }) {
    const variante = Math.floor(Cidade.sorteio(semente, 72) * 10);
    const chave = `${tipo}:${estacao}:${variante}:${tamanho}`;
    if (cache.has(chave)) return cache.get(chave);
    const paleta = paletaReferencia(tipo, estacao);
    const dados = base.getContext('2d').getImageData(0, 0, base.width, base.height).data;
    const cv = document.createElement('canvas'); cv.width = cv.height = tamanho;
    const g = cv.getContext('2d'), imagem = g.createImageData(tamanho, tamanho);
    const volumes = tipo === 'pine'
      ? [[0.50, 0.22, 0.13, 0.17], [0.48, 0.37, 0.20, 0.16], [0.51, 0.53, 0.28, 0.18], [0.49, 0.67, 0.34, 0.17]]
      : [[0.34, 0.22, 0.20, 0.16], [0.61, 0.25, 0.22, 0.19], [0.25, 0.43, 0.20, 0.21], [0.49, 0.40, 0.23, 0.20], [0.71, 0.46, 0.19, 0.20], [0.39, 0.61, 0.22, 0.16], [0.60, 0.62, 0.19, 0.17]];
    for (let y = 0; y < tamanho; y++) for (let x = 0; x < tamanho; x++) {
      const sx = Math.min(base.width - 1, Math.floor((x + 0.5) * base.width / tamanho));
      const sy = Math.min(base.height - 1, Math.floor((y + 0.5) * base.height / tamanho));
      const p = (sy * base.width + sx) * 4, destino = (y * tamanho + x) * 4;
      const a = dados[p + 3];
      if (!a) continue;
      let cor = [dados[p], dados[p + 1], dados[p + 2]];
      const nx = (x + 0.5) / tamanho, ny = (y + 0.5) / tamanho;
      const madeira = ny > 0.62 && Math.abs(nx - 0.5) < 0.2 && cor[0] > cor[1] * 1.12;
      if (a === 255 && madeira) {
        const veio = Cidade.sorteio(variante, Math.floor(x / 2), Math.floor(y / 4));
        const luz = Math.max(0, Math.min(0.99, 0.65 - (nx - 0.5) * 2 + (veio - 0.5) * 0.45));
        cor = paleta.tronco[Math.floor(luz * paleta.tronco.length)];
      } else if (a === 255) {
        let melhor = -1, dxLuz = 0, dyLuz = 0;
        for (const [cx, cy, rx, ry] of volumes) {
          const dx = (nx - cx) / rx, dy = (ny - cy) / ry;
          const volume = 1 - dx * dx - dy * dy;
          if (volume > melhor) { melhor = volume; dxLuz = dx; dyLuz = dy; }
        }
        const folha = Cidade.sorteio(variante + 17, Math.floor(x / 2), Math.floor(y / 2));
        let luz = 0.39 + Math.sqrt(Math.max(0, melhor)) * 0.35 - dxLuz * 0.13 - dyLuz * 0.20;
        luz += (folha - 0.5) * 0.2;
        if (folha > 0.82 && x % 2 === 0 && y % 2 === 1) luz += 0.12;
        const escura = Math.max(...cor) < 65;
        if (escura) luz = Math.min(luz, 0.08); // conserva o contorno da silhueta
        cor = paleta.folhas[Math.max(0, Math.min(paleta.folhas.length - 1, Math.floor(luz * paleta.folhas.length)))];
        if (!escura && tipo !== 'pine' && estacao === 'spring' && folha > 0.9 && (x + y) % 3 === 0) {
          cor = (x + y) % 2 ? [241, 224, 219] : [255, 247, 225];
        }
      }
      imagem.data[destino] = cor[0]; imagem.data[destino + 1] = cor[1]; imagem.data[destino + 2] = cor[2]; imagem.data[destino + 3] = a;
    }
    g.putImageData(imagem, 0, 0);
    let primeira = tamanho, ultima = 0;
    for (let y = 0; y < tamanho * 0.75; y++) for (let x = 0; x < tamanho; x++) {
      if (imagem.data[(y * tamanho + x) * 4 + 3] >= 200) { primeira = Math.min(primeira, x); ultima = Math.max(ultima, x); }
    }
    cv.limitesCopa = [primeira, ultima];
    cv.michaels = { ...base.michaels, detalhe: 'harmonizado', tamanho, varianteDetalhe: variante };
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(chave, cv);
    return cv;
  }

  return Object.freeze({ refinar });
})();

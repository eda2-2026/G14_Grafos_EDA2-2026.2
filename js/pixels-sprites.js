/** Paletas RGBA e pixels transparentes; não carrega nem desenha PNGs no navegador. */
const PixelsSprites = (() => {
  async function carregar(dados) {
    const comprimidos = Uint8Array.from(atob(dados.pixels), (c) => c.charCodeAt(0));
    const fluxo = new Blob([comprimidos]).stream().pipeThrough(new DecompressionStream('deflate'));
    const bytes = new Uint8Array(await new Response(fluxo).arrayBuffer());
    if (bytes.length !== dados.largura * dados.altura * 2) throw Error('Dados de sprite incompletos');
    const indices = new Uint16Array(bytes.length / 2);
    for (let i = 0; i < indices.length; i++) indices[i] = bytes[i * 2] | (bytes[i * 2 + 1] << 8);
    return { largura: dados.largura, altura: dados.altura, paleta: dados.paleta, indices };
  }

  function recortar(atlas, x, y, largura, altura) {
    const cv = document.createElement('canvas'); cv.width = largura; cv.height = altura;
    const g = cv.getContext('2d'), imagem = g.createImageData(largura, altura);
    for (let j = 0; j < altura; j++) for (let i = 0; i < largura; i++) {
      const rgba = atlas.paleta[atlas.indices[(y + j) * atlas.largura + x + i]];
      if (!(rgba & 255)) continue; // fundo vazio: permanece alfa zero
      const p = (j * largura + i) * 4;
      imagem.data[p] = rgba >>> 24;
      imagem.data[p + 1] = (rgba >>> 16) & 255;
      imagem.data[p + 2] = (rgba >>> 8) & 255;
      imagem.data[p + 3] = rgba & 255;
    }
    g.putImageData(imagem, 0, 0);
    return cv;
  }

  function cores(atlas, linhas = atlas.altura) {
    const cores = new Set();
    for (let i = 0; i < atlas.largura * linhas; i++) {
      const rgba = atlas.paleta[atlas.indices[i]];
      if ((rgba & 255) === 255) cores.add('#' + (rgba >>> 8).toString(16).padStart(6, '0'));
    }
    return [...cores];
  }

  return Object.freeze({ carregar, recortar, cores });
})();

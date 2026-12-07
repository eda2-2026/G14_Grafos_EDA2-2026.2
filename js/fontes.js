/**
 * fontes.js
 *
 * Anima as fontes das praças com a folha de sprites de js/fonte-dados.js
 * (gerada por ferramentas/gerar-fonte.js). As posições vêm de FONTES_PRACA
 * (js/cenario.js), em unidades lógicas (16 por célula), e cada fonte começa
 * numa fase diferente para as praças não pulsarem juntas.
 */

const Fontes = (() => {
  let quadros = null;

  /** Converte cada grade de caracteres em um canvas na resolução da arte. */
  function preparar() {
    const { largura, altura, paleta, quadros: grades } = FONTE_ANIMADA;
    const cores = {};
    for (const [letra, hex] of Object.entries(paleta)) {
      const rgba = hex.padEnd(8, 'f');
      cores[letra] = [0, 2, 4, 6].map((i) => parseInt(rgba.slice(i, i + 2), 16));
    }
    quadros = grades.map((grade) => {
      const cv = document.createElement('canvas');
      cv.width = largura;
      cv.height = altura;
      const g = cv.getContext('2d');
      const imagem = g.createImageData(largura, altura);
      grade.forEach((linha, y) => {
        for (let x = 0; x < largura; x++) imagem.data.set(cores[linha[x]], (y * largura + x) * 4);
      });
      g.putImageData(imagem, 0, 0);
      return cv;
    });
  }

  function criar(posicoes) {
    return posicoes.map((p, i) => ({ x: p.x, y: p.y, t: (i * 0.37 + (p.x * 7 + p.y * 3) % 5 / 5) % 1 }));
  }

  function atualizar(fontes, dt) {
    for (const f of fontes) f.t += dt;
  }

  /** (x, y) = centro da bacia; `escala` = pixels do canvas por unidade lógica. */
  function desenhar(ctx, fontes, escala) {
    if (!fontes.length) return;
    if (!quadros) preparar();
    const { largura, altura, ancoraX, ancoraY, fps } = FONTE_ANIMADA;
    const pixel = escala / 2; // 1 pixel da arte = meia unidade lógica
    for (const f of fontes) {
      const quadro = quadros[Math.floor(f.t * fps) % quadros.length];
      ctx.drawImage(
        quadro,
        Math.round(f.x * escala - ancoraX * pixel),
        Math.round(f.y * escala - ancoraY * pixel),
        largura * pixel,
        altura * pixel,
      );
    }
  }

  return Object.freeze({ criar, atualizar, desenhar });
})();

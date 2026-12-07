/**
 * Vento procedural: ruído suave transporta rajadas pelo mapa; uma mola amortecida
 * dá inércia às copas e uma segunda frequência movimenta a folhagem.
 * Adaptação 2D dos princípios de GPU Gems 3, capítulos 6 e 16:
 * https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees
 * Ruído de valores com interpolação suave: https://thebookofshaders.com/11/
 */
const Arvores = (() => {
  const cache = new WeakMap();
  let tempo = 0;

  /** Valores determinísticos em [-1, 1], sem sortear novas direções a cada quadro. */
  function ruido(x, semente) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * f * (f * (f * 6 - 15) + 10);
    const a = Cidade.sorteio(semente, i);
    const b = Cidade.sorteio(semente, i + 1);
    return (a + (b - a) * u) * 2 - 1;
  }

  function vento(a, t) {
    const frente = t * 0.32 - a.x * 0.007 - a.y * 0.004;
    return 0.75 * ruido(frente, 173)
      + 0.35 * ruido(frente * 2.07 + 19, 419)
      + 0.15 * ruido(t * 0.09, 811);
  }

  function criar(posicoes) {
    return posicoes.map((a) => {
      const sprite = Sprites.arvore(a.variedade, a.semente, a.porte * 2);
      const pinheiro = sprite.vegetacao?.tipo === 'pine';
      const flexibilidade = (pinheiro ? 0.75 : 1) * (0.85 + Cidade.sorteio(a.semente, 73) * 0.3);
      return {
        ...a, sprite, flexibilidade,
        fase: Cidade.sorteio(a.semente, 71) * Math.PI * 2,
        rigidez: (pinheiro ? 4.2 : 3.1) + Cidade.sorteio(a.semente, 72) * 0.8,
        inclinacao: vento(a, tempo) * flexibilidade,
        velocidade: 0,
        folhas: 0,
      };
    });
  }

  function atualizar(arvores, dt) {
    // Subpassos mantêm a mola estável mesmo com uma queda na taxa de quadros.
    const duracao = Math.max(0, Math.min(dt, 0.1));
    const passos = Math.max(1, Math.ceil(duracao * 120));
    const h = duracao / passos;
    for (let i = 0; i < passos; i++) {
      tempo += h;
      for (const a of arvores) {
        const forca = vento(a, tempo);
        const alvo = forca * a.flexibilidade;
        const aceleracao = a.rigidez ** 2 * (alvo - a.inclinacao)
          - 2 * 0.72 * a.rigidez * a.velocidade;
        a.velocidade += aceleracao * h;
        a.inclinacao += a.velocidade * h;
        const tremor = 0.65 * Math.sin(tempo * 3.7 + a.fase)
          + 0.35 * ruido(tempo * 1.8 + a.fase, a.semente);
        a.folhas = tremor * (0.4 + Math.min(1, Math.abs(forca)) * 0.6);
      }
    }
  }

  /** Reutiliza cada pose; a base permanece na posição original do sprite. */
  function pose(sprite, deslocamento, folhas) {
    if (!deslocamento && !folhas) return sprite;
    let poses = cache.get(sprite);
    if (!poses) {
      poses = new Map();
      cache.set(sprite, poses);
    }
    const chave = `${deslocamento}:${folhas}`;
    if (poses.has(chave)) return poses.get(chave);
    const cv = document.createElement('canvas');
    // Dobrar a resolução permite meio pixel de movimento sem borrar a arte.
    cv.width = sprite.width * 2;
    cv.height = sprite.height * 2;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const ancora = Math.floor(sprite.height * 0.75);
    for (let y = 0; y < sprite.height; y++) {
      const flexao = Math.max(0, 1 - y / ancora);
      const detalhe = folhas * Math.sin(y * 0.35) * flexao * 1.6;
      const dx = Math.round(deslocamento * flexao * flexao + detalhe);
      g.drawImage(sprite, 0, y, sprite.width, 1, dx, y * 2, cv.width, 2);
    }
    if (poses.size >= 32) poses.delete(poses.keys().next().value);
    poses.set(chave, cv);
    return cv;
  }

  function desenhar(ctx, arvores, escala, movimento = true) {
    for (const a of arvores) {
      const amplitude = a.sprite.width >= 48 ? 6 : 4;
      const deslocamento = movimento ? Math.round(Math.max(-1, Math.min(1, a.inclinacao)) * amplitude) : 0;
      const folhas = movimento ? Math.round(a.folhas) : 0;
      ctx.drawImage(pose(a.sprite, deslocamento, folhas),
        Math.round(a.x * escala), Math.round(a.y * escala), a.porte * escala, a.porte * escala);
    }
  }

  return Object.freeze({ criar, atualizar, desenhar });
})();

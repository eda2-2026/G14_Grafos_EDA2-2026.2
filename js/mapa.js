/**
 * mapa.js
 *
 * A cidade do jogo é uma grade de células. Este arquivo guarda essa grade
 * e sabe transformá-la em um Grafo (definido em grafo.js).
 */

const RUA = 0;
const PREDIO = 1;
const BARREIRA = 2; // rua interditada (cone de obra)

class Mapa {
  constructor(linhas, colunas) {
    this.linhas = linhas;
    this.colunas = colunas;
    this.celulas = new Array(linhas * colunas).fill(RUA);
    this.historicos = [];
  }

  // Cada célula vira um número único: id = linha * colunas + coluna.
  // Esse id é o mesmo número usado como vértice no grafo.
  id(linha, coluna) {
    return linha * this.colunas + coluna;
  }

  linhaDe(id) {
    return Math.floor(id / this.colunas);
  }

  colunaDe(id) {
    return id % this.colunas;
  }

  dentro(linha, coluna) {
    return linha >= 0 && linha < this.linhas && coluna >= 0 && coluna < this.colunas;
  }

  tipo(linha, coluna) {
    return this.celulas[this.id(linha, coluna)];
  }

  definir(linha, coluna, tipo) {
    this.celulas[this.id(linha, coluna)] = tipo;
  }

  ehRua(linha, coluna) {
    return this.dentro(linha, coluna) && this.tipo(linha, coluna) === RUA;
  }

  /**
   * Monta o grafo da cidade:
   *  - cada célula de RUA vira um vértice;
   *  - duas ruas vizinhas (em cima, embaixo, esquerda ou direita) viram uma aresta.
   * Prédios e barreiras não entram no grafo, então o carrinho não passa por eles.
   */
  paraGrafo() {
    const grafo = new Grafo();
    for (let l = 0; l < this.linhas; l++) {
      for (let c = 0; c < this.colunas; c++) {
        if (!this.ehRua(l, c)) continue;
        const v = this.id(l, c);
        grafo.adicionarVertice(v);
        // Só olha para a direita e para baixo: as outras duas direções
        // já foram ligadas quando visitamos a célula vizinha.
        if (this.ehRua(l, c + 1)) grafo.adicionarAresta(v, this.id(l, c + 1));
        if (this.ehRua(l + 1, c)) grafo.adicionarAresta(v, this.id(l + 1, c));
      }
    }
    return grafo;
  }

  /**
   * Gera uma cidade aleatória: quarteirões de prédios separados por ruas,
   * com algumas ruas interditadas e alguns becos abertos entre os prédios.
   */
  gerarCidade(chanceBarreira = 0.06, chanceBeco = 0.015, aleatorio = Math.random, padrao = Cidade.PADRAO) {
    const layout = Cidade.criarLayout(this.linhas, this.colunas, padrao);
    const { horizontais, verticais } = layout;
    this.historicos = Cidade.escolherHistoricos(layout, aleatorio);
    const reservadas = new Set();
    for (const quadra of this.historicos) {
      for (let dl = 0; dl < quadra.linhas; dl++) {
        for (let dc = 0; dc < quadra.colunas; dc++) reservadas.add(this.id(quadra.linha + dl, quadra.coluna + dc));
      }
    }
    for (let l = 0; l < this.linhas; l++) {
      for (let c = 0; c < this.colunas; c++) {
        const ehAvenida = horizontais.has(l) || verticais.has(c);
        let tipo;
        if (ehAvenida) tipo = aleatorio() < chanceBarreira ? BARREIRA : RUA;
        else tipo = !reservadas.has(this.id(l, c)) && aleatorio() < chanceBeco ? RUA : PREDIO;
        this.definir(l, c, tipo);
      }
    }
  }

  /** Remove todas as barreiras, deixando os prédios onde estão. */
  limparBarreiras() {
    for (let i = 0; i < this.celulas.length; i++) {
      if (this.celulas[i] === BARREIRA) this.celulas[i] = RUA;
    }
  }

  /** Um ciclo, um atalho e dois becos para comparar as buscas sem depender de sorte. */
  carregarDidatico() {
    const desenho = [
      '###############',
      '#####.#########',
      '###.........###',
      '###.#######.###',
      '###.........###',
      '#######.#######',
      '#######.#######',
      '###############',
      '###############',
    ];
    if (this.linhas !== desenho.length || this.colunas !== desenho[0].length) {
      throw new Error('O mapa didático usa 9 linhas e 15 colunas.');
    }
    this.historicos = [];
    desenho.forEach((linha, l) => [...linha].forEach((celula, c) => {
      this.definir(l, c, celula === '.' ? RUA : PREDIO);
    }));
    return { origem: this.id(4, 3), destino: this.id(4, 11) };
  }
}

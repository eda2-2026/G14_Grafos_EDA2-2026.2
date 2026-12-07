const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const contexto = vm.createContext({});
for (const arquivo of ['grafo', 'cidade', 'mapa']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
}
const { Grafo, Mapa, bfs, dfs, RUA, PREDIO, BARREIRA } = vm.runInContext('({ Grafo, Mapa, bfs, dfs, RUA, PREDIO, BARREIRA })', contexto);

// Verifica se a animação pode reproduzir a busca respeitando FIFO/LIFO e as arestas.
function validarEventos(grafo, resultado, algoritmo) {
  const fronteira = [];
  const descobertos = new Set();
  const visitas = [];
  let frente = 0;
  for (const evento of resultado.eventos) {
    const { tipo, vertice, de } = evento;
    if (tipo === 'descobrir') {
      assert.ok(!descobertos.has(vertice), 'cada vértice é descoberto uma vez');
      if (de != null) {
        assert.ok(grafo.vizinhos(de).includes(vertice));
        assert.equal(resultado.pai.get(vertice), de);
        if (algoritmo === 'dfs') assert.equal(fronteira.at(-1), de);
      }
      descobertos.add(vertice);
      fronteira.push(vertice);
    } else if (tipo === 'visitar') {
      assert.equal(algoritmo === 'bfs' ? fronteira[frente++] : fronteira.at(-1), vertice);
      visitas.push(vertice);
    } else if (tipo === 'voltar') {
      assert.equal(algoritmo, 'dfs');
      assert.equal(fronteira.pop(), de);
      assert.equal(fronteira.at(-1), vertice);
      assert.ok(grafo.vizinhos(de).includes(vertice), 'retorno percorre uma aresta real');
    } else if (tipo === 'encerrar') {
      assert.equal(fronteira.pop(), vertice);
    } else {
      assert.fail(`Evento desconhecido: ${tipo}`);
    }
  }
  assert.deepEqual(visitas, Array.from(resultado.ordemVisita));
  assert.equal(new Set(visitas).size, visitas.length);
  for (let i = 1; i < resultado.caminho.length; i++) {
    assert.ok(grafo.vizinhos(resultado.caminho[i - 1]).includes(resultado.caminho[i]));
  }
  return fronteira.slice(algoritmo === 'bfs' ? frente : 0);
}

test('mapa didático: BFS usa o atalho; DFS retorna do beco e segue a rota longa', () => {
  const mapa = new Mapa(9, 15);
  const { origem, destino } = mapa.carregarDidatico();
  const grafo = mapa.paraGrafo();
  const largura = bfs(grafo, origem, destino);
  const profundidade = dfs(grafo, origem, destino);
  assert.equal(largura.caminho.length - 1, 8);
  assert.equal(profundidade.caminho.length - 1, 12);
  assert.ok(profundidade.eventos.some((e) => e.tipo === 'voltar' && e.de === mapa.id(1, 5)));
  const camadas = Array.from(largura.ordemVisita, (v) => largura.distancia.get(v));
  assert.deepEqual(camadas, [...camadas].sort((a, b) => a - b));
  validarEventos(grafo, largura, 'bfs');
  const pilha = validarEventos(grafo, profundidade, 'dfs');
  assert.deepEqual(pilha, Array.from(profundidade.caminho));
});

test('becos e ciclos não repetem visitas; busca sem saída esvazia fila/pilha', () => {
  const grafo = new Grafo();
  for (const [u, v] of [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4]]) grafo.adicionarAresta(u, v);
  grafo.adicionarVertice(99);
  for (const [nome, buscar] of [['bfs', bfs], ['dfs', dfs]]) {
    const resultado = buscar(grafo, 0, 99);
    assert.equal(resultado.caminho.length, 0);
    assert.equal(resultado.ordemVisita.length, 5);
    assert.deepEqual(validarEventos(grafo, resultado, nome), []);
  }
});

test('BFS minimiza arestas; a ordem dos vizinhos pode mudar a rota da DFS', () => {
  for (const inverter of [false, true]) {
    const grafo = new Grafo();
    const arestas = [[0, 1], [1, 2], [2, 3], [0, 3]];
    for (const [u, v] of inverter ? arestas.reverse() : arestas) grafo.adicionarAresta(u, v);
    assert.equal(bfs(grafo, 0, 3).caminho.length - 1, 1);
    assert.equal(dfs(grafo, 0, 3).caminho.length - 1, inverter ? 1 : 3);
  }
});

test('origem igual ao destino e extremos ausentes têm sequências válidas', () => {
  const grafo = new Grafo();
  grafo.adicionarVertice(7);
  for (const [nome, buscar] of [['bfs', bfs], ['dfs', dfs]]) {
    const resultado = buscar(grafo, 7, 7);
    assert.deepEqual(Array.from(resultado.caminho), [7]);
    validarEventos(grafo, resultado, nome);
    for (const [a, b] of [[7, 99], [99, 7]]) {
      const ausente = buscar(grafo, a, b);
      assert.equal(ausente.caminho.length, 0);
      assert.equal(ausente.eventos.length, 0);
    }
  }
});

test('mapa cria somente arestas ortogonais simétricas; terrenos e cones ficam de fora', () => {
  const mapa = new Mapa(3, 3);
  mapa.definir(0, 1, PREDIO);
  mapa.definir(1, 1, BARREIRA);
  let grafo = mapa.paraGrafo();
  assert.equal(grafo.numVertices, 7);
  assert.equal(grafo.numArestas, 6);
  for (const [u, vizinhos] of grafo.adj) {
    assert.equal(mapa.tipo(mapa.linhaDe(u), mapa.colunaDe(u)), RUA);
    for (const v of vizinhos) {
      assert.ok(grafo.vizinhos(v).includes(u));
      assert.equal(Math.abs(mapa.linhaDe(u) - mapa.linhaDe(v)) + Math.abs(mapa.colunaDe(u) - mapa.colunaDe(v)), 1);
    }
  }
  mapa.limparBarreiras();
  grafo = mapa.paraGrafo();
  assert.equal(grafo.numVertices, 8);
  assert.equal(grafo.temVertice(mapa.id(0, 1)), false);
});

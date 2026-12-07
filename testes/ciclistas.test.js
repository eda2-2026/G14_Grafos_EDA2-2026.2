const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function preparar() {
  const contexto = vm.createContext({});
  for (const arquivo of ['grafo', 'cidade', 'mapa', 'personagens', 'ciclistas']) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
  }
  return vm.runInContext('({ Mapa, Ciclistas, RUA, PREDIO, BARREIRA })', contexto);
}

test('pedala continuamente por ruas livres, faz curvas e preserva o mapa', () => {
  const { Mapa, Ciclistas, RUA, PREDIO } = preparar();
  const mapa = new Mapa(9, 9);
  mapa.celulas.fill(PREDIO);
  for (let i = 0; i < 9; i++) for (const j of [0, 4, 8]) {
    mapa.definir(i, j, RUA); mapa.definir(j, i, RUA);
  }
  const antes = JSON.stringify(mapa.celulas), grafo = mapa.paraGrafo();
  const ciclistas = Ciclistas.criar(mapa, grafo, 12);
  assert.ok(ciclistas.length > 0);
  const inicio = { x: ciclistas[0].x, y: ciclistas[0].y, pedal: ciclistas[0].pedal };
  const direcoes = new Set();
  for (let i = 0; i < 3600; i++) {
    Ciclistas.atualizar(ciclistas, mapa, grafo, 1 / 30);
    for (const c of ciclistas) {
      assert.ok(mapa.ehRua(Math.floor(c.y / 16), Math.floor(c.x / 16)), 'ciclista saiu da rua');
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
      direcoes.add(c.direcao);
    }
  }
  assert.ok(direcoes.size >= 4, 'não percorreu os cruzamentos');
  assert.notEqual(ciclistas[0].pedal, inicio.pedal);
  assert.notDeepEqual({ x: ciclistas[0].x, y: ciclistas[0].y }, { x: inicio.x, y: inicio.y });
  assert.equal(JSON.stringify(mapa.celulas), antes);
});

test('reiniciar mantém a posição; uma barreira recalcula o caminho e remover todas as ruas remove ciclistas', () => {
  const { Mapa, Ciclistas, PREDIO, BARREIRA } = preparar();
  const mapa = new Mapa(8, 8);
  let grafo = mapa.paraGrafo();
  const ciclistas = Ciclistas.criar(mapa, grafo, 3), primeiro = ciclistas[0];
  Ciclistas.atualizar(ciclistas, mapa, grafo, 0.1);
  const posicao = { x: primeiro.x, y: primeiro.y, pedal: primeiro.pedal };
  Ciclistas.ajustar(ciclistas, mapa, grafo);
  assert.deepEqual({ x: primeiro.x, y: primeiro.y, pedal: primeiro.pedal }, posicao);
  const bloqueio = primeiro.caminho.at(-1);
  mapa.definir(mapa.linhaDe(bloqueio), mapa.colunaDe(bloqueio), BARREIRA);
  grafo = mapa.paraGrafo(); Ciclistas.ajustar(ciclistas, mapa, grafo);
  for (let i = 0; i < 1200; i++) {
    Ciclistas.atualizar(ciclistas, mapa, grafo, 0.1);
    for (const c of ciclistas) assert.ok(mapa.ehRua(Math.floor(c.y / 16), Math.floor(c.x / 16)));
  }
  mapa.celulas.fill(PREDIO); Ciclistas.ajustar(ciclistas, mapa, mapa.paraGrafo());
  assert.equal(ciclistas.length, 0);
});

test('mapas isolados não criam ciclistas e um trecho de duas células permite ir e voltar', () => {
  const { Mapa, Ciclistas, RUA, PREDIO } = preparar();
  const mapa = new Mapa(3, 3); mapa.celulas.fill(PREDIO); mapa.definir(1, 1, RUA);
  assert.equal(Ciclistas.criar(mapa, mapa.paraGrafo()).length, 0);
  mapa.definir(1, 2, RUA);
  const grafo = mapa.paraGrafo(), ciclistas = Ciclistas.criar(mapa, grafo);
  assert.equal(ciclistas.length, 1);
  const rumos = new Set();
  for (let i = 0; i < 1200; i++) {
    Ciclistas.atualizar(ciclistas, mapa, grafo, 0.1); rumos.add(ciclistas[0].direcao);
    assert.ok(mapa.ehRua(Math.floor(ciclistas[0].y / 16), Math.floor(ciclistas[0].x / 16)));
  }
  assert.ok(rumos.has('direita') && rumos.has('esquerda'));
});

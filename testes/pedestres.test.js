const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function preparar() {
  const math = Object.create(Math);
  math.random = () => 0.25;
  const contexto = vm.createContext({ Math: math });
  for (const arquivo of ['grafo', 'cidade', 'mapa', 'personagens', 'pedestres']) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
  }
  return vm.runInContext(`(() => {
    const mapa = new Mapa(8, 8);
    for (let l = 1; l < 7; l++) for (let c = 1; c < 7; c++) mapa.definir(l, c, PREDIO);
    const entrada = { id: '56:111', x: 56, y: 111, frente: 112,
      l: 7, c: 3, lado: 'cima', pos: 8, calcadaY: 113 };
    return { mapa, entrada, Pedestres, PREDIO };
  })()`, contexto);
}

function avancarAte(api, pessoa, estado) {
  for (let i = 0; i < 1000 && pessoa.estado !== estado; i++) {
    api.Pedestres.atualizar([pessoa], api.mapa, 0.1, [api.entrada]);
  }
  assert.equal(pessoa.estado, estado);
}

test('entra pela porta, fica invisível dentro e volta à calçada sem mudar o mapa', () => {
  const api = preparar();
  const antes = JSON.stringify(api.mapa.celulas);
  const pessoa = api.Pedestres.criar(api.mapa, [api.entrada])[0];
  avancarAte(api, pessoa, 'entrando');
  assert.equal(pessoa.pos, api.entrada.pos);
  avancarAte(api, pessoa, 'dentro');
  assert.ok(pessoa.espera >= 4 && pessoa.espera <= 14);
  api.Pedestres.desenhar({ fillRect: () => assert.fail('Pessoa dentro do prédio foi desenhada') }, [pessoa], 2);
  avancarAte(api, pessoa, 'saindo');
  avancarAte(api, pessoa, 'passeando');
  assert.equal(pessoa.entrada, null);
  assert.equal(pessoa.percurso, 0);
  assert.ok(pessoa.espera >= 8);
  assert.equal(JSON.stringify(api.mapa.celulas), antes);
});

test('reiniciar preserva a visita e atualiza a referência da porta', () => {
  const api = preparar();
  const pessoa = api.Pedestres.criar(api.mapa, [api.entrada])[0];
  avancarAte(api, pessoa, 'dentro');
  const entrada = { ...api.entrada };
  api.Pedestres.ajustar([pessoa], api.mapa, [entrada]);
  assert.equal(pessoa.estado, 'dentro');
  assert.equal(pessoa.entrada, entrada);
});

test('remover uma porta durante qualquer fase da visita libera a pessoa', () => {
  for (const estado of ['entrando', 'dentro', 'saindo']) {
    const api = preparar();
    const pessoa = api.Pedestres.criar(api.mapa, [api.entrada])[0];
    avancarAte(api, pessoa, estado);
    api.Pedestres.ajustar([pessoa], api.mapa, []);
    assert.equal(pessoa.estado, 'passeando');
    assert.equal(pessoa.entrada, null);
    assert.equal(pessoa.percurso, 0);
  }
});

test('mapas sem portas continuam permitindo passeios, e sem calçadas removem pessoas', () => {
  const api = preparar();
  const pessoas = api.Pedestres.criar(api.mapa);
  assert.ok(pessoas.length > 0);
  for (let i = 0; i < 600; i++) api.Pedestres.atualizar(pessoas, api.mapa, 0.1);
  assert.ok(pessoas.every((p) => p.estado === 'passeando' && !p.entrada));
  api.mapa.celulas.fill(api.PREDIO);
  api.Pedestres.ajustar(pessoas, api.mapa);
  assert.equal(pessoas.length, 0);
});

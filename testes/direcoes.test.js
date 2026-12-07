const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const contexto = vm.createContext({});
for (const arquivo of ['cidade', 'personagens', 'brincadeiras']) {
  vm.runInContext(readFileSync(join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
}
const { Personagens, Brincadeiras } = vm.runInContext('({ Personagens, Brincadeiras })', contexto);
const rumos = [
  [1, 0, 'direita'], [1, 1, 'baixoDireita'], [0, 1, 'baixo'], [-1, 1, 'baixoEsquerda'],
  [-1, 0, 'esquerda'], [-1, -1, 'cimaEsquerda'], [0, -1, 'cima'], [1, -1, 'cimaDireita'],
];

test('identifica oito rumos e mantém a orientação quando o personagem para', () => {
  for (const [dx, dy, d] of rumos) {
    assert.equal(Personagens.direcao(dx, dy), d);
    assert.equal(Personagens.direcao(0, 0, d), d);
  }
});

test('pessoas, cães e gatos têm oito silhuetas distintas e dois passos em cada rumo', () => {
  for (const tipo of ['pessoa', 'cao', 'gato']) {
    const silhuetas = new Set();
    for (const d of Personagens.DIRECOES) {
      const a = Personagens.quadro(tipo, d, 'andar', 0);
      const b = Personagens.quadro(tipo, d, 'andar', 1);
      silhuetas.add(a.join('\n'));
      assert.notDeepEqual(a, b, `${tipo} não alternou os passos em ${d}`);
      for (const acao of ['andar', 'parado', 'jogar']) {
        for (const fase of [0, 1]) {
          const grade = Personagens.quadro(tipo, d, acao, fase);
          assert.ok(grade.every(l => l.length === grade[0].length), `${tipo}/${d}/${acao}: linhas desiguais`);
        }
      }
    }
    assert.equal(silhuetas.size, 8, `${tipo}: faltam vistas diferentes`);
  }
});

function agente(dx, dy) {
  return { x: 50, y: 50, vel: 5, rota: [{ x: 50 + dx * 10, y: 50 + dy * 10 }],
    direcao: 'direita', andando: false, espera: 0, rastro: [] };
}

test('as rotas orientam pessoas, cães buscando bola e gatos em todas as direções', () => {
  for (const [dx, dy, d] of rumos) {
    const pessoa = agente(dx, dy);
    const cao = agente(dx, dy);
    const passeio = { tipo: 'passeio', t: 0, z: {}, rnd: () => 0.5, pessoa, cao: agente(-dx, -dy) };
    Brincadeiras.atualizar([passeio], 0.1);
    assert.equal(pessoa.direcao, d);
    const busca = { tipo: 'buscar', estado: 'correr', t: 0, tEstado: 0, z: {}, rnd: () => 0.5,
      pessoa: agente(0, 1), cao, bola: { t: 0 } };
    Brincadeiras.atualizar([busca], 0.1);
    assert.equal(cao.direcao, d);
    const gato = agente(dx, dy);
    const cena = { tipo: 'gato', t: 0, z: {}, rnd: () => 0.5,
      pessoa: { ...agente(0, 1), espera: 5 }, gato: agente(0, 1), solto: gato };
    Brincadeiras.atualizar([cena], 0.1);
    assert.equal(gato.direcao, d);
  }
});

test('o cão seguindo o rastro vira também na vertical e nas diagonais', () => {
  for (const [dx, dy, d] of rumos) {
    const pessoa = { ...agente(dx, dy), espera: 5,
      rastro: Array.from({ length: 12 }, () => ({ x: 50 + dx * 5, y: 50 + dy * 5 })) };
    const cao = agente(1, 0);
    Brincadeiras.atualizar([{ tipo: 'passeio', t: 0, z: {}, rnd: () => 0.5, pessoa, cao }], 0.1);
    assert.equal(cao.direcao, d);
    assert.equal(cao.andando, true);
  }
});

test('a bolinha acompanha o focinho quando o cão muda de rumo', () => {
  for (const [dx, dy, d] of rumos) {
    const p = Personagens.boca({ x: 50, y: 50, direcao: d });
    assert.equal(Math.sign(p.x - 50), dx);
    assert.equal(Math.sign(p.y - (50 - 1.5)), dy);
  }
});

test('vendedores de picolé: um por parque no mínimo no primeiro, rota pela BFS e carrinho seguindo', () => {
  const zona = (semente) => ({ x: 0, y: 0, cel: 2, colunas: 10, linhas: 10, livre: new Uint8Array(100).fill(1), semente });
  const cenas = Brincadeiras.criar([zona(1), zona(2), zona(3), zona(4)]);
  const vendas = cenas.filter((c) => c.tipo === 'picole');
  assert.ok(vendas.length >= 1 && vendas.length <= 4);
  assert.ok(cenas.find((c) => c.tipo === 'picole'), 'o primeiro parque sempre tem vendedor');
  const igual = Brincadeiras.criar([zona(1), zona(2), zona(3), zona(4)]).filter((c) => c.tipo === 'picole');
  assert.equal(igual.length, vendas.length, 'mesma semente, mesmos vendedores');
  const v = vendas[0];
  const inicio = { x: v.pessoa.x, y: v.pessoa.y };
  for (let i = 0; i < 600; i++) Brincadeiras.atualizar([v], 0.1);
  assert.ok(Math.hypot(v.pessoa.x - inicio.x, v.pessoa.y - inicio.y) > 0 || v.pessoa.rota.length > 0, 'o vendedor circula');
  assert.ok(Math.hypot(v.carrinho.x - v.pessoa.x, v.carrinho.y - v.pessoa.y) < 12, 'o carrinho fica perto do vendedor');
  const grade = Personagens.quadro('carrinho', 'esquerda', 'andar', 0);
  assert.ok(grade.every((l) => l.length === grade[0].length));
});

test('sakura troca o verde das folhas por rosa e preserva tronco, contorno e relevo', () => {
  const pixels = [
    [200, 230, 120, 255], // folha clara
    [30, 72, 44, 255],    // folha escura
    [143, 103, 67, 255],  // tronco
    [27, 18, 18, 255],    // contorno
    [15, 20, 40, 76],     // sombra translúcida
  ];
  const dados = new Uint8ClampedArray(pixels.flat());
  const cv = { width: 5, height: 1, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: dados }), putImageData() {} }) };
  const ctx = vm.createContext({ document: { createElement: () => cv }, Cidade: { sorteio: () => 0.5 },
    Vegetacao: { sprite: () => ({ width: 5, height: 1, limitesCopa: [0, 4], vegetacao: { tipo: 'oak' } }) } });
  const fonte = readFileSync(join(__dirname, '..', 'js', 'sprites.js'), 'utf8');
  const inicio = fonte.indexOf('const RAMPA_SAKURA');
  const fim = fonte.indexOf('/** Um único acabamento');
  const { sakura } = vm.runInContext(`${fonte.slice(inicio, fim)};({ sakura })`, ctx);
  const sprite = sakura(1, 32);
  const [clara, escura] = [[...dados.slice(0, 3)], [...dados.slice(4, 7)]];
  for (const [r, g, b] of [clara, escura]) assert.ok(r > g && b > g * 0.9, `rosa esperado, veio ${r},${g},${b}`);
  assert.ok(clara[1] > escura[1], 'a luz continua mais clara que a sombra');
  assert.deepEqual([...dados.slice(8, 12)], [143, 103, 67, 255]);
  assert.deepEqual([...dados.slice(12, 16)], [27, 18, 18, 255]);
  assert.deepEqual([...dados.slice(16, 20)], [15, 20, 40, 76]);
  assert.deepEqual(sprite.limitesCopa, [0, 4]);
});

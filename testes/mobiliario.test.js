const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

/** Carrega mapa e mobiliário em vm, sem DOM; `sorteio` vem de cenario.js (ou do Cidade). */
function preparar() {
  const contexto = vm.createContext({});
  const ler = (arquivo) => vm.runInContext(readFileSync(join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
  for (const arquivo of ['grafo', 'cidade', 'mapa']) ler(arquivo);
  try {
    ler('cenario');
  } catch {
    vm.runInContext('function sorteio(s, a, b = 0) { return Cidade.sorteio(s, a, b); }', contexto);
  }
  ler('mobiliario');
  return vm.runInContext(`(() => {
    const via = (m, l, c) => m.dentro(l, c) && m.tipo(l, c) !== PREDIO;
    const cruzamento = (m, l, c) => via(m, l, c) && (via(m, l, c - 1) || via(m, l, c + 1)) && (via(m, l - 1, c) || via(m, l + 1, c));
    // Cidade de teste: quarteirões de prédios separados por avenidas.
    const cidade = (linhas = 20, colunas = 28) => {
      const m = new Mapa(linhas, colunas);
      m.gerarCidade(0, 0, Cidade.aleatorio(5));
      return m;
    };
    // Cores que detalharMateriais32 texturiza (vazio se cenario.js não carregou).
    const materiais = typeof COR === 'undefined' ? [] : [COR.asfalto, COR.calcada, COR.calcadaClara, CAMINHO.piso, '#cdb9a0',
      ...Object.values(ESTILOS).flatMap((e) => [e.laje, e.fachada, e.vidro]), ...Object.values(VERDE)];
    return { Mapa, Mobiliario, PREDIO, RUA, BARREIRA, via, cruzamento, cidade, materiais };
  })()`, contexto);
}

/** Contexto 2D falso: registra cada fillRect com a cor ativa. */
function falso() {
  const chamadas = [];
  const g = { fillStyle: '#000', fillRect(x, y, w, h) { chamadas.push({ x, y, w, h, cor: this.fillStyle }); } };
  return { g, chamadas };
}

const resumo = (lista) => JSON.stringify(lista.map((o) => [o.tipo, o.lado, o.l, o.c, o.x, o.y]));

test('mesma semente gera os mesmos objetos e os mesmos pixels; outra semente muda', () => {
  const api = preparar();
  const mapa = api.cidade();
  const a = falso();
  const b = falso();
  const planoA = api.Mobiliario.desenhar(a.g, mapa, 11);
  const planoB = api.Mobiliario.desenhar(b.g, mapa, 11);
  assert.ok(planoA.objetos.length > 5, 'cidade de teste deveria ter mobiliário');
  assert.equal(resumo(planoA.objetos), resumo(planoB.objetos));
  assert.equal(JSON.stringify(a.chamadas), JSON.stringify(b.chamadas));
  assert.ok(a.chamadas.length > 0);
  assert.notEqual(resumo(api.Mobiliario.planejar(mapa, 12).objetos), resumo(planoA.objetos));
  assert.equal(resumo(api.Mobiliario.objetos), resumo(planoB.objetos));
});

test('nada em cruzamentos, nas células vizinhas a eles, em ruas interditadas ou fora de calçada', () => {
  const api = preparar();
  for (const semente of [1, 2, 3, 4, 5]) {
    const mapa = api.cidade();
    mapa.definir(0, 3, api.BARREIRA);
    const lados = { cima: [-1, 0], baixo: [1, 0], esq: [0, -1], dir: [0, 1] };
    const { objetos } = api.Mobiliario.planejar(mapa, semente);
    assert.ok(objetos.length > 0);
    for (const o of objetos) {
      const { l, c } = o;
      assert.ok(api.via(mapa, l, c), 'objeto numa célula que não é rua');
      assert.notEqual(mapa.tipo(l, c), api.BARREIRA);
      for (const [dl, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        assert.ok(!api.cruzamento(mapa, l + dl, c + dc), `objeto ${o.tipo} em ${l},${c} perto de cruzamento`);
      }
      const [dl, dc] = lados[o.lado];
      assert.ok(!api.via(mapa, l + dl, c + dc), 'o lado do objeto não encosta num lote ou na borda');
      // O pé fica na calçada ou junto ao meio-fio da própria célula.
      assert.ok(o.x >= c * 16 && o.x <= c * 16 + 16 && o.y > l * 16 && o.y <= l * 16 + 16);
      assert.ok(o.y0 >= 0 && o.y1 <= mapa.linhas * 16);
    }
  }
});

test('não cobre portas nem troncos de árvores da calçada', () => {
  const api = preparar();
  const mapa = api.cidade();
  const livre = api.Mobiliario.planejar(mapa, 3).objetos;
  const portas = livre.filter((o) => o.lado === 'cima').map((o) => ({ x: o.x, frente: o.l * 16 }));
  assert.ok(portas.length > 0);
  const comPortas = api.Mobiliario.planejar(mapa, 3, { portas }).objetos;
  for (const o of comPortas.filter((p) => p.lado === 'cima')) {
    for (const p of portas) {
      if (Math.floor(p.frente / 16) === o.l) assert.ok(p.x <= o.x0 - 3 || p.x >= o.x1 + 3, 'objeto sobre a porta');
    }
  }
  const semArvores = api.Mobiliario.planejar(mapa, 3, { arvores: (l, c, lado) => lado === 'esq' || lado === 'dir' }).objetos;
  assert.ok(semArvores.length > 0 && semArvores.every((o) => o.lado === 'cima' || o.lado === 'baixo'));
});

test('editar uma célula distante não muda os objetos de um trecho', () => {
  const api = preparar();
  const mapa = api.cidade(24, 40);
  const antes = api.Mobiliario.planejar(mapa, 9).objetos;
  // Transforma um prédio do canto direito inferior em rua, bem longe do canto esquerdo.
  let editou = false;
  for (let l = 23; l >= 12 && !editou; l--) {
    for (let c = 39; c >= 30 && !editou; c--) {
      if (mapa.tipo(l, c) === api.PREDIO) { mapa.definir(l, c, api.RUA); editou = true; }
    }
  }
  assert.ok(editou);
  const depois = api.Mobiliario.planejar(mapa, 9).objetos;
  const regiao = (o) => o.l <= 8 && o.c <= 22;
  assert.ok(antes.filter(regiao).length > 0);
  assert.equal(resumo(depois.filter(regiao)), resumo(antes.filter(regiao)));
  assert.notEqual(depois.length, 0);
});

test('mapas pequenos, vazios ou sem calçada não quebram e não geram objetos fora do lugar', () => {
  const api = preparar();
  const { g, chamadas } = falso();
  for (const [linhas, colunas] of [[1, 1], [1, 5], [2, 2], [3, 3], [5, 5]]) {
    const mapa = new api.Mapa(linhas, colunas);
    assert.doesNotThrow(() => api.Mobiliario.desenhar(g, mapa, 1));
    const plano = api.Mobiliario.planejar(mapa, 1);
    for (const o of plano.objetos) assert.ok(api.via(mapa, o.l, o.c));
  }
  // Tudo prédio: não há rua nem calçada.
  const cheio = new api.Mapa(6, 6);
  cheio.celulas.fill(api.PREDIO);
  assert.equal(api.Mobiliario.planejar(cheio, 1).objetos.length, 0);
  // Tudo rua: só cruzamentos e vizinhos de cruzamento nos miolos; as bordas valem como calçada.
  const aberto = new api.Mapa(8, 8);
  assert.doesNotThrow(() => api.Mobiliario.desenhar(g, aberto, 2));
  assert.equal(api.Mobiliario.planejar(null, 1).objetos.length, 0);
  assert.ok(chamadas.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y) && c.w > 0 && c.h > 0));
});

test('pontos de ônibus: lista exportada com posição, sentido e vaga na rua', () => {
  const api = preparar();
  let achou = null;
  for (let semente = 1; semente < 60 && !achou; semente++) {
    const plano = api.Mobiliario.planejar(api.cidade(27, 35), semente);
    if (plano.pontosOnibus.length) achou = { plano, semente };
  }
  assert.ok(achou, 'nenhum ponto de ônibus em 60 sementes');
  const ponto = achou.plano.pontosOnibus[0];
  assert.ok(['cima', 'baixo'].includes(ponto.lado));
  assert.equal(ponto.eixo, 'h');
  assert.equal(Math.abs(ponto.sentido.dx), 1);
  assert.equal(ponto.sentido.dy, 0);
  assert.ok(Number.isFinite(ponto.x) && Number.isFinite(ponto.y));
  // A vaga fica no asfalto da própria célula (unidades 4 a 11 em y).
  const localY = ponto.y - ponto.l * 16;
  assert.ok(localY >= 4 && localY <= 12);
  const { g } = falso();
  api.Mobiliario.desenhar(g, api.cidade(27, 35), achou.semente);
  assert.equal(api.Mobiliario.pontosOnibus.length, achou.plano.pontosOnibus.length);
});

test('os sprites são retangulares e as cores não coincidem com materiais texturizados', () => {
  const api = preparar();
  for (const [nome, sp] of Object.entries(api.Mobiliario.SPRITES)) {
    assert.ok(sp.linhas.every((l) => l.length === sp.linhas[0].length), `sprite ${nome} irregular`);
    for (const letra of new Set(sp.linhas.join(''))) {
      if (letra !== '.') assert.ok(api.Mobiliario.PALETA[letra], `cor ${letra} de ${nome} sem paleta`);
    }
  }
  const cores = Object.values(api.Mobiliario.PALETA);
  assert.ok(api.materiais.length > 0, 'cenario.js deveria carregar no vm');
  for (const m of api.materiais) assert.ok(!cores.includes(m), `cor ${m} coincide com material`);
});

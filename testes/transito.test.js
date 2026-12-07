const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

/** Gerador pseudoaleatório fixo (mulberry32): mesmos sorteios a cada execução. */
function gerador(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Contexto vm sem DOM, com Math.random determinístico. */
function preparar(semente = 7) {
  const math = Object.create(Math);
  math.random = gerador(semente);
  const chamadas = [];
  // Canvas de mentira: só para provar que o desenho não lança exceção nem precisa de DOM de verdade.
  const falso = () => ({
    width: 0, height: 0,
    getContext: () => new Proxy({}, { get: (alvo, nome) => (nome in alvo ? alvo[nome] : () => chamadas.push(String(nome))), set: (alvo, nome, v) => { alvo[nome] = v; return true; } }),
  });
  const contexto = vm.createContext({ Math: math, document: { createElement: falso } });
  for (const arquivo of ['grafo', 'cidade', 'mapa', 'transito']) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', `${arquivo}.js`), 'utf8'), contexto);
  }
  const api = vm.runInContext('({ Transito, Mapa, RUA, PREDIO, BARREIRA })', contexto);
  api.chamadas = chamadas;
  api.aleatorio = math.random;
  return api;
}

/** Cidade gerada pelo próprio jogo (avenidas, becos e barreiras), com sorteio fixo. */
function cidade(api, linhas = 21, colunas = 27, semente = 3) {
  const mapa = new api.Mapa(linhas, colunas);
  mapa.gerarCidade(0.06, 0.03, gerador(semente));
  return mapa;
}

/** Cruz de ruas num mapa de lotes: o cruzamento (4, 4) tem os quatro cantos com calçada. */
function cruz(api, n = 9) {
  const mapa = new api.Mapa(n, n);
  mapa.celulas.fill(api.PREDIO);
  const m = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    mapa.definir(m, i, api.RUA);
    mapa.definir(i, m, api.RUA);
  }
  return mapa;
}

function simular(api, estado, mapa, segundos, passo = 0.05, verificar = null) {
  for (let t = 0; t < segundos; t += passo) {
    api.Transito.atualizar(estado, mapa, passo);
    if (verificar) verificar(estado, t);
  }
}

const dentroDaCelula = (k) => k.x >= k.c * 16 - 0.01 && k.x <= (k.c + 1) * 16 + 0.01 && k.y >= k.l * 16 - 0.01 && k.y <= (k.l + 1) * 16 + 0.01;

test('carros só andam em células de rua e nunca atravessam barreira ou prédio', () => {
  const api = preparar();
  const mapa = cidade(api);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  assert.ok(estado.carros.length >= 10, `poucos carros: ${estado.carros.length}`);
  const visitadas = new Set();
  simular(api, estado, mapa, 150, 0.05, () => {
    for (const k of estado.carros) {
      assert.equal(mapa.tipo(k.l, k.c), api.RUA, `carro fora da rua em (${k.l}, ${k.c})`);
      assert.ok(dentroDaCelula(k), `carro fora da própria célula: ${k.x}, ${k.y}`);
      visitadas.add(mapa.id(k.l, k.c));
    }
  });
  assert.ok(visitadas.size > 40, 'os carros deveriam circular por boa parte das ruas');
});

test('densidade proporcional ao número de ruas, com teto', () => {
  const api = preparar();
  const pequeno = api.Transito.criar(cidade(api, 11, 13));
  const grande = api.Transito.criar(cidade(api, 40, 70));
  assert.ok(pequeno.carros.length < grande.carros.length);
  assert.ok(grande.carros.length <= 30);
  assert.ok(pequeno.carros.length >= 1);
});

test('mão direita: cada sentido anda na sua faixa, a 2 unidades do centro', () => {
  const api = preparar();
  const mapa = cruz(api, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  estado.semaforos = [];
  estado.semaforoPorId = new Map();
  // Ruas retas longe do cruzamento: o carro mantém o sentido sem virar
  const esperado = [
    [0, 4, 0, (k) => Math.abs(k.y - (4 * 16 + 10)) < 0.01],
    [4, 4, 2, (k) => Math.abs(k.y - (4 * 16 + 6)) < 0.01],
  ];
  const direita = api.Transito.adicionarCarro(estado, mapa, 4, 0, 0, 2, { dout: 0, v: 0, vmax: 1 });
  const esquerda = api.Transito.adicionarCarro(estado, mapa, 4, 8, 2, 2, { dout: 2, v: 0, vmax: 1 });
  const baixo = api.Transito.adicionarCarro(estado, mapa, 0, 4, 1, 2, { dout: 1, v: 0, vmax: 1 });
  const cima = api.Transito.adicionarCarro(estado, mapa, 8, 4, 3, 2, { dout: 3, v: 0, vmax: 1 });
  assert.ok(esperado.length && direita && esquerda && baixo && cima);
  for (let i = 0; i < 6; i++) api.Transito.atualizar(estado, mapa, 0.05);
  assert.ok(Math.abs(direita.y - (4 * 16 + 10)) < 0.01, `direita y=${direita.y}`);
  assert.ok(Math.abs(esquerda.y - (4 * 16 + 6)) < 0.01, `esquerda y=${esquerda.y}`);
  assert.ok(Math.abs(baixo.x - (4 * 16 + 6)) < 0.01, `baixo x=${baixo.x}`);
  assert.ok(Math.abs(cima.x - (4 * 16 + 10)) < 0.01, `cima x=${cima.x}`);
  assert.deepEqual([direita.dir, esquerda.dir, baixo.dir, cima.dir], [0, 2, 1, 3]);
});

test('semáforos só em cruzamentos reais (rua com saída nos dois eixos), nunca em retas, esquinas ou barreiras', () => {
  const api = preparar();
  const mapa = cidade(api, 25, 30, 11);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  assert.ok(estado.semaforos.length > 5);
  const vizinhosRua = (l, c) => [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dl, dc]) => mapa.ehRua(l + dl, c + dc)).length;
  for (const s of estado.semaforos) {
    assert.equal(mapa.tipo(s.l, s.c), api.RUA);
    assert.ok(vizinhosRua(s.l, s.c) >= 3, `semáforo sem cruzamento em (${s.l}, ${s.c})`);
    assert.ok(s.postos.length >= 1 && s.postos.length <= 4);
  }
  // E todo cruzamento real com calçada em todos os sentidos ganhou um semáforo
  const comSemaforo = new Set(estado.semaforos.map((s) => mapa.id(s.l, s.c)));
  const cantos = api.Transito.cantosDeSemaforo(mapa);
  assert.ok(cantos.length >= estado.semaforos.length);
  for (const k of cantos) assert.ok(comSemaforo.has(mapa.id(k.l, k.c)));
  // Rua reta e esquina não têm semáforo
  const reta = new api.Mapa(5, 5);
  reta.celulas.fill(api.PREDIO);
  for (let c = 0; c < 5; c++) reta.definir(2, c, api.RUA);
  reta.definir(1, 4, api.RUA);
  assert.equal(api.Transito.criar(reta, { chanceSemaforo: 1 }).semaforos.length, 0);
});

test('cruzamento cercado de ruas, sem calçada, fica sem semáforo (e sem poste no asfalto)', () => {
  const api = preparar();
  const mapa = new api.Mapa(7, 7); // tudo rua: só as bordas do mapa têm calçada
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  const interiores = (l) => l.filter((k) => k.l > 0 && k.l < 6 && k.c > 0 && k.c < 6);
  assert.equal(interiores(estado.semaforos).length, 0);
  assert.equal(interiores(api.Transito.cantosDeSemaforo(mapa)).length, 0);
  assert.equal(estado.semaforos.length, 0, 'bordas do mapa não têm semáforo');
});

test('ciclo: verde, amarelo, vermelho, com todos-vermelhos, e nunca verde para os dois eixos', () => {
  const api = preparar();
  const T = api.Transito;
  for (const deslocamento of [0, 3.3, 8.5, 12.9]) {
    let anterior = null;
    let todosVermelhos = 0;
    let maiorTodosVermelhos = 0;
    const sequenciaH = [];
    for (let t = 0; t < 2 * T.CICLO; t += 0.05) {
      const f = T.fasesDoCiclo(t, deslocamento);
      assert.ok(!(f.h !== 'vermelho' && f.v !== 'vermelho'), `dois eixos liberados em t=${t}`);
      assert.ok(['verde', 'amarelo', 'vermelho'].includes(f.h) && ['verde', 'amarelo', 'vermelho'].includes(f.v));
      if (f.h === 'vermelho' && f.v === 'vermelho') {
        todosVermelhos += 0.05;
        maiorTodosVermelhos = Math.max(maiorTodosVermelhos, todosVermelhos);
      } else todosVermelhos = 0;
      if (anterior) {
        // Depois de verde só vem amarelo; depois de amarelo só vermelho (em cada eixo)
        for (const eixo of ['h', 'v']) {
          if (anterior[eixo] === 'verde') assert.notEqual(f[eixo], 'vermelho', 'verde passou direto para vermelho');
          if (anterior[eixo] === 'amarelo') assert.notEqual(f[eixo], 'verde', 'amarelo voltou para verde');
          if (anterior[eixo] === 'vermelho') assert.notEqual(f[eixo], 'amarelo', 'vermelho passou por amarelo');
        }
      }
      if (!sequenciaH.length || sequenciaH[sequenciaH.length - 1] !== f.h) sequenciaH.push(f.h);
      anterior = f;
    }
    assert.ok(maiorTodosVermelhos >= T.TODOS_VERMELHOS - 0.06, `pouco tempo de todos-vermelhos: ${maiorTodosVermelhos}`);
    // O eixo horizontal completa verde -> amarelo -> vermelho pelo menos duas vezes em dois ciclos
    const texto = sequenciaH.join('>');
    assert.ok(/verde>amarelo>vermelho/.test(texto), texto);
  }
  // As fases dos cruzamentos não estão todas sincronizadas
  const estado = api.Transito.criar(cidade(api, 25, 30, 11));
  assert.ok(new Set(estado.semaforos.map((s) => Math.round(s.deslocamento))).size > 3);
});

test('param no vermelho antes da linha de retenção e seguem quando abre', () => {
  const api = preparar();
  const mapa = cruz(api, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  assert.equal(estado.semaforos.length, 1);
  const sem = estado.semaforos[0];
  assert.equal(sem.id, mapa.id(4, 4));
  // Eixo vertical verde (6 s) e depois todos-vermelhos: o horizontal fica vermelho nos primeiros ~8 s
  sem.deslocamento = api.Transito.VERDE + api.Transito.AMARELO + api.Transito.TODOS_VERMELHOS + 0.1;
  estado.t = 0;
  const carro = api.Transito.adicionarCarro(estado, mapa, 4, 1, 0, 0, { dout: 0, v: 15, vmax: 18, tipo: 'sedan' });
  const linha = 4 * 16 - 5.5; // a frente para 5,5 unidades antes da célula do cruzamento
  let parouTempo = 0;
  simular(api, estado, mapa, 7.5, 0.02, () => {
    assert.ok(carro.x + carro.comp / 2 <= linha + 0.05, `passou da linha: frente em ${carro.x + carro.comp / 2}`);
    if (carro.v < 0.05) parouTempo += 0.02;
  });
  assert.ok(parouTempo > 2.5, `deveria ficar parado esperando: ${parouTempo}`);
  assert.ok(carro.x + carro.comp / 2 > linha - 1.5, 'deveria parar perto da linha');
  // Abre o sinal: o carro atravessa o cruzamento
  simular(api, estado, mapa, 6, 0.02);
  assert.ok(carro.c >= 4, `não seguiu depois do verde: coluna ${carro.c}`);
});

test('amarelo: quem consegue parar para, quem já está em cima passa', () => {
  const api = preparar();
  const mapa = cruz(api, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  const sem = estado.semaforos[0];
  // Horizontal em amarelo logo no início
  sem.deslocamento = api.Transito.VERDE + 0.01 - 0; // u = 6.01..: amarelo
  estado.t = 0;
  const longe = api.Transito.adicionarCarro(estado, mapa, 4, 0, 0, 0, { dout: 0, v: 15, vmax: 18 });
  const perto = api.Transito.adicionarCarro(estado, mapa, 4, 3, 0, 12, { dout: 0, v: 18, vmax: 18 });
  simular(api, estado, mapa, 1.2, 0.02);
  assert.ok(perto.c >= 4 || perto.x > 4 * 16, 'o carro colado no cruzamento deveria passar no amarelo');
  assert.ok(longe.x < 4 * 16 - 5, 'o carro distante deveria frear no amarelo');
});

test('carros na mesma faixa não se sobrepõem (fila no semáforo e trânsito livre)', () => {
  const api = preparar();
  const mapa = cruz(api, 11);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  const sem = estado.semaforos[0];
  sem.deslocamento = api.Transito.VERDE + api.Transito.AMARELO + api.Transito.TODOS_VERMELHOS + 0.1; // horizontal fechado
  estado.t = 0;
  [2, 14, 27, 42].forEach((s, i) => { // posição ao longo da rua, em unidades: nenhum par começa colado
    api.Transito.adicionarCarro(estado, mapa, 5, Math.floor(s / 16), 0, s % 16, { dout: 0, v: 16, vmax: 19, tipo: ['sedan', 'van', 'hatch', 'onibus'][i] });
  });
  const minimo = (a, b) => (a.comp + b.comp) / 2;
  simular(api, estado, mapa, 7.5, 0.02, () => { // ainda vermelho para o eixo horizontal
    for (const a of estado.carros) {
      for (const b of estado.carros) {
        if (a === b || a.dir !== b.dir || Math.abs(a.y - b.y) > 0.5 || a.dir !== 0) continue;
        if (b.x > a.x) assert.ok(b.x - a.x >= minimo(a, b) - 0.01, `sobreposição: ${a.x} e ${b.x}`);
      }
    }
  });
  // A fila encostou no semáforo sem ninguém passar da linha
  const linha = 5 * 16 - 5.5;
  for (const k of estado.carros) assert.ok(k.x + k.comp / 2 <= linha + 0.1 || k.c > 5);
});

test('em uma cidade inteira, carros na mesma faixa e direção mantêm distância', () => {
  const api = preparar();
  const mapa = cidade(api, 21, 27, 5);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  let violacoes = 0;
  let comparacoes = 0;
  simular(api, estado, mapa, 120, 0.05, () => {
    for (let i = 0; i < estado.carros.length; i++) {
      for (let j = i + 1; j < estado.carros.length; j++) {
        const a = estado.carros[i];
        const b = estado.carros[j];
        const alinhados = a.tx * b.tx + a.ty * b.ty > 0.99;
        const lateral = Math.abs((b.x - a.x) * a.ty - (b.y - a.y) * a.tx);
        if (!alinhados || lateral > 0.6) continue;
        comparacoes++;
        const frente = Math.abs((b.x - a.x) * a.tx + (b.y - a.y) * a.ty);
        if (frente < (a.comp + b.comp) / 2 - 0.3) violacoes++;
      }
    }
  });
  assert.ok(comparacoes > 100);
  assert.ok(violacoes <= comparacoes * 0.002, `${violacoes} sobreposições em ${comparacoes} comparações`);
});

test('retorno só em beco sem saída: a rua morre e o carro volta pela outra faixa', () => {
  const api = preparar();
  const mapa = new api.Mapa(3, 6);
  mapa.celulas.fill(api.PREDIO);
  for (let c = 0; c < 6; c++) mapa.definir(1, c, api.RUA);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  const carro = api.Transito.adicionarCarro(estado, mapa, 1, 0, 0, 0, { dout: 0, v: 15, vmax: 18 });
  let virou = false;
  simular(api, estado, mapa, 30, 0.05, () => {
    assert.equal(mapa.tipo(carro.l, carro.c), api.RUA);
    assert.ok(dentroDaCelula(carro));
    if (carro.dir === 2 && carro.c < 5) virou = true;
    // No meio da rua nunca há retorno: a direção só muda nas pontas
    if (carro.c > 0 && carro.c < 5) assert.ok(carro.dir === 0 || carro.dir === 2);
  });
  assert.ok(virou, 'o carro deveria fazer o retorno no fim da rua');
});

test('em esquinas com saída, o carro vira por sorteio e nunca faz meia-volta', () => {
  const api = preparar();
  const mapa = cruz(api, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  estado.carros = [];
  estado.semaforos = [];
  estado.semaforoPorId = new Map();
  const direcoes = new Set();
  for (let i = 0; i < 40; i++) {
    const k = api.Transito.adicionarCarro(estado, mapa, 4, 4, 0, 0, { v: 10, vmax: 18 });
    direcoes.add(k.dout);
    assert.notEqual(k.dout, 2, 'meia-volta num cruzamento aberto');
    estado.carros = [];
  }
  assert.ok(direcoes.size >= 2, 'deveria sortear mais de uma saída');
});

test('ajustar depois de barreira nova: nenhum carro fica em célula inválida', () => {
  const api = preparar();
  const mapa = cidade(api, 21, 27, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  simular(api, estado, mapa, 20);
  // Barreiras (e um prédio) exatamente sob alguns carros e à frente de outros
  const alvos = estado.carros.slice(0, 8);
  for (const k of alvos.slice(0, 5)) mapa.definir(k.l, k.c, api.BARREIRA);
  for (const k of alvos.slice(5)) {
    const dl = [0, 1, 0, -1][k.dout];
    const dc = [1, 0, -1, 0][k.dout];
    if (mapa.ehRua(k.l + dl, k.c + dc)) mapa.definir(k.l + dl, k.c + dc, api.BARREIRA);
  }
  mapa.definir(alvos[0].l, alvos[0].c, api.PREDIO);
  api.Transito.ajustar(estado, mapa);
  for (const k of estado.carros) assert.equal(mapa.tipo(k.l, k.c), api.RUA);
  // O trânsito continua válido durante a simulação seguinte, sem atravessar as novas barreiras
  simular(api, estado, mapa, 60, 0.05, () => {
    for (const k of estado.carros) {
      assert.equal(mapa.tipo(k.l, k.c), api.RUA);
      assert.ok(dentroDaCelula(k));
    }
  });
  // E os semáforos acompanham o mapa editado
  const reconstruido = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  assert.deepEqual(estado.semaforos.map((s) => s.id).sort((a, b) => a - b), reconstruido.semaforos.map((s) => s.id).sort((a, b) => a - b));
});

test('ajustar preserva carros e fases dos semáforos que continuam válidos', () => {
  const api = preparar();
  const mapa = cidade(api, 21, 27, 9);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  simular(api, estado, mapa, 5);
  const ids = estado.carros.map((k) => k.id);
  const fases = new Map(estado.semaforos.map((s) => [s.id, s.deslocamento]));
  api.Transito.ajustar(estado, mapa); // nada mudou
  assert.deepEqual(estado.carros.map((k) => k.id), ids);
  for (const s of estado.semaforos) assert.equal(s.deslocamento, fases.get(s.id));
  // Tirar uma barreira cria cruzamento novo: ganha semáforo sem mexer nos demais
  const barreira = mapa.celulas.findIndex((t) => t === api.BARREIRA);
  if (barreira >= 0) {
    mapa.celulas[barreira] = api.RUA;
    api.Transito.ajustar(estado, mapa);
    for (const s of estado.semaforos) if (fases.has(s.id)) assert.equal(s.deslocamento, fases.get(s.id));
  }
});

test('mapa sem ruas, 1x1 e mapa de tamanho zero não quebram', () => {
  const api = preparar();
  const semRuas = new api.Mapa(6, 6);
  semRuas.celulas.fill(api.PREDIO);
  const estado = api.Transito.criar(semRuas);
  assert.equal(estado.carros.length, 0);
  assert.equal(estado.semaforos.length, 0);
  simular(api, estado, semRuas, 5);
  api.Transito.ajustar(estado, semRuas);
  api.Transito.desenhar(new Proxy({}, { get: () => () => {}, set: () => true }), estado, 4);

  const barreiras = new api.Mapa(6, 6);
  barreiras.celulas.fill(api.BARREIRA);
  assert.equal(api.Transito.criar(barreiras, { chanceSemaforo: 1 }).carros.length, 0);

  const um = new api.Mapa(1, 1);
  const estadoUm = api.Transito.criar(um, { chanceSemaforo: 1 });
  const k = api.Transito.adicionarCarro(estadoUm, um, 0, 0, 0, 3, { v: 10 });
  simular(api, estadoUm, um, 20, 0.05, () => assert.ok(dentroDaCelula(k)));
  api.Transito.ajustar(estadoUm, um);
  um.definir(0, 0, api.PREDIO);
  api.Transito.ajustar(estadoUm, um);
  assert.equal(estadoUm.carros.length, 0);

  const vazio = new api.Mapa(0, 0);
  const estadoVazio = api.Transito.criar(vazio, { chanceSemaforo: 1 });
  api.Transito.atualizar(estadoVazio, vazio, 0.1);
  api.Transito.ajustar(estadoVazio, vazio);
  // Entradas inválidas nunca lançam exceção
  api.Transito.atualizar(null, vazio, 0.1);
  api.Transito.ajustar(null, null);
  api.Transito.desenhar(null, null, 4);
  api.Transito.criar(null, { chanceSemaforo: 1 });
});

test('mapa que fica sem ruas remove os carros, e voltar a ter ruas repovoa', () => {
  const api = preparar();
  const mapa = cidade(api, 21, 27, 2);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  const copia = [...mapa.celulas];
  mapa.celulas.fill(api.PREDIO);
  api.Transito.ajustar(estado, mapa);
  assert.equal(estado.carros.length, 0);
  assert.equal(estado.semaforos.length, 0);
  simular(api, estado, mapa, 2);
  mapa.celulas.splice(0, copia.length, ...copia);
  api.Transito.ajustar(estado, mapa);
  assert.ok(estado.carros.length > 5);
});

test('redimensionar troca o mapa: o estado recomeça no novo tamanho', () => {
  const api = preparar();
  const a = cidade(api, 21, 27, 2);
  const estado = api.Transito.criar(a, { chanceSemaforo: 1 });
  const b = cidade(api, 15, 20, 4);
  api.Transito.atualizar(estado, b, 0.05); // atualizar já percebe o outro tamanho
  assert.equal(estado.linhas, 15);
  assert.equal(estado.colunas, 20);
  for (const k of estado.carros) assert.equal(b.tipo(k.l, k.c), api.RUA);
  simular(api, estado, b, 30, 0.05, () => {
    for (const k of estado.carros) assert.ok(k.l < 15 && k.c < 20);
  });
});

test('só enfeite: o mapa não é alterado e o desenho usa só cores apagadas nos carros', () => {
  const api = preparar();
  const mapa = cidade(api);
  const antes = JSON.stringify(mapa.celulas);
  const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
  simular(api, estado, mapa, 30);
  api.ajustar = api.Transito.ajustar(estado, mapa);
  const ctx = new Proxy({}, { get: (alvo, nome) => (nome in alvo ? alvo[nome] : () => {}), set: (alvo, nome, v) => { alvo[nome] = v; return true; } });
  api.Transito.desenhar(ctx, estado, 4);
  assert.equal(JSON.stringify(mapa.celulas), antes);
  // Nenhuma cor de carro é vermelho nem azul vivo (para não lembrar BFS e DFS)
  for (const cor of api.Transito.CORES) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    assert.ok(max - min < 70, `${cor} é saturada demais`);
  }
});

test('determinismo: o mesmo sorteio gera o mesmo trânsito', () => {
  const rodar = () => {
    const api = preparar(42);
    const mapa = cidade(api);
    const estado = api.Transito.criar(mapa, { chanceSemaforo: 1 });
    simular(api, estado, mapa, 30);
    return JSON.stringify(estado.carros.map((k) => [k.id, k.tipo, k.cor, Math.round(k.x * 100), Math.round(k.y * 100)]));
  };
  assert.equal(rodar(), rodar());
});

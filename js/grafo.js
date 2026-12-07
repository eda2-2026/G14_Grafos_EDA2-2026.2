/**
 * grafo.js
 *
 * Estrutura de grafo e os algoritmos de busca: em largura (BFS) e em profundidade (DFS).
 * Este arquivo não sabe nada de carrinho, canvas ou mapa: é só o grafo.
 */

/**
 * Grafo não direcionado e não ponderado, representado por lista de adjacência.
 * Cada vértice é identificado por um número inteiro.
 */
class Grafo {
  constructor() {
    // vértice -> lista de vizinhos
    this.adj = new Map();
  }

  adicionarVertice(v) {
    if (!this.adj.has(v)) this.adj.set(v, []);
  }

  /** Aresta não direcionada: u conhece v e v conhece u. */
  adicionarAresta(u, v) {
    this.adicionarVertice(u);
    this.adicionarVertice(v);
    this.adj.get(u).push(v);
    this.adj.get(v).push(u);
  }

  temVertice(v) {
    return this.adj.has(v);
  }

  vizinhos(v) {
    return this.adj.get(v) || [];
  }

  get numVertices() {
    return this.adj.size;
  }

  get numArestas() {
    let soma = 0;
    for (const lista of this.adj.values()) soma += lista.length;
    return soma / 2; // cada aresta aparece nas listas das duas pontas
  }
}

/**
 * Busca em Largura (BFS) de `origem` até `destino`.
 *
 * A BFS visita os vértices em "camadas": primeiro todos a distância 1 da
 * origem, depois todos a distância 2, e assim por diante. Por isso, num grafo
 * sem pesos, a primeira vez que ela alcança o destino é pelo caminho com o
 * menor número de arestas.
 *
 * Complexidade: O(V + E).
 *
 * @returns {{
 *   caminho: number[],            // vértices de origem até destino ([] se não houver caminho)
 *   ordemVisita: number[],        // ordem em que os vértices saíram da fila (usado na animação)
 *   distancia: Map<number,number>, // distância em arestas até a origem
 *   pai: Map<number,number|null>, // árvore de descoberta
 *   eventos: object[]             // operações reais da fila/pilha, sem copiar seu conteúdo
 * }}
 */
function bfs(grafo, origem, destino) {
  const distancia = new Map();
  const pai = new Map();
  const ordemVisita = [];
  const eventos = [];

  if (!grafo.temVertice(origem) || !grafo.temVertice(destino)) {
    return { caminho: [], ordemVisita, distancia, pai, eventos };
  }

  // Fila implementada com array + índice da frente,
  // para não usar shift() (que custa O(n) a cada remoção).
  const fila = [origem];
  let frente = 0;
  distancia.set(origem, 0);
  pai.set(origem, null);
  eventos.push({ tipo: 'descobrir', vertice: origem });

  while (frente < fila.length) {
    const u = fila[frente++];
    ordemVisita.push(u);
    eventos.push({ tipo: 'visitar', vertice: u });

    if (u === destino) break; // achou: não precisa explorar o resto

    for (const v of grafo.vizinhos(u)) {
      if (!distancia.has(v)) {
        distancia.set(v, distancia.get(u) + 1);
        pai.set(v, u);
        fila.push(v);
        eventos.push({ tipo: 'descobrir', vertice: v, de: u });
      }
    }
  }

  return { caminho: reconstruirCaminho(pai, destino), ordemVisita, distancia, pai, eventos };
}

/**
 * Busca em Profundidade (DFS) de `origem` até `destino`, na versão recursiva
 * vista em aula (DFS Visit).
 *
 * A DFS pega um vizinho e vai embora por ele, sem respeitar camadas, até cair
 * num beco sem saída. Aí ela faz backtracking: volta para quem a chamou e
 * tenta o próximo vizinho. Ela também acha um caminho até o destino, mas
 * NÃO garante que seja o menor: é isso que o jogo compara com a BFS.
 *
 * Complexidade: O(V + E), a mesma da BFS (só muda a ordem de visita).
 *
 * Obs.: cada chamada recursiva ocupa espaço na pilha de execução. Nos mapas do
 * jogo (poucas centenas de vértices) isso não é problema; num grafo com milhões
 * de vértices o ideal seria trocar a recursão por uma pilha explícita.
 *
 * @returns o mesmo formato da bfs(), mas `distancia` aqui é a profundidade de
 *          cada vértice na árvore da DFS (não é a menor distância até a origem).
 */
function dfs(grafo, origem, destino) {
  const visitado = new Set();
  const distancia = new Map();
  const pai = new Map();
  const ordemVisita = [];
  const eventos = [];

  if (!grafo.temVertice(origem) || !grafo.temVertice(destino)) {
    return { caminho: [], ordemVisita, distancia, pai, eventos };
  }

  // Retorna true quando acha o destino, para todas as chamadas pararem.
  function dfsVisit(u) {
    visitado.add(u);
    eventos.push({ tipo: 'descobrir', vertice: u, de: pai.get(u) });
    ordemVisita.push(u);
    eventos.push({ tipo: 'visitar', vertice: u });
    if (u === destino) return true;

    for (const v of grafo.vizinhos(u)) {
      if (!visitado.has(v)) {
        pai.set(v, u); // aresta u-v entra na árvore da DFS
        distancia.set(v, distancia.get(u) + 1);
        if (dfsVisit(v)) return true;
        eventos.push({ tipo: 'voltar', vertice: u, de: v });
      }
    }
    return false; // beco sem saída: volta para quem chamou (backtracking)
  }

  distancia.set(origem, 0);
  pai.set(origem, null);
  if (!dfsVisit(origem)) eventos.push({ tipo: 'encerrar', vertice: origem });

  return { caminho: reconstruirCaminho(pai, destino), ordemVisita, distancia, pai, eventos };
}

/** Segue os "pais" do destino até a origem e inverte, montando o caminho. */
function reconstruirCaminho(pai, destino) {
  if (!pai.has(destino)) return [];
  const caminho = [];
  for (let v = destino; v !== null; v = pai.get(v)) caminho.push(v);
  return caminho.reverse();
}

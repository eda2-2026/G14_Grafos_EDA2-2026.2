<<<<<<< HEAD
<h1 align="center">Rota Urbana</h1>
=======
<h1 align="center">Corrida de Carrinhos</h1>
>>>>>>> 7710bec1d0619b789131da2a4ea2334c5db662e3

<p align="center">
  Jogo em pixel art para visualizar buscas em grafos pelas ruas de uma cidade<br>
  e comparar, na prática, a busca em largura (BFS) e a busca em profundidade (DFS).
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tema-Grafos-4e6541?style=flat-square" alt="Tema: Grafos">
  <img src="https://img.shields.io/badge/Busca-BFS%20%C3%97%20DFS-e63946?style=flat-square" alt="Busca: BFS × DFS">
  <img src="https://img.shields.io/badge/Complexidade-O(V%20%2B%20E)-6f42c1?style=flat-square" alt="Complexidade O(V + E)">
  <img src="https://img.shields.io/badge/Visual-Pixel%20Art-c49251?style=flat-square" alt="Visual em pixel art">
  <img src="https://img.shields.io/badge/Interface-HTML%20%7C%20CSS%20%7C%20JavaScript-f3c65e?style=flat-square" alt="HTML, CSS e JavaScript">
</p>

---

- Link para apresentação: _(adicionar)_

---

## Sobre o projeto

<<<<<<< HEAD
**Rota Urbana** é um trabalho da disciplina **Estruturas de Dados 2 (2026.2)** da Universidade de Brasília - FCTE.
=======
**Corrida de Carrinhos** é um trabalho da disciplina **Estruturas de Dados 2 (2026.2)** da Universidade de Brasília - FCTE.
>>>>>>> 7710bec1d0619b789131da2a4ea2334c5db662e3

A aplicação transforma uma cidade em um grafo e compara duas estratégias de busca para levar um carrinho do ponto A ao ponto B:

- **Busca em largura (BFS) - `O(V + E)`**
- **Busca em profundidade (DFS) - `O(V + E)`**

As duas estratégias recebem o **mesmo grafo, a mesma origem e o mesmo destino**, permitindo comparar de forma coerente:

- caminho encontrado;
- tamanho do caminho;
- quantidade de vértices visitados.

A aplicação roda no navegador e mostra a busca explorando a cidade e o carrinho percorrendo o caminho encontrado.

---

## Integrantes

<div align="center">

| [<img src="https://res.cloudinary.com/dll5ypaj7/image/fetch/f_auto,w_300,h_300,c_fill,r_30,bo_2px_solid_rgb:2d333b/https://github.com/arthurrochamoreira.png" width="200">](https://github.com/arthurrochamoreira)<br><nobr><sub style="font-size: 160%;">Arthur Moreira</sub></nobr> | [<img src="https://res.cloudinary.com/dll5ypaj7/image/fetch/f_auto,w_300,h_300,c_fill,r_30,bo_2px_solid_rgb:2d333b/https://github.com/dev-LucasDpaula.png" width="200">](https://github.com/dev-LucasDpaula)<br><nobr><sub style="font-size: 160%;">Lucas D. Paula</sub></nobr> |
| :---: | :---: |
| 21/1030658 | 24/1011386 |

</div>

---

## Demonstração

<p align="center">
  <img src="assets/demonstracao.gif" alt="Carrinhos da BFS e da DFS correndo do ponto A ao ponto B" width="960">
</p>

<p align="center">
  <sub>Modo <b>Corrida</b>: as duas buscas exploram a mesma cidade e depois os carrinhos saem juntos. A BFS chega em 64 passos; a DFS, em 122.</sub>
</p>

---

## Como a cidade vira um grafo

A cidade é uma grade de ruas, prédios e barreiras (cones de obra). Por trás dela existe um **grafo não direcionado e não ponderado**, representado por **lista de adjacência**:

| Elemento da cidade | No grafo |
| :--- | :--- |
| **Rua** | Vértice |
| **Duas ruas vizinhas** | Aresta |
| **Prédios e barreiras** | Ficam fora do grafo |

Fluxo simplificado:

```text
Grade da cidade
      ↓
js/mapa.js
      ↓
Grafo (lista de adjacência)
      ↓
BFS / DFS
      ↓
caminho + ordem de visita
      ↓
animação no canvas
```

---

## Algoritmos implementados

| Algoritmo | Complexidade | Estrutura auxiliar | Menor caminho |
| :--- | :---: | :--- | :---: |
| **BFS** | `O(V + E)` | Fila | Sim |
| **DFS** | `O(V + E)` | Pilha de recursão | Não |

### Busca em largura (BFS)

A BFS visita os vértices em camadas: primeiro os que estão a 1 passo da origem, depois os que estão a 2, e assim por diante.

```text
origem
  ↓
camada 1  →  camada 2  →  camada 3  →  ...
```

Como o grafo não tem pesos, a primeira vez que a BFS chega ao destino é pelo **menor caminho**, medido em número de arestas.

### Busca em profundidade (DFS)

A DFS segue uma rua até cair num beco sem saída e só então volta (backtracking) para tentar o próximo vizinho.

```text
origem → v1 → v2 → v3 → beco sem saída
                 ↑
          volta e tenta outro vizinho
```

Ela também chega ao destino, mas **não garante o menor caminho**. É essa diferença que o jogo mostra.

### Comparação entre os algoritmos

As duas buscas custam `O(V + E)`: o que muda é a **ordem de visita**, e por isso o caminho encontrado e o número de vértices visitados podem ser diferentes.

No modo **Corrida**, os dois carrinhos saem juntos, o vermelho da BFS e o azul da DFS. O da BFS sempre chega primeiro ou empata.

---

## Como usar

1. Escolha o modo: **BFS**, **DFS** ou **Corrida**.
2. Clique em **Achar caminho** (ou aperte `Espaço`) e acompanhe a busca explorando a cidade e o carrinho indo até o B.
3. Com **Barreira**, clique ou arraste nas ruas para colocar ou tirar barreiras (clique de novo no botão para desligar a ferramenta). Com **Ponto A** e **Ponto B**, mude a saída e a chegada.
4. Use **Nova cidade** para gerar outro mapa, **Reiniciar** para voltar ao início na mesma cidade, **Tirar barreiras** para limpar o mapa, **Grafo** para ver os vértices e as arestas, e **Velocidade** para acelerar a animação.
5. Aproxime o mapa com a roda do mouse ou os botões **+ / −**. Para arrastar, selecione **Mover mapa** ou segure o botão direito/do meio. No celular, arraste com um dedo e use dois dedos para dar zoom. **Enquadrar** volta à visão completa.

Acima do mapa, uma barra de contadores mostra o número de vértices e arestas do grafo e compara quantos vértices cada busca visitou e o tamanho do caminho que cada uma achou.

---

## Estrutura do projeto

```text
G14_Grafos_EDA2-2026.2/
│
├── index.html
├── css/
│   └── style.css
│
├── js/
│   ├── grafo.js
│   ├── mapa.js
│   ├── jogo.js
│   ├── cenario.js
│   ├── sprites.js
│   └── ...
│
├── assets/
│   ├── cenario/          tiles do terreno e da fonte
│   ├── vegetacao/        árvores, arbustos e pedras
│   ├── veiculos/         carrinhos
│   └── tipografia/       fonte de pixel
├── ferramentas/
├── testes/
└── README.md
```

### Responsabilidades principais

| Arquivo | Responsabilidade |
| :--- | :--- |
| `js/grafo.js` | Grafo (lista de adjacência), BFS e DFS |
| `js/mapa.js` | Grade da cidade e conversão em grafo |
| `js/jogo.js` | Canvas, animação dos carrinhos, corrida e controles |
| `js/cenario.js` | Desenho da cidade: ruas, calçadas, terrenos e barreiras |
| `js/sprites.js` | Sprites de 32 x 32: carrinhos, barreiras, placas e árvores |
| `js/vegetacao.js` | Recorte das árvores, arbustos e pedras dos atlas de `assets/vegetacao/` |
| `js/visao-mapa.js` | Zoom e arraste do mapa |
| `ferramentas/` | Scripts que geram os sprites e os dados em `.js` |
| `testes/` | Testes automatizados |

---

## Tecnologias utilizadas

- **HTML, CSS e JavaScript** - sem frameworks e sem dependências
- **Canvas 2D** - desenho do mapa e dos carrinhos em pixel art
- **Node.js** - execução dos testes (`node:test`) e dos scripts de `ferramentas/`

---

## Guia de instalação

### 1. Clone o repositório

```bash
git clone https://github.com/eda2-2026/G14_Grafos_EDA2-2026.2.git
cd G14_Grafos_EDA2-2026.2
```

### 2. Execute

Não precisa instalar nada, só ter um navegador. Abra o `index.html` (dois cliques já funciona).

Se preferir um servidor local:

```bash
python3 -m http.server 8000
```

E abra [localhost:8000](http://localhost:8000) no navegador.

---

## Testes

Requer **Node.js 18+**.

```bash
node --test testes/*.test.js
```

---

## Características e limitações

- O grafo é **não direcionado e não ponderado**: todas as ruas custam o mesmo.
- A BFS garante o menor caminho em número de arestas; a DFS não.
- A DFS é recursiva, o que não é problema nos mapas do jogo (poucas centenas de vértices), mas num grafo muito grande o ideal seria usar uma pilha explícita.
- Prédios e barreiras não entram no grafo, então o carrinho não passa por eles.
- Se as barreiras bloquearem todos os caminhos entre A e B, as buscas não encontram caminho.

---

## Conclusões

O jogo mostra, sobre um mapa que o próprio usuário pode alterar, que **BFS e DFS têm o mesmo custo assintótico, `O(V + E)`, mas resultados diferentes**.

A BFS explora a cidade em camadas e garante o menor caminho. A DFS pode chegar ao destino por um caminho bem mais longo, porque segue cada rua até o fim antes de voltar.

```text
BFS → O(V + E) → menor caminho
DFS → O(V + E) → um caminho qualquer
```

Por isso, quando o objetivo é o menor caminho em um grafo sem pesos, a BFS é a escolha adequada.

---

## Referências

- **CORMEN, T. H. et al.** *Introduction to Algorithms.* 3rd ed. MIT Press, 2009.

---

<p align="center">
  <sub>Grupo 14 · Estruturas de Dados 2 · 2026.2</sub><br>
  <sub>Universidade de Brasília - FCTE</sub>
</p>

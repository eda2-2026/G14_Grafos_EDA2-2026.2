<h1 align="center">Carrinho BFS</h1>

<p align="center">
  Uma busca em grafos pelas ruas de uma cidade:<br>
  o carrinho sai do ponto A e chega ao ponto B pelo menor caminho.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tema-Grafos-4e6541?style=flat-square" alt="Tema: Grafos">
  <img src="https://img.shields.io/badge/Busca-BFS%20%C3%97%20DFS-e63946?style=flat-square" alt="Busca: BFS × DFS">
  <img src="https://img.shields.io/badge/Interface-HTML%20%7C%20CSS%20%7C%20JavaScript-f3c65e?style=flat-square" alt="HTML, CSS e JavaScript">
</p>

---

### Link para o vídeo de apresentação: _(adicionar)_

---

## Demonstração

> 🎬 TODO: gravar o GIF e salvar em `assets/demonstracao.gif`.

<!--
<p align="center">
  <img src="assets/demonstracao.gif" alt="Carrinhos da BFS e da DFS correndo do ponto A ao ponto B" width="960">
</p>
-->

## Sobre o projeto

Trabalho de **Estruturas de Dados 2 (2026.2)** da **Universidade de Brasília - FCTE**.

A cidade é uma grade de ruas, prédios e cones de obra, e por trás dela existe um **grafo não direcionado**: cada **rua** é um **vértice** e duas ruas vizinhas formam uma **aresta**. Prédios e cones ficam de fora, então o carrinho não passa por eles.

A **Busca em Largura (BFS)** sai do ponto A e visita as ruas em camadas: primeiro as que estão a 1 passo, depois as que estão a 2, e assim por diante. Por isso, a primeira vez que ela chega ao ponto B é pelo **menor caminho**.

Para mostrar por que usamos a BFS, o jogo também roda a **Busca em Profundidade (DFS)**, que segue uma rua até cair num beco sem saída e só então volta. Ela também chega ao B, mas não garante o menor caminho. No modo **Corrida**, os dois carrinhos saem juntos e o da BFS sempre chega primeiro ou empata. As duas buscas custam **O(V + E)**.

## Integrantes

<div align="center">

| [<img src="https://github.com/arthurrochamoreira.png" width="110" alt="Arthur Moreira">](https://github.com/arthurrochamoreira) | [<img src="https://github.com/dev-LucasDpaula.png" width="110" alt="Lucas D. Paula">](https://github.com/dev-LucasDpaula) |
| :---: | :---: |
| **Arthur Moreira** | **Lucas D. Paula** |
| 21/1030658 | 24/1011386 |

</div>

## Como usar

1. Escolha o modo: **BFS**, **DFS** ou **🏎️ Corrida BFS × DFS**.
2. Clique em **▶ Achar caminho** (ou aperte `Espaço`) e acompanhe a busca explorando a cidade e o carrinho indo até o B.
3. Com **🚧 Obstáculo**, clique ou arraste nas ruas para colocar ou tirar cones. Com **🟢 Ponto A** e **🏁 Ponto B**, mude a saída e a chegada.
4. Use **🎲 Nova cidade** para gerar outro mapa, **Mostrar grafo** para ver os vértices e as arestas, e **Velocidade** para acelerar a animação.

Embaixo do mapa, uma tabela compara quantos vértices cada busca visitou e o tamanho do caminho que cada uma achou.

## Como executar

Não precisa instalar nada, só ter um navegador.

```bash
git clone https://github.com/eda2-2026/G14_Grafos_EDA2-2026.2.git
cd G14_Grafos_EDA2-2026.2
```

Abra o `index.html` no navegador (dois cliques já funciona). Se preferir um servidor local:

```bash
python3 -m http.server 8000
```

E abra [localhost:8000](http://localhost:8000) no navegador.

## Estrutura

```text
├── index.html     # Tela do jogo
├── css/style.css  # Estilos
├── js/grafo.js    # Grafo (lista de adjacência), BFS e DFS
├── js/mapa.js     # Grade da cidade e conversão em grafo
└── js/jogo.js     # Canvas, animação dos carrinhos, corrida e controles
```

---

<p align="center">
  <sub>Grupo 14 · Estruturas de Dados 2 · 2026.2</sub>
</p>

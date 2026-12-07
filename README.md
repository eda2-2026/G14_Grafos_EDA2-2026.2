<h1 align="center">Carrinho BFS</h1>

<p align="center">
  Uma busca em grafos pelas ruas de uma cidade:<br>
  o carrinho sai do ponto A e chega ao ponto B pelo menor caminho.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tema-Grafos-4e6541?style=flat-square" alt="Tema: Grafos">
  <img src="https://img.shields.io/badge/Busca-BFS%20%C3%97%20DFS-e63946?style=flat-square" alt="Busca: BFS × DFS">
  <img src="https://img.shields.io/badge/Visual-Pixel%20Art-c49251?style=flat-square" alt="Visual em pixel art">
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
5. Aproxime o mapa com a roda do mouse ou os botões **+ / −**. Para arrastar, selecione **Mover mapa** ou segure o botão direito/do meio. No celular, arraste com um dedo e use dois dedos para dar zoom. **Enquadrar** volta à visão completa.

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
├── index.html                    # Tela do jogo
├── css/style.css                 # Estilos (mesma identidade de "O Gato e o Atum")
├── js/grafo.js                   # Grafo (lista de adjacência), BFS e DFS
├── js/mapa.js                    # Grade da cidade e conversão em grafo
├── js/tiles-tiny16.js            # Tiles do Tiny16 em texto (gerado)
├── js/sprites.js                 # Sprites de 32 x 32: carrinhos, barreiras, placas e árvores
├── js/cenario.js                 # Desenho da cidade: ruas, calçadas, terrenos e cones
├── js/jogo.js                    # Canvas, animação dos carrinhos, corrida e controles
├── js/fontes.js                  # Anima as fontes das praças com a folha de sprites
├── js/fonte-dados.js             # Quadros da fonte animada (gerado)
├── assets/fonte-animada/         # Folha de sprites da fonte (8 quadros de 36 x 44 px)
├── ferramentas/gerar-fonte.js    # Desenha os quadros da fonte e gera os arquivos acima
├── assets/fontes/                # Fonte Press Start 2P
├── assets/tiny16/                # Folha original do Tiny16
├── ferramentas/extrair-tiny16.js # Converte os tiles usados do Tiny16 em texto
```

A cidade usa uma grade de 32 × 32 px por célula, com detalhes de 1 pixel em copas, grama, vidros, fachadas, pavimentos, carros e barreiras. O cenário é ampliado 2 vezes sem suavização e ajustado à área disponível. A geometria de ruas e rotas continua usando 16 unidades lógicas por célula. O navegador desenha paletas e pixels RGBA dos arquivos `.js`, com fundo transparente; não carrega PNGs, CDN ou imagens externas. O jogo também abre diretamente pelo `index.html`.

Árvores, arbustos e pedras usam o **Seedgrown**, preservando os pixels e as cores do autor. Todas as árvores usam o estágio adulto, com o mesmo acabamento de folhas, casca e iluminação. Os portes de 16 e 24 unidades lógicas correspondem diretamente aos sprites de 32 e 48 px, mantendo a densidade de pixels uniforme. A cidade mistura carvalhos e pinheiros de primavera, verão e outono, com dez variantes de copa por espécie e estação, sem árvores nevadas. O pacote completo está em `assets/seedgrown`. O pacote **Free 32x32 Pixel Art Trees**, permanece em `assets/michaels-trees` como referência, fora da geração atual. Os empacotadores em `ferramentas/` convertem os originais em pixels com transparência, sem precisar de dependências.

O plantio forma grupos e clareiras, respeita caminhos e mobiliário e rejeita copas que invadiriam prédios comuns ou históricos. A mesma semente preserva a vegetação ao reiniciar a cidade.

Cada cidade reserva uma ou duas quadras para prédios históricos: sempre uma catedral gótica, com torres, vitrais, rosácea e galeria de esculturas, e às vezes um teatro com mansarda de quatro águas, cúpula de cobre, colunas e sacada. Os monumentos incluem adro de pedra, jardins, grades e iluminação, desenhados por código em `js/historicos.js`. Reiniciar preserva os edifícios; abrir um beco dentro de uma dessas quadras a transforma em lotes comuns para respeitar a nova rua.

Os carrinhos usam sprites de 32 × 32 px do **Tiny Cars**, em quatro direções: vermelho para BFS e azul para DFS. Um contorno duplo escuro e creme destaca a silhueta sobre o cenário e os caminhos. Os pixels ficam incorporados em `js/carros-tiny.js`, sem depender de rede ou de carregamento assíncrono de imagens.

As fontes das praças são um sprite animado de 8 quadros (bacia de duas camadas, jato central, gotas em arco, cortinas de água e ondas), desenhado por `ferramentas/gerar-fonte.js`. O cenário só marca o centro de cada praça; `js/fontes.js` desenha o quadro atual por cima do fundo, com fase diferente em cada fonte. Para mudar a arte, edite o gerador e rode `node ferramentas/gerar-fonte.js`.

---

<p align="center">
  <sub>Grupo 14 · Estruturas de Dados 2 · 2026.2</sub>
</p>

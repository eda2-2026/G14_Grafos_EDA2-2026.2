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

A cidade é uma grade de ruas, terrenos (casas, árvores e jardins) e cones de obra, desenhada em pixel art 3/4 no estilo das cidades dos RPGs portáteis. Por trás dela existe um **grafo não direcionado**: cada **rua** é um **vértice** e duas ruas vizinhas formam uma **aresta**. Terrenos e cones ficam de fora, então o carrinho não passa por eles.

A **Busca em Largura (BFS)** sai do ponto A e visita as ruas em camadas: primeiro as que estão a 1 passo, depois as que estão a 2, e assim por diante. Por isso, a primeira vez que ela chega ao ponto B é pelo **menor caminho**.

O jogo também roda a **Busca em Profundidade (DFS)**, que aprofunda um ramo e volta pela aresta de descoberta quando ele se esgota (**backtracking**). Ela alcança B se houver caminho, mas não garante o menor. **BFS e DFS são algoritmos sobre o mesmo grafo não direcionado e sem pesos**, não dois tipos de grafos. As duas buscas custam **O(V + E)**.

A animação reproduz as operações registradas pelos próprios algoritmos: a BFS insere e remove vértices de uma **fila FIFO**; a DFS usa uma **pilha de chamadas**, com os retornos pelos becos. A árvore de descoberta aparece no mapa, separada das arestas do grafo completo. Vértices descobertos têm contorno; visitados são preenchidos e o atual tem borda clara. Os números mostram distância mínima na BFS e profundidade na árvore da DFS. O painel exibe o conteúdo da fila ou pilha e os contadores acompanham as visitas.

No modo **Corrida**, as buscas também são animadas, com uma operação por algoritmo a cada intervalo. Só depois de ambas terminarem os carros partem juntos, com a mesma velocidade. A BFS chega primeiro ou empata nessa **corrida das rotas**, pois minimiza arestas; isso não significa que sempre explore menos vértices ou execute a busca mais rápido. O **Mapa didático** tem um atalho, um ciclo e becos: a BFS encontra uma rota de 8 arestas; a DFS retorna de um beco e encontra uma de 12, na ordem de vizinhos usada pelo mapa.

## Integrantes

<div align="center">

| [<img src="https://github.com/arthurrochamoreira.png" width="110" alt="Arthur Moreira">](https://github.com/arthurrochamoreira) | [<img src="https://github.com/dev-LucasDpaula.png" width="110" alt="Lucas D. Paula">](https://github.com/dev-LucasDpaula) |
| :---: | :---: |
| **Arthur Moreira** | **Lucas D. Paula** |
| 21/1030658 | 24/1011386 |

</div>

## Como usar

1. Escolha o modo: **BFS** (carrinho vermelho), **DFS** (carrinho azul) ou **Corrida**, com os dois juntos.
2. Clique em **Achar caminho** (ou aperte `Espaço`) e acompanhe a busca explorando a cidade e depois o carrinho indo até B. Durante a animação, `Espaço` ou **Pausar/Continuar** alterna a pausa. **Próximo passo** pausa e reproduz uma operação da busca (uma de cada algoritmo na Corrida); também inicia a busca pausada a partir da edição.
3. Com **Obstáculo**, clique ou arraste nas ruas para colocar ou tirar cones; clicar num terreno abre um beco. Com **Ponto A** (placa de saída) e **Ponto B** (bandeira de chegada), mude a saída e a chegada.
4. Use **Mapa didático** para comparar as buscas em um cenário fixo, **Nova cidade** para gerar outro mapa, **Tirar barreiras** para remover os cones, **Grafo** para ver os vértices com seus IDs e todas as arestas, e **Velocidade** para acelerar a animação.

Acima do mapa, os contadores comparam quantos vértices cada busca visitou e o tamanho do caminho que cada uma achou. O resultado das rotas aparece depois da exploração; ao editar o mapa, todo o estado da busca é reiniciado.

Para verificar os algoritmos, os eventos da animação e a conversão do mapa em grafo, use Node.js, sem instalar dependências:

```bash
node --test testes/buscas.test.js
```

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
├── assets/fontes/                # Fonte Press Start 2P
├── assets/tiny16/                # Folha original do Tiny16
├── ferramentas/extrair-tiny16.js # Converte os tiles usados do Tiny16 em texto
```

A cidade usa uma grade de 32 × 32 px por célula, com detalhes de 1 pixel em copas, grama, vidros, fachadas, pavimentos, carros e barreiras. O cenário é ampliado 2 vezes sem suavização e ajustado à área disponível. A geometria de ruas e rotas continua usando 16 unidades lógicas por célula. O navegador desenha paletas e pixels RGBA dos arquivos `.js`, com fundo transparente; não carrega PNGs, CDN ou imagens externas. O jogo também abre diretamente pelo `index.html`.

Árvores, arbustos e pedras usam o **Seedgrown**, e as árvores também usam **Free 32x32 Pixel Art Trees**. Os sprites preservam os pixels e as cores dos autores. A cidade mistura primavera, verão e outono, sem árvores nevadas. Do segundo pacote, usa somente as árvores completas; as peças de conexão de florestas não são sorteadas como árvores. O Seedgrown completo está em `assets/seedgrown`, incluindo as resoluções de 32, 48 e 64 px; o segundo pacote está em `assets/michaels-trees`. Os empacotadores em `ferramentas/` convertem esses originais em pixels com transparência, sem precisar de dependências.

O plantio forma grupos e clareiras, respeita caminhos e mobiliário e rejeita copas que invadiriam prédios comuns ou históricos. A mesma semente preserva a vegetação ao reiniciar a cidade.

Cada cidade reserva uma ou duas quadras para prédios históricos: sempre uma catedral gótica, com torres, vitrais, rosácea e galeria de esculturas, e às vezes um teatro com mansarda de quatro águas, cúpula de cobre, colunas e sacada. Os monumentos incluem adro de pedra, jardins, grades e iluminação, desenhados por código em `js/historicos.js`. Reiniciar preserva os edifícios; abrir um beco dentro de uma dessas quadras a transforma em lotes comuns para respeitar a nova rua.

Os carrinhos usam sprites de 32 × 32 px do **Tiny Cars**, em quatro direções: vermelho para BFS e azul para DFS. Um contorno duplo escuro e creme destaca a silhueta sobre o cenário e os caminhos. Os pixels ficam incorporados em `js/carros-tiny.js`, sem depender de rede ou de carregamento assíncrono de imagens.

---

<p align="center">
  <sub>Grupo 14 · Estruturas de Dados 2 · 2026.2</sub>
</p>

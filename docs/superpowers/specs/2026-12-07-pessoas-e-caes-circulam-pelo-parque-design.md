# Pessoas e cães circulam pelo parque inteiro

Aprovado pelo usuário em 2026-12-07.

## Intenção
Hoje cada cena de pet fica presa ao retângulo livre que `zonasLivres` (js/cenario.js) acha
em cada parque, e a busca é só uma ida e volta nesse retângulo. A pessoa e o cão devem
andar por toda a grama do parque, jogando a bolinha em qualquer direção.

## Objetivos
- Pessoa e cão circulam por toda a área andável do parque.
- A pessoa joga a bolinha para pontos livres sorteados; o cão busca e devolve.
- Caminhos contornam obstáculos (BFS numa grade).

## Não objetivos
- Interação do jogador com a bolinha.
- Mudar a cena do gato com novelo (continua presa a um ponto).
- Andar por baixo de copas (os sprites são desenhados por cima do fundo).

## Abordagem escolhida
Grade de células livres por parque (grama inteira menos copas e obstáculos: bancos,
canteiros, fonte). Pessoa sorteia um ponto livre, vai até ele por BFS com o cão ao lado
(guia visível só na caminhada), para, joga a bolinha para outro ponto livre, o cão corre,
pega e traz; repete. A cena "passeio" é absorvida por esse ciclo; "gato" permanece.
Alternativas descartadas: manter o retângulo e só ampliá-lo (continua preso a um lugar);
andar em linha reta sem BFS (atravessaria obstáculos).

## Restrições
- Mudanças em js/brincadeiras.js e em `zonasLivres` (passa a devolver a grade).
- Mesmo mapa + mesma semente mostram as mesmas brincadeiras (sorteio por semente da área).
- Unidades lógicas: 16 por célula; sprites a meia unidade por pixel.

## Deixado ao implementador
Resolução da grade, velocidades, duração das pausas, suavização do caminho.

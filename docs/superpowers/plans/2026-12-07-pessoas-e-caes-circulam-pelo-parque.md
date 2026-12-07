# Pessoas e cães circulam pelo parque inteiro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Em cada parque/praça, a pessoa e o cão andam por toda a grama livre, e a pessoa joga a bolinha para pontos livres sorteados, que o cão busca e devolve.

**Architecture:** `zonasLivres` (js/cenario.js) passa a devolver, por parque, a área inteira e a lista de bloqueios (copas + obstáculos) em vez de só um retângulo. `js/brincadeiras.js` monta uma grade de células livres, calcula caminhos por BFS e roda uma máquina de estados (andar → arremessar → buscar → pegar → voltar → sentar) para a cena do cão. A cena do gato com novelo continua presa a um retângulo livre.

**Tech Stack:** JavaScript puro no navegador (sem build); testes com `node:test` + `vm`, como em testes/pedestres.test.js.

**Spec:** docs/superpowers/specs/2026-12-07-pessoas-e-caes-circulam-pelo-parque-design.md

## Global Constraints

- Mudanças só em js/cenario.js (função `zonasLivres`), js/brincadeiras.js, index.html (parâmetro `?v=` dos dois scripts) e testes novos em testes/brincadeiras.test.js. O resto do jogo não muda.
- Unidades lógicas: 16 por célula do mapa; sprites a meia unidade por pixel (função `sprite` existente).
- Mesmo mapa + mesma semente = mesmas brincadeiras: todo sorteio vem de `Cidade.aleatorio(zona.semente)`, nunca de `Math.random`.
- A cena do gato com novelo não muda de comportamento.
- Personagens não entram em copas nem obstáculos (são desenhados por cima do fundo).
- **Não commitar:** a working tree tem trabalho não relacionado sem commit (cenario.js, jogo.js, sprites.js, pedestres.js, brincadeiras.js...). Deixar os commits para o usuário.
- Rodar testes com `node --test testes/*.test.js` (o diretório sozinho não funciona).

## Review Focus

1. Parque sem nenhuma célula andável (tudo bloqueado) → nenhuma cena, sem erro.
2. Grama dividida em ilhas desconectadas → pessoa, cão e bolinha ficam sempre na mesma ilha da pessoa; ninguém atravessa obstáculos.
3. `atualizar` com `dt` grande (aba em segundo plano, `dt = 2`) → ninguém "pula" obstáculos nem sai da área.
4. `criar([])` e recriação com zonas novas (reiniciar o jogo) → lista vazia/estado novo, sem estado antigo.
5. Cão longe da pessoa quando a bolinha é jogada → ele busca de onde está e ainda assim volta até a pessoa.

---

### Task 1: `zonasLivres` devolve área, bloqueios e retângulo livre

**Files:**
- Modify: `js/cenario.js:952-973` (`zonasLivres`) e o comentário de `ZONAS_LAZER` em `js/cenario.js:64-68`
- Test: `testes/brincadeiras.test.js` (novo)

**Interfaces:**
- Produces: `zonasLivres(plantio) -> Zona[]`, com
  `Zona = { x, y, w, h, bloqueios: {x,y,w,h}[], retangulo: {x,y,w,h} | null, semente }`.
  `x,y,w,h` = parque inteiro; `bloqueios` em coordenadas absolutas (copas que tocam o parque + `ocupados` somados à origem do parque); `retangulo` = o retângulo `LAZER_W x LAZER_H` livre que a função já procurava (`null` se não houver). Parques sem retângulo **continuam na lista**.

- [ ] **Step 1: Write the failing test.** Em `testes/brincadeiras.test.js`, helper `carregar(arquivos)` que roda `['cidade','cenario']` num `vm` (cenario.js carrega sozinho). Teste `zonasLivres mantém parque sem retângulo livre e traz bloqueios absolutos`: `plantio = { arvores: [{x:10,y:10,porte:16},{x:500,y:500,porte:16}], lazer: [{x:0,y:0,w:48,h:40,ocupados:[{x:20,y:5,w:6,h:6}],semente:7}, {x:100,y:0,w:20,h:12,ocupados:[],semente:8}] }`. Asserts: 2 zonas; a primeira tem `retangulo !== null`, bloqueios contendo `{x:10,y:10,w:16,h:16}` e `{x:20,y:5,w:6,h:6}` e **não** a copa em 500,500; a segunda (pequena demais para 18x10 com folga) tem `retangulo === null`; ambas têm `semente` 7 e 8.
- [ ] **Step 2: Run** `node --test testes/*.test.js` → o teste novo FALHA (hoje a zona 2 some e não há `bloqueios`).
- [ ] **Step 3: Implement** em `zonasLivres`: manter a busca do retângulo (agora podendo resultar em `null`), montar `bloqueios` como descrito e devolver sempre `{ x: area.x, y: area.y, w: area.w, h: area.h, bloqueios, retangulo, semente: area.semente }`. Atualizar o comentário de `ZONAS_LAZER`.
- [ ] **Step 4: Run** `node --test testes/*.test.js` → todos passam (inclui os 4 de pedestres).

### Task 2: Grade andável e caminhos por BFS

**Files:**
- Modify: `js/brincadeiras.js` (novas funções puras, expostas no objeto congelado de retorno)
- Test: `testes/brincadeiras.test.js`

**Interfaces:**
- Consumes: `Zona` da Task 1.
- Produces (todas em `Brincadeiras`):
  - `grade(zona, passo = 2) -> { x0, y0, passo, colunas, linhas, livre: Uint8Array }`. Índice `l * colunas + c`. `x0 = zona.x + 1`, `y0 = zona.y + 1`, `colunas = floor((zona.w - 2) / passo)`, idem linhas. Célula livre = retângulo da célula inteiro dentro da área (já com a margem de 1) e sem sobreposição com nenhum bloqueio.
  - `celula(grade, x, y) -> { c, l }` e `centro(grade, c, l) -> { x, y }` (centro da célula, em unidades lógicas).
  - `alcance(grade, c, l) -> { dist: Int16Array, pai: Int32Array }` — BFS com 8 vizinhos, sem cortar quina (diagonal só se as duas células ortogonais ao lado também forem livres); `dist = -1` onde não alcança; `pai = -1` na origem e nas não alcançadas.
  - `caminho(grade, alcance, c, l) -> { c, l }[]` — da origem ao destino, inclusive; `[]` se o destino não é alcançável.

- [ ] **Step 1: Write the failing tests** com `zona = { x:0, y:0, w:48, h:40, bloqueios:[{x:20,y:0,w:6,h:30}], retangulo:null, semente:7 }`:
  - `grade respeita margem e bloqueios`: célula contendo (22,10) não é livre; célula contendo (1,1) é livre; nenhuma célula livre toca x<1 ou x>47.
  - `caminho contorna o muro`: de (2,2) a (45,2) o caminho existe, todo passo é vizinho de 8 (|dc|,|dl| ≤ 1), toda célula é livre, nenhuma diagonal corta quina, e o comprimento é maior que a distância em linha reta (passou pela abertura embaixo).
  - `ilhas desconectadas`: com `bloqueios:[{x:20,y:0,w:6,h:40}]` o destino do outro lado tem `dist === -1` e `caminho` devolve `[]`.
  - `parque todo bloqueado`: `bloqueios:[{x:0,y:0,w:48,h:40}]` → nenhuma célula livre.
- [ ] **Step 2: Run** → FALHA (funções não existem).
- [ ] **Step 3: Implement** as quatro funções em `js/brincadeiras.js` e exportá-las.
- [ ] **Step 4: Run** `node --test testes/*.test.js` → passam.

### Task 3: Cena do cão que anda, joga e busca pelo parque inteiro

**Files:**
- Modify: `js/brincadeiras.js` (`criar`, `atualizar`, `desenhar`; remover `desenharBuscar` e `desenharPasseio`; `desenharGato` passa a ler o retângulo de `zona.retangulo`); `index.html:128-131` (subir o `?v=` de brincadeiras.js e cenario.js); `README.md` (uma linha na seção de decoração/pets, se houver)
- Test: `testes/brincadeiras.test.js`

**Interfaces:**
- Consumes: `grade`, `celula`, `centro`, `alcance`, `caminho` (Task 2); `Zona` (Task 1).
- Produces: `criar(zonas) -> Cena[]`, `atualizar(cenas, dt)`, `desenhar(ctx, cenas, escala)` (assinaturas de jogo.js não mudam). Cena do cão:
  `{ tipo: 'cao', grade, fase, pessoa: {x,y,esq}, cao: {x,y,esq}, bola: {x,y} | null, buscas: number, ... }` — `buscas` conta bolinhas devolvidas. `tipo: 'gato'` só existe se `zona.retangulo` não for `null` (sorteio 1/3 por semente); caso contrário a cena é `'cao'`. Zonas cuja maior ilha tem menos de 12 células livres não geram cena.
- Comportamento (valores desta spec, o resto fica a critério do implementador): fases `andar → arremessar → buscar → pegar → voltar → sentar → andar`. Pessoa anda a 4 un/s por BFS até uma célula alcançável sorteada a ≥ 6 células de distância; o cão segue o rastro da pessoa ~5 unidades atrás, com a guia desenhada só em `andar`. Arremesso (0,4 s com braço erguido, voo em arco de 0,9 s) para uma célula alcançável sorteada a ≥ 10 unidades da pessoa; se não houver, pula o arremesso e volta a andar. Cão corre a 16 un/s por BFS a partir de onde estiver, pausa 0,35 s na bolinha (que some, "na boca"), volta correndo até a célula vizinha da pessoa, larga a bolinha e senta abanando o rabo por 1,5 s. `atualizar` divide `dt` em passos de no máximo 0,1 s. Sorteios vêm de `Cidade.aleatorio(zona.semente)` guardado na cena. `esq` = sentido do movimento.

- [ ] **Step 1: Write the failing tests** (zona do Task 2 com o muro e `semente: 7`; helper `rodar(cenas, segundos, dt)`):
  - `pessoa e cão sempre em células livres e a pessoa percorre o parque`: 120 s com `dt = 0.05`; a cada passo `grade.livre` é 1 na célula de `pessoa` e de `cao`; ao final `buscas >= 2` e o intervalo de `pessoa.x` visitado cobre ≥ 60% de `zona.w` (passou dos dois lados do muro).
  - `dt grande não atravessa obstáculos`: mesmo teste com `dt = 2` por 400 passos (só a checagem de células livres).
  - `mesma semente, mesma cena`: duas `criar` + 60 s → `pessoa` e `cao` idênticos.
  - `parque sem grama andável não gera cena`: zona toda bloqueada → `criar([zona]).length === 0`; `criar([])` → `[]`.
  - `ilhas`: zona com muro de cima a baixo e pessoa sorteada num lado → em 120 s `pessoa.x` nunca cruza o muro.
  - `gato só com retângulo livre`: zona com `retangulo` e sementes variadas gera pelo menos um `'gato'`; com `retangulo: null` nunca.
  - `desenhar não quebra`: `ctx` falso `{ fillRect(){}, set fillStyle(v){} }` para cena `'cao'` em todas as fases (avançando o tempo) e para `'gato'`.
- [ ] **Step 2: Run** → FALHA.
- [ ] **Step 3: Implement** a máquina de estados e o desenho do cão (reaproveitar `sprite`, `PESSOA`, `CAO`, `bolinha`, cores já existentes; bolinha no arco usa o mesmo desenho de antes). Desenhar pessoa e cão ordenados pelo `y` dos pés quando se sobrepõem.
- [ ] **Step 4: Run** `node --test testes/*.test.js` → todos passam.
- [ ] **Step 5: Subir** `?v=` de `js/brincadeiras.js` e `js/cenario.js` em `index.html` (evita cache antigo).
- [ ] **Step 6: Verificação manual no navegador** (abrir index.html): em parques com cena de cão, a pessoa passeia por toda a grama contornando bancos/canteiros/fonte/árvores, joga a bolinha em direções diferentes e o cão busca e devolve; nada flutua sobre copas; a cena do gato segue igual. Registrar o que foi visto (ou dizer que não foi possível abrir o navegador).

## Self-review

- Spec: área andável + bloqueios (T1, T2); BFS (T2); ciclo andar/jogar/buscar com cão ao lado e guia só na caminhada (T3); passeio absorvido, gato intocado (T3); arquivos limitados (Global Constraints).
- Tipos: `Zona`, `grade`, `alcance`, `caminho`, `celula`, `centro` com os mesmos nomes nas três tarefas.

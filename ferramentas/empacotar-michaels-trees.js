/** Copia os PNGs originais para dados locais, sem repintura. */
const fs = require('node:fs');
const path = require('node:path');
const { empacotar } = require('./pixels-rgba');
const raiz = path.resolve(__dirname, '..');
const dados = {};
for (const estacao of ['Spring', 'Summer', 'Autumn']) {
  for (const [tipo, nome] of [['tree1', 'Tree 1'], ['tree2', 'Tree 2'], ['pine', 'Pine']]) {
    const arquivo = `${estacao} ${nome} with Outline Pixel Trees 32x32 v2.png`;
    // A célula inicial é a árvore completa. As outras quinze são conexões de floresta.
    dados[`${tipo}:${estacao.toLowerCase()}`] = empacotar(path.join(raiz, 'assets', 'michaels-trees', 'All Sprite Sheets', arquivo), { x: 0, y: 0, largura: 32, altura: 32 });
  }
}
fs.writeFileSync(path.join(raiz, 'js', 'arvores-michaels-dados.js'), '// Gerado por ferramentas/empacotar-michaels-trees.js.\nconst MICHAELS_TREES_PIXELS = ' + JSON.stringify(dados) + ';\n');
console.log('Nove folhas originais empacotadas.');

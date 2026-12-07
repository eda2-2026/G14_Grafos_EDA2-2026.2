/**
 * Converte os atlas de vegetação (árvores, arbustos e pedras) em paleta e pixels RGBA,
 * preservando a transparência, e grava js/vegetacao-dados.js.
 *
 *   node ferramentas/empacotar-vegetacao.js
 */
const fs = require('node:fs');
const path = require('node:path');
const { empacotar } = require('./pixels-rgba');

const raiz = path.resolve(__dirname, '..');

// Chave usada em js/vegetacao.js -> arquivo em assets/vegetacao
const ATLAS = {
  '32:with_shadow': 'arvores-32.png',
  '32:no_shadow': 'arvores-32-sem-sombra.png', // só para tirar a paleta de cores do mapa
  '48:with_shadow': 'arvores-48.png',
  '64:with_shadow': 'arvores-64.png',
};

const atlas = {};
for (const [chave, arquivo] of Object.entries(ATLAS)) {
  atlas[chave] = empacotar(path.join(raiz, 'assets', 'vegetacao', arquivo));
}
const cabecalho = '// Gerado por ferramentas/empacotar-vegetacao.js.\n';
fs.writeFileSync(path.join(raiz, 'js', 'vegetacao-dados.js'), `${cabecalho}const PIXELS_VEGETACAO = ${JSON.stringify(atlas)};\n`);
console.log(`${Object.keys(atlas).length} atlas de vegetação empacotados.`);

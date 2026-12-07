/** Converte os atlas originais em paleta e pixels RGBA, preservando transparência. */
const fs = require('node:fs');
const path = require('node:path');
const { empacotar } = require('./pixels-rgba');

const raiz = path.resolve(__dirname, '..');
const atlas = {};
for (const tamanho of [32, 48, 64]) {
  for (const sombra of ['with_shadow', 'no_shadow']) {
    const arquivo = path.join(raiz, 'assets', 'seedgrown', `Seedgrown_${tamanho}px`, sombra, `seedgrown_atlas_${tamanho}px.png`);
    atlas[`${tamanho}:${sombra}`] = empacotar(arquivo);
  }
}
const cabecalho = '// Gerado por ferramentas/empacotar-seedgrown.js.\n';
fs.writeFileSync(path.join(raiz, 'js', 'seedgrown-dados.js'), `${cabecalho}const SEEDGROWN_PIXELS = ${JSON.stringify(atlas)};\n`);
console.log('Atlas originais de 32, 48 e 64 px empacotados.');

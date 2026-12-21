const fs = require('node:fs');
const p = require('../package.json');
const podspec = fs.readFileSync('FictionalMap.podspec', 'utf8');
const missing = ['repository', 'homepage', 'bugs', 'author'].filter(key => !p[key]);
if (missing.length || podspec.includes('REPLACE_ME')) {
  console.error(`Publicación detenida: configura metadatos reales (${missing.join(', ')}) y la fuente del podspec. Consulta RELEASE.md.`);
  process.exit(1);
}

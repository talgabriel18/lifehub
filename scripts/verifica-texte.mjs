// Verifică dacă toate textele folosite în cod (t('...')) există în locales/ro.js.
// Rulează: npm run verifica
import { readFileSync, readdirSync } from 'node:fs';

const src = readFileSync('locales/ro.js', 'utf8');
const texte = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const are = (cheie) => cheie.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), texte) !== undefined;

const lipsa = [];
for (const dir of ['components', 'lib', 'app']) {
  for (const f of readdirSync(dir, { recursive: true }).filter((x) => String(x).endsWith('.js'))) {
    const cod = readFileSync(`${dir}/${f}`, 'utf8');
    for (const m of cod.matchAll(/\bt\('([a-z_]+(?:\.[a-z_0-9]+)+)'/g)) {
      if (!m[1].endsWith('_') && !are(m[1])) lipsa.push(`${dir}/${f}: ${m[1]}`);
    }
  }
}
if (lipsa.length) { console.error('Texte lipsă în locales/ro.js:\n' + lipsa.join('\n')); process.exit(1); }
console.log('Toate textele există. Totul e în ordine.');

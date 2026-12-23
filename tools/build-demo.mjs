// Demo commentary page banata hai: asal engine (src/engine.js) + asal bolti
// commentary system (public/app.js ka woh hissa) + demo UI, ek hi file mein.
// Chalao: node tools/build-demo.mjs  →  public/demo-commentary.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

const engine = read('src/engine.js').replace(/^export /gm, '');

const appJs = read('public/app.js');
const startMark = '// ---------- Bolti commentary (speaking commentary) ----------';
const endMark = '// Ball-by-ball commentary — aakhri ball sabse upar';
const start = appJs.indexOf(startMark);
const end = appJs.indexOf(endMark);
if (start < 0 || end < 0 || end <= start) throw new Error('Commentary wala hissa app.js mein nahi mila');
const commentary = appJs.slice(start, end).trimEnd();

const html = read('tools/demo-template.html')
  .replace('__ENGINE__', () => engine)
  .replace('__COMMENTARY__', () => commentary)
  .replace('__DEMO_UI__', () => read('tools/demo-ui.js'));

if (html.includes('__ENGINE__') || html.includes('__COMMENTARY__') || html.includes('__DEMO_UI__'))
  throw new Error('Koi hissa judna reh gaya');
fs.writeFileSync(path.join(root, 'public/demo-commentary.html'), html);
console.log('demo-commentary.html ban gaya, bytes:', Buffer.byteLength(html));

// index.html stahuje moduly aplikace dopředu (modulepreload). Seznam musí odpovídat importům:
// chybějící modul by se stahoval až postupně, navíc přidaný zbytečně. QR knihovna se načítá až při použití.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

function staticImports(path, seen = new Set()) {
  for (const m of read(path).matchAll(/^import [^;]*? from '(\.\/[^']+)';/gm)) {
    const dep = normalize(join(dirname(path), m[1])).replaceAll('\\', '/');
    if (!seen.has(dep)) {
      seen.add(dep);
      staticImports(dep, seen);
    }
  }
  return seen;
}

test('index.html: modulepreload přesně pro moduly, které app.js načítá při startu', () => {
  const html = read('index.html');
  const preloaded = new Set([...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]));
  const needed = new Set(['js/app.js', ...staticImports('js/app.js')]);
  assert.deepEqual([...preloaded].sort(), [...needed].sort());
  assert.ok(!needed.has('js/vendor/qrcode.js'), 'QR knihovna se načítá až při podpisu na telefonu');
});

test('service worker má v mezipaměti všechny moduly, i ty načítané později', () => {
  const sw = read('sw.js');
  for (const f of [...staticImports('js/app.js'), 'js/vendor/qrcode.js']) assert.ok(sw.includes(`'${f}'`), f);
});

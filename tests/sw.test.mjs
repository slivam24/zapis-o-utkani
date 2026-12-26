import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ORIGIN = 'https://x.github.io';
const url = (r) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;

/** Service worker spuštěný nad mezipamětí v paměti: { název: { adresa: obsah } }. */
function load(stores, fetch) {
  const all = new Map(Object.entries(stores).map(([k, v]) => [k, new Map(Object.entries(v).map(([p, body]) => [url(p), body]))]));
  const wrap = (m) => ({
    keys: async () => [...m.keys()].map((u) => ({ url: u })),
    match: async (r) => m.get(url(r)),
    put: async (r, v) => void m.set(url(r), v),
  });
  const caches = {
    keys: async () => [...all.keys()],
    open: async (k) => wrap(all.get(k) ?? all.set(k, new Map()).get(k)),
    delete: async (k) => all.delete(k),
    match: async (r) => [...all.values()].map((m) => m.get(url(r))).find(Boolean),
  };
  const on = {};
  const self = { addEventListener: (t, fn) => (on[t] = fn), clients: { claim: async () => {} }, skipWaiting() {} };
  const Request = class { constructor(u) { this.url = url(u); } };
  const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  vm.runInNewContext(src, { self, caches, fetch, Request, URL, Response: { error: () => 'chyba' }, location: { origin: ORIGIN } });
  const fire = (type, extra = {}) => {
    let p;
    on[type]({ ...extra, waitUntil: (x) => (p = x), respondWith: (x) => (p = x) });
    return p;
  };
  return { all, fire };
}

test('aktualizace nechá soupisky i mezipaměti jiných aplikací', async () => {
  const { all, fire } = load({
    'zapis-v34': { '/z/js/app.js': 'stará aplikace', '/z/data/comp/kp.json': 'stará kopie', '/z/data/comp/c1.json': 'soupisky' },
    'zapis-data': { '/z/data/comp/kp.json': 'novější kopie' },
    'svycar-1.6.8': { '/s/index.html': 'jiná aplikace' },
  });
  await fire('activate');
  assert.deepEqual([...all.keys()].sort(), ['svycar-1.6.8', 'zapis-data']);
  assert.deepEqual(Object.fromEntries(all.get('zapis-data')), {
    [url('/z/data/comp/kp.json')]: 'novější kopie',
    [url('/z/data/comp/c1.json')]: 'soupisky',
  });
});

test('bez internetu se soupisky vezmou ze zařízení', async () => {
  const { fire } = load({ 'zapis-data': { '/z/data/comp/kp.json': 'soupisky' } }, async () => {
    throw new Error('offline');
  });
  const get = (p) => fire('fetch', { request: { method: 'GET', url: url(p) } });
  assert.equal(await get('/z/data/comp/kp.json?t=1'), 'soupisky');
  assert.equal(await get('/z/data/comp/neni.json'), 'chyba');
});

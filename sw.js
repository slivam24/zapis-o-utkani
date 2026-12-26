// Service worker: aplikace funguje bez internetu. Data (soupisky) se berou přednostně ze sítě.
const CACHE = 'zapis-v35';
// Stažené soupisky mají vlastní mezipaměť, kterou nová verze aplikace nemaže.
const DATA = 'zapis-data';
const SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/logic.js',
  'js/render.js',
  'js/pdf.js',
  'js/store.js',
  'js/data.js',
  'js/parse.js',
  'js/sources.js',
  'js/xlsx.js',
  'js/archive.js',
  'js/pages.js',
  'js/changelog.js',
  'js/pgn.js',
  'js/render-sscr.js',
  'js/lok.js',
  'js/link.js',
  'js/catalog.js',
  'js/profile.js',
  'js/icons.js',
  'js/vendor/qrcode.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'img/logo-sscr.png',
  'img/zapis-sscr.png',
  'data/index.json',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' obejde mezipaměť prohlížeče. GitHub Pages ji drží 10 minut, takže bez toho by se
  // do nové verze uložily staré soubory a nová stránka by běžela se starým skriptem.
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

const isDataPath = (path) => /\/data\/.+\.json$/.test(path);

/** Do verze 34 byly soupisky v mezipaměti aplikace: před jejím smazáním se přenesou. */
async function keepData(name) {
  const [old, data] = await Promise.all([caches.open(name), caches.open(DATA)]);
  for (const req of await old.keys()) {
    if (isDataPath(new URL(req.url).pathname) && !(await data.match(req))) await data.put(req, await old.match(req));
  }
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // jen vlastní mezipaměti: na stejné adrese (github.io) běží i jiné aplikace
      for (const k of await caches.keys()) {
        if (!k.startsWith('zapis-') || k === CACHE || k === DATA) continue;
        await keepData(k).catch(() => {}); // plné úložiště nesmí zastavit aktualizaci
        await caches.delete(k);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // data (seznam soutěží a jednotlivé soutěže): síť napřed, při selhání poslední uložená verze;
  // ukládá se bez ?t=…, aby obnovení vynucené z aplikace přepsalo tutéž položku
  if (isDataPath(url.pathname)) {
    const key = new Request(`${url.origin}${url.pathname}`);
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(DATA).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(async () => (await (await caches.open(DATA)).match(key)) ?? (await caches.match(key)) ?? Response.error()),
    );
    return;
  }
  // zbytek: cache napřed, na pozadí obnovit
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      // obnova na pozadí se vždy ptá serveru, ne mezipaměti prohlížeče
      const net = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});

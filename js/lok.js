// Vyhledání hráče v Listině osobních koeficientů (LOK) ŠSČR pro hráče, který na soupisce chybí.
// Listinu (data/lok.json, přes 26 000 hráčů) připravuje týdenní úloha Aktualizace soupisek
// (scripts/lok.mjs, lokIndex). Aplikace ji stáhne až při prvním hledání, pak ji drží v paměti
// a service worker v zařízení, takže hledání funguje i bez internetu.

/** Text pro porovnání: bez diakritiky, malými písmeny, jen písmena a číslice. */
export const plain = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Hráči ze zhuštěné listiny: { id, name, club, year, nat, fide }. */
export function unpackLok(data) {
  const clubs = data?.clubs ?? [];
  return (data?.players ?? []).map(([id, name, c, year, nat, fide]) => ({
    id,
    name,
    club: clubs[c] ?? '',
    year: year || null,
    nat: nat || null,
    fide: fide || null,
    key: plain(name),
  }));
}

let cache = null;
/** Listina LOK (stáhne se jednou). */
export function loadLok(fetchFn = (u) => fetch(u)) {
  cache ??= fetchFn('data/lok.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then(unpackLok)
    .catch((e) => {
      cache = null; // příště zkusit znovu
      throw e;
    });
  return cache;
}

const elo = (p) => p.fide || p.nat || 0;

/**
 * Hledání podle čísla LOK (začátek čísla) nebo jména: každé zadané slovo musí být začátkem
 * některého slova jména („nov ja“ najde „Novák Jan“). Napřed hráči, jejichž příjmení začíná
 * prvním zadaným slovem, pak podle Ela.
 */
export function searchLok(list, query, limit = 10) {
  const q = String(query ?? '').trim();
  if (/^\d+$/.test(q)) {
    return list
      .filter((p) => String(p.id).startsWith(q))
      .sort((a, b) => (String(b.id) === q) - (String(a.id) === q) || a.id - b.id)
      .slice(0, limit);
  }
  const toks = plain(q).split(' ').filter(Boolean);
  if (!toks.length || toks.join('').length < 2) return [];
  const hits = [];
  for (const p of list) {
    const words = p.key.split(' ');
    if (toks.every((t) => words.some((w) => w.startsWith(t)))) hits.push({ p, first: words[0].startsWith(toks[0]) ? 0 : 1 });
  }
  return hits
    .sort((a, b) => a.first - b.first || elo(b.p) - elo(a.p) || a.p.name.localeCompare(b.p.name, 'cs'))
    .slice(0, limit)
    .map((h) => h.p);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTypes, maxRestricted, minPlayers, fmtPoints, fmtDate, autoResult, boardResult,
  setBoardResult, totals, newMatch, validate, hasErrors, matchBoards, restrictedCount, homeIsWhite, slug, defaultCaptain,
  ratingColumns, dominantRatingKey, ratingSummary, isStarted, canDiscard,
} from '../js/logic.js';

const p = (no, types = [], name = `Hrac ${no}`) => ({ no, name, types, nat: 1800, fide: null });

function match(homeNos, awayNos, { homeTypes = {}, awayTypes = {} } = {}) {
  const s = newMatch({ today: '2026-11-02' });
  s.compId = 'kp';
  s.home.team = 'A';
  s.away.team = 'B';
  s.home.lineup = homeNos.map((n) => p(n, homeTypes[n] ?? []));
  s.away.lineup = awayNos.map((n) => p(n, awayTypes[n] ?? []));
  s.referee.name = 'Rozhodčí';
  s.home.captain = 'K1';
  s.away.captain = 'K2';
  s.venue = 'Herna';
  s.round = '1';
  return s;
}

test('typy hráčů: Z se vypouští', () => {
  assert.deepEqual(parseTypes('Z,ZK'), ['ZK']);
  assert.deepEqual(parseTypes('Z,H'), ['H']);
  assert.deepEqual(parseTypes('Z'), []);
  assert.deepEqual(parseTypes(''), []);
  assert.deepEqual(parseTypes('C'), ['C']);
  assert.deepEqual(parseTypes('Z,K'), ['K']);
});

test('limity podle čl. 3.6.2 a 3.6.3', () => {
  assert.equal(maxRestricted(8), 3);
  assert.equal(maxRestricted(5), 2);
  assert.equal(minPlayers(8), 4);
  assert.equal(minPlayers(5), 3);
});

test('H, V i C se počítají do limitu, K a ZK ne', () => {
  const l = [p(1, ['H']), p(2, ['V']), p(3, ['C']), p(4, ['K']), p(5, ['ZK']), p(6)];
  assert.equal(restrictedCount(l), 3);
});

test('formátování bodů a data', () => {
  assert.equal(fmtPoints(0), '0');
  assert.equal(fmtPoints(0.5), '½');
  assert.equal(fmtPoints(5.5), '5½');
  assert.equal(fmtPoints(8), '8');
  assert.equal(fmtDate('2026-11-02'), '2. 11. 2026');
});

test('barvy: domácí bílými na lichých šachovnicích', () => {
  assert.equal(homeIsWhite(1), true);
  assert.equal(homeIsWhite(2), false);
  assert.equal(homeIsWhite(7), true);
});

test('automatická kontumace neobsazených šachovnic', () => {
  assert.equal(autoResult(p(1), null), 'WK');
  assert.equal(autoResult(null, p(1)), 'LK');
  assert.equal(autoResult(null, null), 'XK');
  assert.equal(autoResult(p(1), p(1)), null);
});

test('součty: výsledky, kontumace a chybějící výsledky', () => {
  const s = match([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6]);
  // šachovnice 7 a 8: domácí hráč, host chybí -> 1K:0K
  assert.equal(boardResult(s, 7), 'WK');
  let t = totals(s, 8);
  assert.deepEqual(t.missing, [1, 2, 3, 4, 5, 6]);
  assert.equal(t.home, 2);
  setBoardResult(s, 1, 'W');
  setBoardResult(s, 2, 'D');
  setBoardResult(s, 3, 'L');
  setBoardResult(s, 4, 'D');
  setBoardResult(s, 5, 'W');
  setBoardResult(s, 6, 'D');
  t = totals(s, 8);
  assert.deepEqual(t.missing, []);
  assert.equal(t.home, 1 + 0.5 + 0 + 0.5 + 1 + 0.5 + 2);
  assert.equal(t.away, 0 + 0.5 + 1 + 0.5 + 0 + 0.5);
  assert.equal(fmtPoints(t.home), '5½');
});

test('výsledek se zruší, když se na šachovnici změní dvojice', () => {
  const s = match([1, 2], [1, 2]);
  setBoardResult(s, 1, 'W');
  assert.equal(boardResult(s, 1), 'W');
  s.home.lineup = [p(3), p(4)];
  assert.equal(boardResult(s, 1), null);
});

test('hráči se řadí podle pořadí na soupisce, ne podle výběru', () => {
  const s = match([5, 2, 9], [1]);
  setBoardResult(s, 1, 'W');
  // šachovnice 1 domácích je hráč č. 2
  assert.equal(s.results[1].h, 2);
});

test('limit hostů jen upozorní, nebrání vyplnění', () => {
  const s = match([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8], {
    homeTypes: { 1: ['H'], 2: ['V'], 3: ['C'], 4: ['H'] },
  });
  for (let b = 1; b <= 8; b++) setBoardResult(s, b, 'D');
  const issues = validate(s, { boards: 8 });
  const hit = issues.find((i) => /Domácí: hostů/.test(i.text));
  assert.ok(hit, 'upozornění musí být');
  assert.equal(hit.level, 'warn', 'je to upozornění, ne chyba');
  assert.equal(hasErrors(issues), false, 'jinak úplný zápis nesmí být kvůli limitu blokovaný');
});

test('kontrola: minimum hráčů v sestavě', () => {
  const s = match([1, 2, 3], [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(validate(s, { boards: 8 }).some((i) => i.level === 'error' && /nejméně 4/.test(i.text)));
});

test('kontrola: 5 šachovnic, limit 2 a minimum 3', () => {
  const s = match([1, 2, 3, 4, 5], [1, 2, 3, 4, 5], { awayTypes: { 1: ['H'], 2: ['H'], 3: ['V'] } });
  const issues = validate(s, { boards: 5 });
  assert.ok(issues.some((i) => /Hosté: hostů.*nejvýše 2/.test(i.text)));
  s.away.lineup = [p(1), p(2)];
  assert.ok(validate(s, { boards: 5 }).some((i) => /nejméně 3/.test(i.text)));
});

test('kompletní zápis bez chyb', () => {
  const s = match([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8]);
  for (let b = 1; b <= 8; b++) setBoardResult(s, b, 'D');
  s.sig = { home: 'x', ref: 'x', away: 'x' };
  assert.deepEqual(validate(s, { boards: 8 }, { forFinal: true }), []);
});

test('kontrola: chybějící podpisy a kapitáni v jednom řádku', () => {
  const s = match([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8]);
  for (let b = 1; b <= 8; b++) setBoardResult(s, b, 'D');
  s.home.captain = '';
  s.away.captain = '';
  s.sig = { ref: 'x' };
  const texts = validate(s, { boards: 8 }, { forFinal: true }).map((i) => i.text);
  assert.ok(texts.includes('Chybí jméno kapitána domácích a hostů.'), texts.join(' | '));
  assert.ok(texts.includes('Chybí podpis kapitána domácích a kapitána hostů.'), texts.join(' | '));
  s.sig = {};
  s.away.captain = 'Novák Jan';
  const t2 = validate(s, { boards: 8 }, { forFinal: true }).map((i) => i.text);
  assert.ok(t2.includes('Chybí jméno kapitána domácích.'));
  assert.ok(t2.includes('Chybí podpis kapitána domácích, rozhodčího a kapitána hostů.'));
});

test('výchozí kapitán: hráč typu K, jinak hlavička soupisky', () => {
  assert.equal(defaultCaptain({ captain: 'Jan Novák', players: [p(1, ['K'], 'Novak, Jan')] }), 'Novak, Jan');
  assert.equal(defaultCaptain({ captain: 'Michael Pospíchal', players: [p(1)] }), 'Michael Pospíchal');
  assert.equal(defaultCaptain(null), '');
});

test('slug odstraní diakritiku', () => {
  assert.equal(slug('Ústí nad Labem "B"'), 'Usti-nad-Labem-B');
});

test('kolonky s ratingem: jen ty, které jsou v datech', () => {
  const only = (obj) => ({ no: 1, name: 'X', types: [], rtg: null, fide: null, nat: null, ...obj });
  assert.deepEqual(ratingColumns([only({ rtg: 2003 })]).map((c) => c.short), ['Elo']);
  assert.deepEqual(ratingColumns([only({ nat: 1950 })]).map((c) => c.short), ['Nár.']);
  assert.deepEqual(ratingColumns([only({ fide: 1920 })]).map((c) => c.short), ['FIDE']);
  assert.deepEqual(ratingColumns([only({ fide: 1920, nat: 1950 })]).map((c) => c.short), ['FIDE', 'Nár.']);
  assert.deepEqual(ratingColumns([only({ rtg: 0 })]).map((c) => c.short), ['Elo'], 'bez ratingu zůstane jedna kolonka');
  assert.deepEqual(ratingColumns([]).map((c) => c.short), ['Elo']);
});

test('kolonky s ratingem: nula a null se nepočítají', () => {
  const players = [
    { no: 1, name: 'A', types: [], rtg: 1800, fide: 0, nat: null },
    { no: 2, name: 'B', types: [], rtg: 1750, fide: null, nat: null },
  ];
  assert.deepEqual(ratingColumns(players).map((c) => c.short), ['Elo'], 'FIDE 0 nevytvoří prázdnou kolonku');
  assert.equal(dominantRatingKey(players), 'rtg');
});

test('výpis ratingů hráče', () => {
  assert.equal(ratingSummary({ rtg: 2003, fide: null, nat: null }), '2003');
  assert.equal(ratingSummary({ rtg: null, fide: 1920, nat: 1950 }), 'FIDE 1920 · Nár. 1950');
  assert.equal(ratingSummary({ rtg: null, fide: null, nat: null }), '');
});

test('počet šachovnic: ze soutěže, ale zápis ho může přebít', () => {
  const s = match([1, 2, 3, 4, 5], [1, 2, 3, 4, 5]);
  assert.equal(matchBoards(s, { boards: 8 }), 8, 'bez vlastní hodnoty platí soutěž');
  s.boards = 5;
  assert.equal(matchBoards(s, { boards: 8 }), 5, 'vlastní hodnota má přednost');
  s.boards = null;
  assert.equal(matchBoards(s, { boards: 5 }), 5);
  s.boards = 0;
  assert.equal(matchBoards(s, { boards: 8 }), 8, 'nesmysl se ignoruje');
  s.boards = 99;
  assert.equal(matchBoards(s, { boards: 8 }), 8);
  assert.equal(matchBoards({}, null), 8, 'bez soutěže se předpokládá 8');
});

test('kontrola počítá s přebitým počtem šachovnic', () => {
  const s = match([1, 2, 3], [1, 2, 3]);
  s.boards = 5;
  // 3 hráči jsou při 5 šachovnicích v pořádku (minimum je 3), při 8 ne
  assert.equal(validate(s, { boards: 8 }).some((i) => /nejméně/.test(i.text)), false);
  s.boards = null;
  assert.ok(validate(s, { boards: 8 }).some((i) => /nejméně 4/.test(i.text)));
});

test('loga: výchozí jsou všechna zapnutá, použijí se jen ta s obrázkem', async () => {
  const { activeLogos, logoFlags } = await import('../js/logic.js');
  const s = newMatch({ today: '2026-11-02' });
  assert.deepEqual(logoFlags(s), { svaz: true, kraj: true, home: true, away: true });
  // starší zápis bez voleb log
  delete s.logos;
  assert.equal(logoFlags(s).svaz, true);
  const img = { svaz: 'svaz.png', kraj: null, home: 'home.png' };
  assert.deepEqual(activeLogos(s, img), { svaz: 'svaz.png', kraj: null, home: 'home.png', away: null });
  // bez loga
  s.logos = { svaz: false, kraj: false, home: false, away: false };
  assert.deepEqual(activeLogos(s, img), { svaz: null, kraj: null, home: null, away: null });
});

test('e-mail: předmět a text se skóre a výsledky šachovnic', async () => {
  const { mailSubject, mailBody } = await import('../js/logic.js');
  const s = match([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8]);
  const comp = { short: 'KP II A', name: 'Krajský přebor II. třídy', season: '2026/2027', boards: 8 };
  assert.equal(mailSubject(s, comp), 'Zápis o utkání KP II A, 1. kolo: A – B');
  for (let b = 1; b <= 8; b++) setBoardResult(s, b, b % 2 ? 'W' : 'L');
  assert.equal(mailSubject(s, comp), 'Zápis o utkání KP II A, 1. kolo: A – B 4:4');
  const body = mailBody(s, comp);
  assert.match(body, /Soutěž: KP II A, 1\. kolo \(2026\/2027\)/);
  assert.match(body, /A – B {2}4 : 4/);
  assert.match(body, /1\. Hrac 1 – Hrac 1 {2}1 : 0/);
  assert.match(body, /Rozhodčí: Rozhodčí/);
  assert.match(body, /v příloze/);
  assert.match(mailBody(s, comp, { attached: false, fileName: 'z.pdf' }), /přikládám jako PDF \(z\.pdf\)/);
});

test('e-mail: kapitáni z chess.cz do kopie a odkaz mailto', async () => {
  const { teamMail, mailtoHref, mailList } = await import('../js/logic.js');
  const comp = { teams: [{ name: 'A', mail: 'a@x.cz' }, { name: 'B', mail: 'b@y.cz' }, { name: 'C', mail: '' }] };
  assert.equal(teamMail(comp, 'A'), 'a@x.cz');
  assert.equal(teamMail(comp, 'C'), '');
  assert.equal(teamMail(comp, 'X'), '');
  assert.equal(teamMail(null, 'A'), '');
  assert.equal(teamMail(comp, ''), '');
  assert.deepEqual(mailList(' a@x.cz;b@y.cz,  A@x.cz '), ['a@x.cz', 'b@y.cz']);
  assert.equal(
    mailtoHref({ to: 'ved@x.cz', cc: 'a@x.cz, b@y.cz', subject: 'Zápis', body: 'a b' }),
    'mailto:ved@x.cz?cc=a@x.cz,b@y.cz&subject=Z%C3%A1pis&body=a%20b',
  );
  assert.equal(mailtoHref({ to: '', subject: 'S' }), 'mailto:?subject=S&body=');
});

test('plátno: barvy s drobným šumem (Brave) projdou, zablokované plátno ne', async () => {
  const { nearColor } = await import('../js/logic.js');
  assert.ok(nearColor([10, 200, 30, 255], [10, 200, 30]));
  assert.ok(nearColor([11, 199, 31, 254], [10, 200, 30]), 'šum o jednotky z Brave nevadí');
  assert.ok(!nearColor([255, 255, 255, 255], [10, 200, 30]), 'bílé plátno (blokované čtení)');
  assert.ok(!nearColor([0, 0, 0, 0], [10, 200, 30]), 'průhledné plátno');
  assert.ok(!nearColor([93, 12, 177, 255], [250, 20, 140]), 'náhodná data');
  assert.ok(!nearColor(undefined, [10, 200, 30]));
});

test('zahození zápisu bez dotazu: jen prázdný nebo ve stejné verzi v archivu', () => {
  assert.ok(!isStarted(newMatch()));
  assert.ok(canDiscard(newMatch(), []));
  const signed = newMatch();
  signed.sig.ref = 'data:image/png;base64,AA==';
  assert.ok(!canDiscard(signed, []), 'podpis se bez dotazu nezahodí');
  const s = match([1], [1]);
  s.updatedAt = '2026-12-26T10:00:00.000Z';
  assert.ok(!canDiscard(s, []), 'v archivu není');
  assert.ok(canDiscard(s, [{ ...s }]), 'v archivu je tatáž verze');
  assert.ok(!canDiscard({ ...s, updatedAt: '2026-12-26T10:05:00.000Z' }, [s]), 'po archivaci upravený');
});

test('změna počtu šachovnic nechá zadané výsledky', () => {
  const s = match([1, 2, 3], [1, 2, 3]);
  setBoardResult(s, 1, 'W');
  setBoardResult(s, 3, 'D');
  assert.deepEqual(totals(s, 2), { home: 1, away: 0, missing: [2] });
  assert.equal(boardResult(s, 3), 'D');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toDoc, parseRegionPage, parseLeagues, parseDetail, parseBoards, detectBoards, boardsUrl, parseAllRosters, parseSchedule, fetchCompetition, fetchHtml, rostersUrl, scheduleUrl, parseVenue, cleanVenue, venueDue, teamUrl, parseTeamMail, parseLeaderMail, findMail } from '../scripts/chesscz.mjs';
import { parseKraj, seasonYear, makeEntry, otherSeason } from '../scripts/import_chesscz.mjs';
import { addTeamInfo } from '../scripts/fetch_data.mjs';
import { readData, writeData, indexEntry } from '../scripts/data_store.mjs';

const fixture = (f) => fs.readFileSync(new URL(`./fixtures/chesscz/${f}`, import.meta.url), 'utf8');

test('chess.cz: soutěže kraje', () => {
  const list = parseRegionPage(toDoc(fixture('kraj.html')));
  assert.equal(list.length, 5);
  assert.deepEqual(list[0], { chesscz: 3459, name: 'Krajský přebor ÚKŠS' });
  assert.equal(list[4].name, "Krajský přebor III. třídy 'B'");
});

test('chess.cz: celostátní soutěže dospělých i mládeže', () => {
  const list = parseLeagues(toDoc(fixture('vyber-kraje.html')));
  assert.equal(list.length, 17);
  assert.equal(list[0].name, 'šachy.cz Extraliga');
  assert.ok(list.some((x) => x.name === "1. liga mládeže 'D'"));
});

test('chess.cz: detail soutěže a počet šachovnic', () => {
  const d = parseDetail(toDoc(fixture('soutez.html')));
  assert.equal(d.tnr, 1507857);
  assert.deepEqual(d.rounds, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(parseBoards(toDoc(fixture('sachovnice.html'))), 5); // KP III A: řádky v těle tabulky, součet je v patičce
  assert.equal(parseBoards(toDoc('<html><body><p>Kolo se ještě nehrálo.</p></body></html>')), 0);
});

test('chess.cz: počet šachovnic z prvního odehraného kola', async () => {
  const pages = { [boardsUrl(1, 1)]: '<p>nic</p>', [boardsUrl(1, 2)]: fixture('sachovnice.html') };
  assert.equal(await detectBoards(1, [1, 2, 3], { get: async (u) => pages[u] ?? '' }), 5);
  assert.equal(await detectBoards(1, [], { get: async () => '' }), 0);
});

test('import: kraj, ročník a záznam soutěže', () => {
  assert.equal(parseKraj('Ústecký kraj (ÚKŠS)'), 'UKSS');
  assert.equal(parseKraj('ÚKŠS'), 'UKSS');
  assert.equal(parseKraj('ukss'), 'UKSS');
  assert.equal(parseKraj('Celostátní soutěže (ŠSČR)'), 'CR');
  assert.equal(parseKraj('Celá republika'), 'vse');
  assert.equal(parseKraj('nesmysl'), null);
  assert.equal(seasonYear({ season: '2026/2027' }), 2026);
  // chess.cz občas odkazuje na loňský turnaj na chess-results
  assert.equal(otherSeason('Krajský přebor KHŠS 2024/2025', 2026), true);
  assert.equal(otherSeason('KHŠS - Krajský přebor družstev 2024/5', 2026), true);
  assert.equal(otherSeason('2. liga D 2026/27', 2026), false);
  assert.equal(otherSeason('Krajský přebor ÚKŠS 2026/2027', 2026), false);
  assert.equal(otherSeason('Krajský přebor 26/27', 2026), false);
  assert.equal(otherSeason('Krajský přebor', 2026), false);
  assert.equal(seasonYear({}, new Date('2027-03-01')), 2026);
  assert.equal(seasonYear({}, new Date('2027-09-01')), 2027);
  const e = makeEntry({ chesscz: 3460, name: "Krajský přebor II.třídy 'A'", tnr: 1508693, boards: 8, region: 'UKSS', season: '2026/2027' });
  assert.deepEqual(e, { id: 't1508693', short: 'KP II A', name: "Krajský přebor II.třídy 'A'", group: '', tnr: 1508693, boards: 8, region: 'UKSS', chesscz: 3460, season: '2026/2027' });
  const guess = makeEntry({ chesscz: 1, name: '2. liga \'A\'', tnr: 5, boards: 0, region: 'CR' });
  assert.equal(guess.boards, 8);
  assert.equal(guess.boardsUnverified, true);
});

test('rozdělená data: zápis, čtení, smazání odebrané soutěže', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zapis-data-'));
  const comp = (id) => ({ id, short: id, name: id, tnr: 1, boards: 8, teams: [{ name: 'A', players: [] }], rounds: [{ no: 1, date: '2026-10-11' }, { no: 2, date: '2027-04-18' }] });
  let changed = await writeData(dir, { season: '2026/2027', comps: [comp('a'), comp('b')] });
  assert.ok(changed.includes('index.json') && changed.includes('comp/a.json'));
  assert.deepEqual(await writeData(dir, { season: '2026/2027', comps: [comp('a'), comp('b')] }), []); // beze změn
  const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  assert.deepEqual(idx.competitions[0], { id: 'a', short: 'a', name: 'a', tnr: 1, boards: 8, teamCount: 1, roundCount: 2, firstRound: '2026-10-11', lastRound: '2027-04-18' });
  changed = await writeData(dir, { season: '2026/2027', comps: [comp('a')] });
  assert.ok(changed.includes('comp/b.json (smazáno)'));
  const back = await readData(dir);
  assert.deepEqual([...back.comps.keys()], ['a']);
  assert.equal(back.comps.get('a').teams.length, 1);
  assert.deepEqual(indexEntry(comp('x')).teamCount, 1);
  fs.rmSync(dir, { recursive: true });
});

test('chess.cz: všechny soupisky soutěže (jména s diakritikou, národní Elo i FIDE)', () => {
  const teams = parseAllRosters(toDoc(fixture('soupisky.html')));
  assert.equal(teams.length, 3);
  assert.equal(teams[0].name, 'TJ Sokol Údlice "B"');
  // číslo družstva z odkazu v popisku tabulky (stránka družstva s hrací místností)
  assert.equal(teams[0].cz, 215330);
  assert.equal(teamUrl(3459, 215330), 'https://www.chess.cz/soutez/druzstvo/3459/215330/');
  assert.ok(teams[0].players.length >= 15);
  assert.deepEqual(teams[0].players[0], { no: 1, id: 34231, name: 'Horák Aleš', types: ['V'], rtg: null, nat: 2098, fide: 2120 });
  // kapitán je hráč s typem K, typ Z (registrace) se vynechá
  for (const t of teams) {
    const k = t.players.find((p) => p.types.includes('K'));
    assert.equal(t.captain, k?.name ?? '');
    assert.ok(t.players.every((p) => !p.types.includes('Z')));
  }
});

test('chess.cz: kompletní rozpis kol', () => {
  const rounds = parseSchedule(toDoc(fixture('rozpis.html')));
  assert.deepEqual(rounds.map((r) => [r.no, r.date, r.matches.length]), [[1, '2026-10-18', 6], [2, '2026-11-08', 6]]);
  assert.deepEqual(rounds[0].matches[0], { home: 'CHESS MOST "A"', away: 'TJ Sokol Údlice "B"' });
});

test('chess.cz: celá soutěž dvěma dotazy', async () => {
  const urls = [];
  const pages = { [rostersUrl(3459)]: fixture('soupisky.html'), [scheduleUrl(3459)]: fixture('rozpis.html') };
  const c = await fetchCompetition(3459, { get: async (u) => (urls.push(u), pages[u]) });
  assert.equal(urls.length, 2);
  assert.equal(c.teams.length, 3);
  assert.equal(c.rounds.length, 2);
});

test('chess.cz: soutěž bez zadaných kol (rozpis vrací 404) si nechá soupisky', async () => {
  const notFound = (u) => Object.assign(new Error(`${u}: HTTP 404`), { status: 404 });
  const get = async (u) => {
    if (u === scheduleUrl(3394)) throw notFound(u);
    return fixture('soupisky.html');
  };
  const c = await fetchCompetition(3394, { get });
  assert.equal(c.teams.length, 3);
  assert.deepEqual(c.rounds, []);
  assert.equal(c.noSchedule, true);

  // jiná chyba než 404 (výpadek, 500) zůstává chybou
  const down = async (u) => {
    if (u === scheduleUrl(3394)) throw Object.assign(new Error('HTTP 500'), { status: 500 });
    return fixture('soupisky.html');
  };
  await assert.rejects(fetchCompetition(3394, { get: down }), /HTTP 500/);
});

test('chess.cz: stránka 404 se nezkouší znovu, jiná chyba ano', async () => {
  const real = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => (calls++, new Response('nenalezeno', { status: 404 }));
    await assert.rejects(fetchHtml('https://www.chess.cz/soutez/rozpis/3394/', { pause: 0 }), (e) => e.status === 404 && /HTTP 404/.test(e.message));
    assert.equal(calls, 1);

    calls = 0;
    globalThis.fetch = async () => (calls++, calls < 2 ? new Response('chyba', { status: 503 }) : new Response('<p>ok</p>'));
    assert.equal(await fetchHtml('https://www.chess.cz/x/', { pause: 0, retries: 2 }), '<p>ok</p>');
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = real;
  }
});

test('import: soutěž jen na chess.cz dostane id podle chess.cz', () => {
  const e = makeEntry({ chesscz: 3458, name: 'Krajský přebor I.třídy', tnr: null, boards: 8, region: 'JmSS', season: '2026/2027' });
  assert.equal(e.id, 'c3458');
  assert.equal(e.tnr, undefined);
  assert.equal(e.short, 'KP');
});

test('chess.cz: hrací místnost ze stránky družstva', () => {
  assert.equal(parseVenue(toDoc(fixture('druzstvo.html'))), 'Pernerova 18, 180 00 Praha 8');
  assert.equal(parseVenue(toDoc('<table><tr><td>Hrací místnost</td><td></td></tr></table>')), '', 'oddíl ji nezadal');
  assert.equal(parseVenue(toDoc('<table><tr><td>Kapitán družstva</td><td>X</td></tr></table>')), null, 'řádek chybí');
});

test('chess.cz: e-mail kapitána ze stránky družstva, bez telefonu', () => {
  assert.equal(parseTeamMail(toDoc(fixture('druzstvo.html'))), 'kapitan@example.com');
  const row = (label, v) => `<tr><td>${label}</td><td>${v}</td></tr>`;
  // kapitán bez e-mailu: e-mail zástupce
  const noCap = `<table>${row('Kapitán družstva', 'Jan Novák, 606144420')}${row('Zástupce / Org. pracovník', 'Ivan H, Hrabal.I@Seznam.cz')}</table>`;
  assert.equal(parseTeamMail(toDoc(noCap)), 'hrabal.i@seznam.cz');
  const captain = row('Kapitán družstva', 'Jan Novák, 606144420');
  const deputy = row('Zástupce / Org. pracovník', 'Ivan H, i@h.cz');
  assert.equal(parseTeamMail(toDoc(`<table>${captain}${row('Zástupce / Org. pracovník', '')}</table>`)), '', 'nikdo ho nezadal');
  assert.equal(parseTeamMail(toDoc(`<table>${captain}</table>`)), null, 'řádek zástupce chybí');
  assert.equal(parseTeamMail(toDoc(`<table>${deputy}</table>`)), null, 'bez řádku kapitána se nebere zástupce');
  assert.equal(findMail('Pavel Chrz, pavel.chrz@sachyusti.cz, 606144420'), 'pavel.chrz@sachyusti.cz');
  assert.equal(findMail('nic'), '');
});

test('chess.cz: e-mail vedoucího soutěže z detailu soutěže', () => {
  assert.equal(parseLeaderMail(toDoc(fixture('soutez.html'))), 'simonperoutka05@gmail.com');
  assert.equal(parseLeaderMail(toDoc('<ul><li>Vedoucí: X</li><li>Telefon: 1</li></ul>')), null, 'položka chybí');
  assert.equal(parseLeaderMail(toDoc('<ul><li>Vedoucí: X</li><li>Email:</li></ul>')), '', 'nevyplněný');
  assert.equal(parseLeaderMail(toDoc('<ul><li>Email: <a href="mailto:a@b.cz">a@b.cz</a></li></ul>')), null);
});

test('chess.cz: úklid textu hrací místnosti (chess.cz ho zkracuje na 70 znaků)', () => {
  const cases = [
    ['Adresa hrací místnosti: Obecní dům Líně, Hornická 848, 330 21 Líně', 'Obecní dům Líně, Hornická 848, 330 21 Líně'],
    ['Vlašim Sportovní 1570 Sporthotel klubovna  V hrací místnosti jsou povi', 'Vlašim Sportovní 1570 Sporthotel klubovna'],
    ['Zasedací místnost SK OAZA Praha, Jeremenkova 106, 140 00 Praha 4, Zast', 'Zasedací místnost SK OAZA Praha, Jeremenkova 106, 140 00 Praha 4'],
    ['Vráž u Písku 398 32  , Vráž 1 lázně hotel Vráž', 'Vráž u Písku 398 32, Vráž 1 lázně hotel Vráž'],
    // celý (nezkrácený) text zůstane i s upřesněním, kudy dovnitř
    ['Tábor Fugnerova 822 sokolovna 2. Patro vchod seshora od budovy KB', 'Tábor Fugnerova 822 sokolovna 2. Patro vchod seshora od budovy KB'],
    // zkrácený text bez čárky: useknuté slovo pryč
    ['Dlouhá ulice bez čárek a bez poznámek která se ale nevejde do sedmdesáti', 'Dlouhá ulice bez čárek a bez poznámek která se ale nevejde do'],
    ['', ''],
  ];
  for (const [raw, want] of cases) assert.equal(cleanVenue(raw), want, raw);
});

test('chess.cz: hrací místnosti se ověřují po čtvrtinách, za čtyři týdny všechny', () => {
  const week = 7 * 864e5;
  for (const id of [216191, 216192, 216193, 216194]) {
    const due = [0, 1, 2, 3].filter((w) => venueDue(id, w * week));
    assert.equal(due.length, 1, String(id));
  }
});

test('stránky družstev: údaj z minula zůstane, když řádek chybí nebo stránka nejde stáhnout', async () => {
  const page = (venue, captain) => `<table>${venue}${captain}<tr><td>Zástupce</td><td></td></tr></table>`;
  const row = (label, v) => `<tr><td>${label}</td><td>${v}</td></tr>`;
  const run = async (html) => {
    const team = { cz: 1, name: 'A' };
    const get = async () => html ?? Promise.reject(new Error('HTTP 500'));
    await addTeamInfo(10, [team], [{ cz: 1, name: 'A', venue: 'Stará 1', mail: 'stary@a.cz' }], { force: true, get });
    return [team.venue, team.mail];
  };
  assert.deepEqual(await run(page(row('Hrací místnost', 'Nová 2'), row('Kapitán družstva', 'X, novy@a.cz'))), ['Nová 2', 'novy@a.cz']);
  assert.deepEqual(await run(page(row('Hrací místnost', ''), row('Kapitán družstva', ''))), ['', ''], 'oddíl údaje smazal');
  assert.deepEqual(await run(page(row('Místo', 'Nová 2'), row('Vedoucí družstva', 'X'))), ['Stará 1', 'stary@a.cz'], 'přejmenované popisky');
  assert.deepEqual(await run(null), ['Stará 1', 'stary@a.cz'], 'stránka nejde stáhnout');
});

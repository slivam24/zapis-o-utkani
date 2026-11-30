import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { xlsToGrid } from '../scripts/xls.mjs';
import { readLok, applyLok, lokIndex, fetchLok, keepRatings } from '../scripts/lok.mjs';
import { unpackLok, searchLok, plain } from '../js/lok.js';
import { toDoc, parseAllRosters } from '../scripts/chesscz.mjs';

// Výřez listiny LOK ve formátu .xls (BIFF8) se stejnými sloupci jako lok_sm_cz.xls z elo.miramal.com.
// Dlouhá jména na konci jsou výplň, aby tabulka textů přesáhla jeden záznam (záznamy CONTINUE).
const xls = () => fs.readFileSync(new URL('./fixtures/lok.xls', import.meta.url));
const lok = () => readLok(xls(), { min: 1 });

test('xls: buňky prvního listu, diakritika a text přes víc záznamů', () => {
  const grid = xlsToGrid(xls());
  assert.equal(grid.length, 66);
  assert.deepEqual(grid[0].slice(0, 9), ['ID_no', 'Name', 'ClubName', 'BirthDay', 'Sex', 'Rtg_nat', 'Rtg_int', 'Title', 'FIDE_no']);
  assert.deepEqual(grid[1].slice(0, 9), [2231, 'Drobný Zbyněk', 'Šachový klub Louny z.s.', '00.00.1970', '', 1813, 1827, '', 318230]);
  assert.equal(grid[6][1], `Hráč 001 ${'ŘŽČ'.repeat(30)}`);
  assert.equal(grid[65][1], `Hráč 060 ${'abc'.repeat(45)}`);
  assert.equal(grid[65][2], `Klub ${'Ústí '.repeat(20)}60`);
});

test('xls: jiný soubor než .xls se odmítne', () => {
  assert.throws(() => xlsToGrid(new Uint8Array(1024)), /není ve formátu .xls/);
  assert.throws(() => xlsToGrid(Buffer.from('ID_no;Name\n1;Novák Jan\n')), /není ve formátu .xls/);
});

test('LOK: hráči podle ID i FIDE ID, pojistka proti useknuté listině', () => {
  const l = lok();
  assert.equal(l.size, 65);
  assert.deepEqual(l.byId.get(34231), { id: 34231, name: 'Horák Aleš', nat: 2101, fide: 2133, fideId: 345678, club: 'ŠK Ústí', year: 1990 });
  assert.equal(l.byFide.get(23767537).name, 'Kříž Denis');
  assert.equal(l.byId.get(5002).fideId, 0);
  assert.throws(() => readLok(xls()), /jen 65 hráčů/);
});

test('LOK: aktuální Elo podle ID z chess.cz, bez ratingu v LOK zůstává soupiska', () => {
  const teams = [
    {
      name: 'ŠK',
      captain: '',
      players: [
        { no: 1, id: 2231, name: 'Drobný Zbyněk', types: [], rtg: null, nat: 1790, fide: 1800 },
        { no: 2, id: 44344, name: 'Novák Jan', types: [], rtg: null, nat: 1650, fide: null },
        { no: 3, id: 777, name: 'Nikdo Neznámý', types: [], rtg: null, nat: 1500, fide: null },
        { no: 4, name: 'Bez Odkazu', types: [], rtg: null, nat: 1400, fide: null },
        { no: 5, id: 5002, name: 'Novakova Eva', types: [], rtg: null, nat: 1450, fide: 1520 },
      ],
    },
  ];
  const st = applyLok(teams, lok());
  const [a, b, c, d, e] = teams[0].players;
  assert.deepEqual([a.nat, a.fide], [1813, 1827]);
  assert.deepEqual([b.nat, b.fide], [1650, null], 'v LOK bez ratingu: zůstává Elo ze soupisky');
  assert.deepEqual([c.nat, d.nat], [1500, 1400], 'hráč mimo LOK a hráč bez ID se nemění');
  assert.deepEqual([e.name, e.nat, e.fide], ['Nováková Eva', 1500, 1520], 'FIDE v LOK chybí, zůstává ze soupisky');
  assert.deepEqual(st, { players: 5, matched: 3, rating: 2, name: 1 });
});

test('LOK: soupiska z chess-results podle FIDE ID, jméno s diakritikou a kapitán', () => {
  const teams = [
    {
      name: 'SK Děčín',
      captain: 'Kriz, Denis',
      players: [{ no: 1, fideId: 23767537, name: 'Kriz, Denis', types: ['K'], rtg: 2003, nat: null, fide: null }],
    },
  ];
  applyLok(teams, lok());
  assert.deepEqual(teams[0].players[0], { no: 1, fideId: 23767537, name: 'Kříž Denis', types: ['K'], rtg: null, nat: 1990, fide: 2011 });
  assert.equal(teams[0].captain, 'Kříž Denis');
});

test('LOK: jiné jméno u stejného ID se nepřepisuje', () => {
  const teams = [{ name: 'X', captain: '', players: [{ no: 1, id: 34231, name: 'Horáková Alena', types: [], rtg: null, nat: 2000, fide: null }] }];
  applyLok(teams, lok());
  assert.equal(teams[0].players[0].name, 'Horáková Alena');
  assert.equal(teams[0].players[0].nat, 2101);
});

test('LOK: soupisky z chess.cz nesou ID hráče a doplní se z listiny', () => {
  const html = fs.readFileSync(new URL('./fixtures/chesscz/soupisky.html', import.meta.url), 'utf8');
  const teams = parseAllRosters(toDoc(html));
  assert.ok(teams.flatMap((t) => t.players).every((p) => Number.isInteger(p.id) && p.id > 0));
  applyLok(teams, lok());
  assert.deepEqual(teams[0].players[0], { no: 1, id: 34231, name: 'Horák Aleš', types: ['V'], rtg: null, nat: 2101, fide: 2133 });
});

test('LOK pro aplikaci: zhuštěná listina s oddíly a ročníky', () => {
  const idx = lokIndex(lok());
  assert.equal(idx.players.length, 65);
  const row = idx.players.find((r) => r[0] === 2231);
  assert.deepEqual(row, [2231, 'Drobný Zbyněk', idx.clubs.indexOf('Šachový klub Louny z.s.'), 1970, 1813, 1827]);
  assert.ok(idx.clubs.length < idx.players.length, 'oddíly se neopakují');
  // seřazeno podle jména
  const names = idx.players.map((r) => r[1]);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'cs')));
  const p = unpackLok(idx).find((x) => x.id === 2231);
  assert.deepEqual({ ...p, key: undefined }, { id: 2231, name: 'Drobný Zbyněk', club: 'Šachový klub Louny z.s.', year: 1970, nat: 1813, fide: 1827, key: undefined });
});

test('LOK pro aplikaci: hledání podle jména bez diakritiky a podle čísla LOK', () => {
  const list = unpackLok({
    clubs: ['ŠK Louny', 'TJ Žatec'],
    players: [
      [10, 'Novák Jan', 0, 1980, 1900, 2000],
      [11, 'Nováková Jana', 1, 1990, 1700, 0],
      [12, 'Janák Petr', 1, 1975, 1800, 0],
      [123, 'Dvořák Jiří', -1, 0, 0, 0],
      [1234, 'Černý Jan', 0, 2001, 1500, 0],
    ],
  });
  assert.equal(plain('Dvořák Jiří'), 'dvorak jiri');
  assert.deepEqual(searchLok(list, 'novak').map((p) => p.id), [10, 11]);
  assert.deepEqual(searchLok(list, 'nov ja').map((p) => p.id), [10, 11]);
  // příjmení napřed, pak shoda v křestním jménu
  assert.deepEqual(searchLok(list, 'jan').map((p) => p.id), [12, 10, 11, 1234]);
  assert.deepEqual(searchLok(list, 'DVORAK').map((p) => p.id), [123]);
  assert.deepEqual(searchLok(list, '123').map((p) => p.id), [123, 1234]);
  assert.deepEqual(searchLok(list, 'n'), []);
  assert.equal(searchLok(list, 'jan', 2).length, 2);
});

test('LOK: stažení zkusí znovu, když server krátce nejde', async () => {
  let calls = 0;
  const buf = xls();
  const get = async () => {
    calls++;
    if (calls < 3) throw new Error('fetch failed');
    return { ok: true, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  };
  const orig = console.error;
  console.error = () => {};
  try {
    await assert.rejects(fetchLok('x', { tries: 2, waits: [0], get }), /fetch failed \(2 pokusy\)/);
    calls = 0;
    // pojistka proti useknuté listině je i tady, 65 hráčů je málo
    await assert.rejects(fetchLok('x', { tries: 3, waits: [0], get }), /jen 65 hráčů/);
    assert.equal(calls, 3);
  } finally {
    console.error = orig;
  }
});

test('LOK nejde stáhnout: Elo zůstane z minulé aktualizace, ne ze soupisky', () => {
  const old = [
    { name: 'ŠK Ústí', cz: 7, captain: 'Kříž Denis', players: [
      { no: 1, id: 5001, name: 'Kříž Denis', rtg: null, nat: 1990, fide: 2011 },
      { no: 2, name: 'Novák Jan', rtg: null, nat: 1700, fide: null },
      { no: 3, fideId: 999, name: 'Doe John', rtg: null, nat: null, fide: 2200 },
    ] },
  ];
  const fresh = [
    { name: 'ŠK Ústí', cz: 7, captain: 'Kriz Denis', players: [
      { no: 1, id: 5001, name: 'Kriz Denis', rtg: null, nat: 1950, fide: 2000 },
      { no: 2, name: 'Novák Jan', rtg: 1650, nat: null, fide: null },
      { no: 3, fideId: 999, name: 'Doe John', rtg: 2150, nat: null, fide: null },
      { no: 4, name: 'Nový Hráč', rtg: 1500, nat: null, fide: null },
    ] },
  ];
  assert.equal(keepRatings(fresh, old), 3);
  const [p1, p2, p3, p4] = fresh[0].players;
  assert.deepEqual([p1.name, p1.nat, p1.fide], ['Kříž Denis', 1990, 2011]);
  assert.equal(fresh[0].captain, 'Kříž Denis');
  assert.deepEqual([p2.rtg, p2.nat], [null, 1700]);
  assert.deepEqual([p3.rtg, p3.fide], [null, 2200]);
  // nový hráč na soupisce si nechá Elo ze soupisky
  assert.equal(p4.rtg, 1500);
  assert.equal(keepRatings(fresh, undefined), 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sscrData, compFields, shortSeason, refereeLine, playerInfo, SSCR_BACKGROUND, SSCR_MAX_BOARDS } from '../js/render-sscr.js';
import { newMatch, setBoardResult } from '../js/logic.js';

const pl = (no, name, extra = {}) => ({ no, name, types: [], rtg: null, fide: null, nat: null, ...extra });

test('svazový originál: soutěž a skupina zvlášť, jak se píšou na papír', () => {
  assert.deepEqual(compFields({ short: 'KP II B', name: 'Krajský přebor II. třídy', group: 'B' }), { comp: 'KP II', group: 'B' });
  assert.deepEqual(compFields({ short: '2. liga A', name: "2. liga 'A'", group: '' }), { comp: '2. liga', group: 'A' });
  assert.deepEqual(compFields({ short: '1. liga východ', name: '1. liga - východ' }), { comp: '1. liga', group: 'východ' });
  assert.deepEqual(compFields({ short: 'KS I západ' }), { comp: 'KS I', group: 'západ' });
  assert.deepEqual(compFields({ short: 'KP', name: 'Krajský přebor' }), { comp: 'KP', group: '' });
  assert.deepEqual(compFields({ short: 'RP Kroměříž' }), { comp: 'RP Kroměříž', group: '' });
  // vlastní soutěž bez zkratky: zkratka z názvu
  assert.deepEqual(compFields({ name: 'Krajský přebor II. třídy', group: 'A' }), { comp: 'KP II', group: 'A' });
});

test('svazový originál: sezóna krátce, rozhodčí se jménem, e-mailem a funkcí, hráč s Elem bez LOK', () => {
  assert.equal(shortSeason('2026/2027'), '2026/27');
  assert.equal(shortSeason('2026'), '2026');
  assert.equal(refereeLine({ name: 'Jan Řeháček', email: 'r@example.cz', role: 'delegated' }), 'Jan Řeháček, r@example.cz');
  assert.equal(refereeLine({ name: 'Jan Kapitán', role: 'captain' }), 'Jan Kapitán (kapitán domácího družstva)');
  // Elo FIDE, jinak národní; číslo LOK ani typ hráče se nepíšou
  assert.equal(playerInfo(pl(1, 'Novák Jan', { fide: 2100, nat: 2150, id: 12345, types: ['H'] })), '(2100)');
  assert.equal(playerInfo(pl(1, 'Novák Jan', { nat: 1950 })), '(1950)');
  assert.equal(playerInfo(pl(1, 'Novák Jan', { id: 7 })), '');
  assert.equal(refereeLine({ name: '', email: 'r@example.cz' }), '');
});

test('svazový originál: u hráče pořadí na soupisce, jméno a Elo, body, součet a podepisující', () => {
  const s = newMatch({ today: '2026-11-29' });
  s.round = '4';
  s.venue = 'Restaurace Na Rudce';
  s.boards = 5;
  s.home = { team: 'Duras Ústí nad Labem C', captain: 'Kapitán A', lineup: [pl(2, 'Ederer Karel', { fide: 2000, id: 1, types: ['K'] }), pl(4, 'A2'), pl(6, 'A3'), pl(11, 'A4'), pl(12, 'A5')] };
  s.away = { team: 'ŠK Šachy Chlumec B', captain: 'Kapitán B', lineup: [pl(1, 'B1'), pl(2, 'B2'), pl(3, 'B3'), pl(4, 'B4')] };
  ['D', 'W', 'L', 'D'].forEach((c, i) => setBoardResult(s, i + 1, c));
  const d = sscrData(s, { short: 'KP II B', name: 'Krajský přebor II. třídy', group: 'B', season: '2026/2027', boards: 5 });
  assert.deepEqual(d.fields, { comp: 'KP II', group: 'B', season: '2026/27', round: '4', date: '29. 11. 2026', venue: 'Restaurace Na Rudce' });
  assert.equal(d.rows.length, 5);
  assert.deepEqual(d.rows[0].home, { no: '2', name: 'Ederer Karel', info: '(2000)' });
  assert.deepEqual(d.rows[1].home, { no: '4', name: 'A2', info: '' });
  assert.deepEqual(d.rows.map((r) => [r.hp, r.ap]), [['½', '½'], ['1', '0'], ['0', '1'], ['½', '½'], ['1K', '0K']]);
  assert.equal(d.rows[4].away, null);
  assert.deepEqual(d.total, { home: '3', away: '2' });
  assert.deepEqual(d.signers, { home: 'Kapitán A', ref: '', away: 'Kapitán B' });
});

test('svazový originál: bez všech výsledků není součet, víc než 8 šachovnic se ořízne', () => {
  const s = newMatch({ today: '2026-11-29' });
  s.boards = 10;
  s.home.lineup = Array.from({ length: 10 }, (_, i) => pl(i + 1, `H${i + 1}`));
  s.away.lineup = Array.from({ length: 10 }, (_, i) => pl(i + 1, `A${i + 1}`));
  const d = sscrData(s, { boards: 10 });
  assert.equal(d.rows.length, SSCR_MAX_BOARDS);
  assert.equal(d.total, null);
});

test('svazový originál: podklad je v aplikaci a v mezipaměti pro provoz bez internetu', () => {
  assert.ok(fs.statSync(new URL(`../${SSCR_BACKGROUND}`, import.meta.url)).size > 10000);
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of [SSCR_BACKGROUND, 'js/render-sscr.js', 'js/lok.js', 'js/catalog.js']) assert.ok(sw.includes(`'${f}'`), f);
});

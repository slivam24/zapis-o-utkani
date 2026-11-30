import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sscrData, playerInfo, refereeLine, SSCR_BACKGROUND, SSCR_MAX_BOARDS } from '../js/render-sscr.js';
import { newMatch, setBoardResult } from '../js/logic.js';

const pl = (no, name, extra = {}) => ({ no, name, types: [], rtg: null, fide: null, nat: null, ...extra });

test('svazový originál: hráč jako v záhlaví „(ELO FRL a LOK)“ a typ hráče', () => {
  assert.equal(playerInfo(pl(1, 'Novák Jan', { fide: 2100, nat: 2150, id: 12345, types: ['H'] })), '(2100, LOK 12345)  H');
  assert.equal(playerInfo(pl(1, 'Novák Jan', { nat: 1950 })), '(1950)');
  assert.equal(playerInfo(pl(1, 'Novák Jan', { id: 7 })), '(LOK 7)');
  assert.equal(playerInfo(pl(1, 'Novák Jan')), '');
});

test('svazový originál: rozhodčí se jménem, e-mailem a funkcí', () => {
  assert.equal(refereeLine({ name: 'Petr Rozhodčí', email: 'r@example.cz', role: 'delegated' }), 'Petr Rozhodčí, r@example.cz');
  assert.equal(refereeLine({ name: 'Jan Kapitán', role: 'captain' }), 'Jan Kapitán (kapitán domácího družstva)');
  assert.equal(refereeLine({ name: '', email: 'r@example.cz' }), '');
});

test('svazový originál: údaje do políček, body a součet', () => {
  const s = newMatch({ today: '2026-11-29' });
  s.round = '4';
  s.venue = 'Pernerova 18, 180 00 Praha 8';
  s.boards = 5;
  s.home = { team: 'Unichess Sekáček', captain: 'Kapitán A', lineup: [pl(1, 'A1', { id: 1 }), pl(2, 'A2'), pl(3, 'A3'), pl(4, 'A4'), pl(5, 'A5')] };
  s.away = { team: 'TJ Sokol Plzeň Letná', captain: 'Kapitán B', lineup: [pl(1, 'B1'), pl(2, 'B2'), pl(3, 'B3'), pl(4, 'B4')] };
  ['W', 'D', 'L', 'W'].forEach((c, i) => setBoardResult(s, i + 1, c));
  const d = sscrData(s, { name: "2. liga 'A'", group: 'A', season: '2026/2027', boards: 5 });
  assert.deepEqual(d.fields, { comp: "2. liga 'A'", group: 'A', season: '2026/2027', round: '4', date: '29. 11. 2026', venue: 'Pernerova 18, 180 00 Praha 8' });
  assert.equal(d.rows.length, 5);
  assert.deepEqual(d.rows.map((r) => [r.hp, r.ap]), [['1', '0'], ['½', '½'], ['0', '1'], ['1', '0'], ['1K', '0K']]);
  assert.deepEqual(d.rows[0].home, { no: '1', name: 'A1', info: '(LOK 1)' });
  assert.equal(d.rows[4].away, null);
  assert.deepEqual(d.total, { home: '3½', away: '1½' });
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
  for (const f of [SSCR_BACKGROUND, 'js/render-sscr.js', 'js/lok.js']) assert.ok(sw.includes(`'${f}'`), f);
});

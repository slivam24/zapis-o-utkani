import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DOMParser } from 'linkedom';
import { buildFromFiles, readFiles, roundsFor } from '../js/sources.js';

globalThis.DOMParser = DOMParser;
const file = (name) => ({ name, type: 'text/html', text: async () => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8') });

test('rozlosování z uložené stránky .html jde doplnit k soutěži', async () => {
  const { roster, draw } = await readFiles([file('rounds.html')]);
  assert.equal(roster, null);
  const names = ['SPORTIS Svádov-Olšinky "B"', 'TJ Libouchec "B"', 'ŠK Teplice "C"', 'Teplice Chess Club "C"', 'SK Děčín "D"', 'KŠ Štětí'];
  assert.deepEqual(roundsFor(draw, names).map((r) => r.matches.length), [2, 2, 1]);
  assert.deepEqual(roundsFor(null, names), []);
});

test('vlastní soutěž musí mít 1 až 24 šachovnic', async () => {
  for (const boards of [0, 25, 2.5, NaN, undefined]) await assert.rejects(buildFromFiles([], { boards }), /počet šachovnic/, String(boards));
  await assert.rejects(buildFromFiles([], { boards: 8 }), /nenašel soupisky/);
});

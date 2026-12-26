#!/usr/bin/env node
// Odebere soutěž ze sdílených dat (scripts/competitions.json a data/).
// Spouští se úlohou „Odebrat soutěž“ na GitHubu (Actions → Run workflow), ručně:
//
//     node scripts/remove_competition.mjs "KP II A"
//
// Soutěž jde zadat zkratkou, id, číslem turnaje nebo odkazem na chess-results. Když zadání sedí
// na víc soutěží (stejná zkratka ve dvou krajích), nic se nesmaže a vypíšou se, ať jde vybrat přesně.
// Odebraná soutěž se zapíše do seznamu „removed“ v competitions.json, aby ji páteční aktualizace nepřidala zpátky.
// Zápisy, které už lidé mají v archivu, se tím nemění: nesou si údaje o soutěži s sebou.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tournamentNumber } from '../js/parse.js';
import { regionByCode } from '../js/catalog.js';
import { readData, writeData } from './data_store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = path.join(ROOT, 'scripts', 'competitions.json');
const DATA_DIR = path.join(ROOT, 'data');

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Soutěže, které odpovídají zadání. */
export function findCompetitions(list, query) {
  const q = String(query ?? '').trim();
  if (!q) return [];
  const tnr = tournamentNumber(q) ?? (/^\d{4,9}$/.test(q) ? Number(q) : null);
  if (tnr !== null) return list.filter((c) => c.tnr === tnr);
  const byId = list.filter((c) => c.id === q);
  if (byId.length) return byId;
  return list.filter((c) => norm(c.short) === norm(q) || norm(c.name) === norm(q));
}

/** Odebere soutěž z nastavení a poznamená si ji, ať ji import z chess.cz znovu nepřidá. */
export function removeEntry(cfg, { id, chesscz, tnr, name }) {
  cfg.competitions = cfg.competitions.filter((c) => c.id !== id);
  cfg.removed = [...(cfg.removed ?? []), { chesscz, tnr, name }];
}

/** Odebral někdo tuhle soutěž z chess.cz? Číslo turnaje rozhoduje, jen když číslo na chess.cz neznáme. */
export const isRemoved = (cfg, chesscz, tnr) =>
  (cfg.removed ?? []).some((r) => (r.chesscz ? r.chesscz === chesscz : r.tnr === tnr));

const describe = (c) =>
  `${c.short} (${c.name}${c.group ? ` ${c.group}` : ''}, ${regionByCode(c.region)?.abbr ?? 'bez kraje'}, id ${c.id}, turnaj ${c.tnr})`;

async function main() {
  const query = process.argv.slice(2).join(' ');
  const cfg = JSON.parse(await fs.readFile(CONFIG, 'utf8'));
  const found = findCompetitions(cfg.competitions, query);
  if (!found.length) {
    console.error(`Soutěž „${query}“ jsem nenašel. Soutěže v aplikaci:`);
    for (const c of cfg.competitions) console.error(`  - ${describe(c)}`);
    return 1;
  }
  if (found.length > 1) {
    console.error(`Zadání „${query}“ sedí na víc soutěží, zadej přesně id nebo číslo turnaje:`);
    for (const c of found) console.error(`  - ${describe(c)}`);
    return 1;
  }
  const [gone] = found;
  removeEntry(cfg, gone);
  await fs.writeFile(CONFIG, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const data = await readData(DATA_DIR);
  data.comps.delete(gone.id);
  await writeData(DATA_DIR, { season: data.season ?? cfg.season, comps: [...data.comps.values()] });
  console.log(`Odebráno: ${describe(gone)}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main());

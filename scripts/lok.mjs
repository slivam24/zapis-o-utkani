// Aktuální ratingy z Listiny osobních koeficientů (LOK) ŠSČR, kterou vydává elo.miramal.com.
//
// Na soupiskách chess.cz i chess-results je Elo z přihlášek na začátku soutěže. Úloha Aktualizace
// soupisek proto k hráčům doplní aktuální národní Elo a FIDE z LOK. Hráči se párují přesně:
// podle ID hráče z chess.cz (číslo v odkazu chess.cz/hrac/<ID>/ je ID v LOK), u soupisek
// z chess-results podle FIDE ID. Podle jména se nepáruje, v LOK je spousta jmenovců.
import { xlsToGrid } from './xls.mjs';

export const LOK_URL = 'https://elo.miramal.com/download/lok_sm_cz.xls';
const COLUMNS = ['ID_no', 'Name', 'Rtg_nat', 'Rtg_int', 'FIDE_no'];
const EXTRA = ['ClubName', 'BirthDay']; // pro vyhledávání hráče v aplikaci, nepovinné
const MIN_PLAYERS = 1000; // pojistka proti prázdné nebo useknuté listině

const int = (v) => {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? '').trim());
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
};

/**
 * Listina LOK ze souboru .xls: { byId: Map(ID → hráč), byFide: Map(FIDE ID → hráč), size }.
 * min je nejmenší rozumný počet hráčů (skutečná listina jich má přes 26 000).
 */
export function readLok(buffer, { min = MIN_PLAYERS } = {}) {
  const grid = xlsToGrid(buffer);
  const head = (grid[0] ?? []).map((h) => String(h).trim());
  const missing = COLUMNS.filter((c) => !head.includes(c));
  if (missing.length) throw new Error(`Neočekávaný formát LOK, chybí sloupce: ${missing.join(', ')}`);
  const col = Object.fromEntries([...COLUMNS, ...EXTRA].map((c) => [c, head.indexOf(c)]));
  const byId = new Map();
  const byFide = new Map();
  for (const row of grid.slice(1)) {
    const id = int(row[col.ID_no]);
    const name = String(row[col.Name] ?? '').split(/\s+/).filter(Boolean).join(' ');
    if (!id || !name) continue;
    const p = { id, name, nat: int(row[col.Rtg_nat]), fide: int(row[col.Rtg_int]), fideId: int(row[col.FIDE_no]) };
    const club = col.ClubName >= 0 ? String(row[col.ClubName] ?? '').replace(/\s+/g, ' ').trim() : '';
    const year = col.BirthDay >= 0 ? Number(/(\d{4})\s*$/.exec(String(row[col.BirthDay] ?? ''))?.[1]) : 0;
    if (club) p.club = club;
    if (year > 1900) p.year = year;
    byId.set(id, p);
    if (p.fideId) byFide.set(p.fideId, p);
  }
  if (byId.size < min) throw new Error(`Listina LOK má jen ${byId.size} hráčů, vypadá poškozeně.`);
  return { byId, byFide, size: byId.size };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Stáhne a přečte LOK. Server elo.miramal.com občas krátce nejde (30. 11. 2026 „fetch failed“),
 * proto několik pokusů s rostoucí prodlevou a časovým limitem na každý pokus.
 */
export async function fetchLok(url = LOK_URL, { tries = 4, waits = [15000, 45000, 90000], timeoutMs = 60000, get = fetch } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await get(url, { headers: { 'User-Agent': 'zapis-o-utkani (aktualizace soupisek)' }, signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return readLok(await res.arrayBuffer());
    } catch (e) {
      last = e;
      if (i < tries - 1) {
        console.error(`  ! LOK, pokus ${i + 1}/${tries}: ${e.message}`);
        await sleep(waits[i] ?? waits.at(-1) ?? 0);
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`${last?.message ?? 'nejde stáhnout'} (${tries} pokusy)`);
}

/** Jméno bez diakritiky, interpunkce a rozdílů ve velikosti písmen („Kriz, Denis“ = „Kříž Denis“). */
const plain = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Doplní hráčům v družstvech aktuální ratingy z LOK (mění objekty na místě).
 * - národní Elo a FIDE se přepíší, když je LOK má; když je LOK nemá, zůstanou ze soupisky,
 * - neoznačené Elo z chess-results (rtg) se zahodí, jakmile je z LOK známé národní nebo FIDE,
 * - jméno se vezme z LOK, jen když se liší jen diakritikou, velikostí písmen nebo tvarem („Novak, Jan“).
 * Vrací počty { players, matched, rating, name }.
 */
export function applyLok(teams, lok) {
  const stats = { players: 0, matched: 0, rating: 0, name: 0 };
  for (const team of teams ?? []) {
    for (const p of team.players ?? []) {
      stats.players++;
      const l = (p.id && lok.byId.get(p.id)) || (p.fideId && lok.byFide.get(p.fideId)) || null;
      if (!l) continue;
      stats.matched++;
      const before = [p.rtg, p.nat, p.fide].join('|');
      if (l.nat) p.nat = l.nat;
      if (l.fide) p.fide = l.fide;
      if ((l.nat || l.fide) && p.rtg != null) p.rtg = null;
      if ([p.rtg, p.nat, p.fide].join('|') !== before) stats.rating++;
      if (p.name !== l.name && plain(p.name) === plain(l.name)) {
        if (team.captain === p.name) team.captain = l.name;
        p.name = l.name;
        stats.name++;
      }
    }
  }
  return stats;
}

/**
 * Když LOK nejde stáhnout: hráčům zůstanou ratingy (a jméno podle LOK) z minulé aktualizace,
 * aby se aktuální Elo nevrátilo na Elo z přihlášek ze soupisky. Hráč se páruje podle ID z chess.cz,
 * FIDE ID, jinak podle pořadí a jména. Mění objekty na místě, vrací počet hráčů s převzatými údaji.
 */
export function keepRatings(teams, oldTeams = []) {
  let kept = 0;
  for (const team of teams ?? []) {
    const old = oldTeams.find((t) => t.cz && t.cz === team.cz) ?? oldTeams.find((t) => t.name === team.name);
    if (!old) continue;
    for (const p of team.players ?? []) {
      const o =
        (p.id && old.players.find((x) => x.id === p.id)) ||
        (p.fideId && old.players.find((x) => x.fideId === p.fideId)) ||
        old.players.find((x) => x.no === p.no && plain(x.name) === plain(p.name));
      if (!o) continue;
      const before = [p.rtg, p.nat, p.fide, p.name].join('|');
      p.rtg = o.rtg ?? null;
      p.nat = o.nat ?? null;
      p.fide = o.fide ?? null;
      if (p.name !== o.name && plain(p.name) === plain(o.name)) {
        if (team.captain === p.name) team.captain = o.name;
        p.name = o.name;
      }
      if ([p.rtg, p.nat, p.fide, p.name].join('|') !== before) kept++;
    }
  }
  return kept;
}

/**
 * Zhuštěná listina pro vyhledávání hráče v aplikaci (data/lok.json): oddíly zvlášť, hráči jako
 * [ID, jméno, index oddílu (-1 bez oddílu), ročník, národní Elo, FIDE], 0 = neuvedeno.
 */
export function lokIndex(lok) {
  const clubs = [];
  const clubNo = new Map();
  const players = [...lok.byId.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'cs') || a.id - b.id)
    .map((p) => {
      let c = -1;
      if (p.club) {
        if (!clubNo.has(p.club)) {
          clubNo.set(p.club, clubs.length);
          clubs.push(p.club);
        }
        c = clubNo.get(p.club);
      }
      return [p.id, p.name, c, p.year ?? 0, p.nat || 0, p.fide || 0];
    });
  return { clubs, players };
}

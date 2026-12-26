#!/usr/bin/env node
// Stáhne soupisky a rozlosování z chess.cz (záloha chess-results.com) do data/ (seznam data/index.json
// a soubor pro každou soutěž data/comp/<id>.json, viz scripts/data_store.mjs). Hráčům doplní aktuální
// národní Elo a FIDE z listiny LOK (scripts/lok.mjs).
// Spouští se úlohou Aktualizace soupisek na GitHubu, ručně:
//
//     node scripts/fetch_data.mjs [--only <id>] [--save-html raw] [--lok lok_sm_cz.xls] [--all-venues]
//
// --lok vezme listinu LOK ze souboru místo stažení z elo.miramal.com.
// --all-venues stáhne stránky všech družstev (hrací místnost, e-mail kapitána), ne jen čtvrtiny na tento týden.
// Stahuje se jednou týdně, mezi požadavky je prodleva.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRosters, parseRounds, parseRostersFromGrid, parseRoundsFromGrid } from '../js/parse.js';
import { xlsxToGrid } from '../js/xlsx.js';
import { fetchPage, fetchExport, toDocument, sleep } from './chess_results.mjs';
import { readData, writeData } from './data_store.mjs';
import { fetchCompetition, detailUrl, fetchHtml, teamUrl, parseVenue, parseTeamMail, parseLeaderMail, venueDue, toDoc } from './chesscz.mjs';
import { fetchLok, readLok, applyLok, keepRatings, lokIndex } from './lok.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = path.join(ROOT, 'scripts', 'competitions.json');
const DATA_DIR = path.join(ROOT, 'data');

function args() {
  const a = process.argv.slice(2);
  const get = (name) => {
    const i = a.indexOf(name);
    return i >= 0 ? a[i + 1] : null;
  };
  return { only: get('--only'), saveHtml: get('--save-html'), lokFile: get('--lok'), allVenues: a.includes('--all-venues') };
}

const readJson = async (file, fallback = null) => {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
};

// Hrací místnost a e-mail kapitána: stránka každého družstva je jeden dotaz navíc (přes tisíc družstev),
// proto se každý týden ověří jen čtvrtina družstev (venueDue) a ostatním zůstanou údaje z minula.
// Družstvo, které některý z údajů ještě zjištěný nemá, se stáhne vždy.

/**
 * Doplní družstvům z chess.cz hrací místnost (team.venue) a e-mail kapitána (team.mail);
 * '' = oddíl údaj nezadal. Telefony se neukládají. Vrací počet dotazů.
 */
export async function addTeamInfo(compId, teams, oldTeams = [], { force = false, get = fetchHtml } = {}) {
  let fetched = 0;
  for (const t of teams) {
    if (!t.cz) continue;
    const old = oldTeams.find((o) => o.cz === t.cz) ?? oldTeams.find((o) => o.name === t.name);
    const known = typeof old?.venue === 'string' && typeof old?.mail === 'string';
    const keepOld = () => {
      if (typeof old?.venue === 'string') t.venue = old.venue;
      if (typeof old?.mail === 'string') t.mail = old.mail;
    };
    if (!force && known && !venueDue(t.cz)) {
      keepOld();
      continue;
    }
    try {
      const doc = toDoc(await get(teamUrl(compId, t.cz)));
      const venue = parseVenue(doc);
      const mail = parseTeamMail(doc);
      if (venue === null || mail === null) console.error(`  ! stránka družstva ${t.name}: chybí řádek s místností nebo kapitánem, zůstává údaj z minula`);
      t.venue = venue ?? old?.venue ?? '';
      t.mail = mail ?? old?.mail ?? '';
      fetched++;
    } catch (e) {
      keepOld();
      console.error(`  ! stránka družstva ${t.name}: ${e.message}`);
    }
  }
  return fetched;
}

/** E-mail vedoucího soutěže z detailu soutěže; když stránka nevyjde nebo na ní chybí, zůstane ten z minula. */
async function leaderMail(chesscz, old) {
  try {
    const mail = parseLeaderMail(toDoc(await fetchHtml(detailUrl(chesscz))));
    if (mail === null) throw new Error('na stránce chybí e-mail, zůstává údaj z minula');
    return mail;
  } catch (e) {
    console.error(`  ! vedoucí soutěže: ${e.message}`);
    return typeof old === 'string' ? old : '';
  }
}

async function main() {
  const { only, saveHtml, lokFile, allVenues } = args();
  const cfg = await readJson(CONFIG);
  if (!cfg?.competitions?.length) {
    console.error('Nastavení soutěží chybí nebo je prázdné.');
    return 1;
  }
  const previous = (await readData(DATA_DIR)).comps;
  if (saveHtml) await fs.mkdir(path.resolve(saveHtml), { recursive: true });

  if (only && !cfg.competitions.some((c) => c.id === only)) {
    console.error(`Soutěž ${only} není v nastavení.`);
    return 1;
  }

  const comps = [];
  let ok = 0;
  for (const c of cfg.competitions) {
    const old = previous.get(c.id) ?? {};
    const comp = {
      ...c,
      season: c.season || cfg.season,
      url: c.chesscz ? detailUrl(c.chesscz) : `https://chess-results.com/tnr${c.tnr}.aspx?lan=5`,
    };
    if (only && c.id !== only) {
      if (typeof old.leaderMail === 'string') comp.leaderMail = old.leaderMail;
      comp.teams = old.teams ?? [];
      comp.rounds = old.rounds ?? [];
      comps.push(comp);
      if (comp.teams.length) ok++;
      continue;
    }

    console.log(`${c.short} (${c.chesscz ? `chess.cz ${c.chesscz}` : ''}${c.chesscz && c.tnr ? ', ' : ''}${c.tnr ? `tnr${c.tnr}` : ''})`);
    let teams = [];
    let rounds = [];
    const sources = [];
    let noSchedule = false; // chess.cz odpověděl, jen soutěž ještě nemá rozpis (404)
    const raw = saveHtml ? path.resolve(saveHtml) : null;
    // Přednost má chess.cz (soupisky svazu: jména s diakritikou, národní Elo i FIDE, všechny soutěže).
    // chess-results je záloha pro soutěže, které na chess.cz nejsou, nebo když chess.cz nevyjde.
    if (c.chesscz) {
      try {
        const got = await fetchCompetition(c.chesscz, {
          get: async (url) => {
            const html = await fetchHtml(url);
            if (raw) await fs.writeFile(path.join(raw, `${c.id}_${url.includes('rozpis') ? 'rozpis' : 'soupisky'}.html`), html);
            return html;
          },
        });
        teams = got.teams.filter((t) => t.players.length);
        rounds = got.rounds;
        noSchedule = Boolean(got.noSchedule);
        if (teams.length >= 2) {
          sources.push('chess.cz');
          const n = await addTeamInfo(c.chesscz, teams, old.teams, { force: allVenues });
          if (n) sources.push(`stránky družstev: ${n}`);
        }
        if (noSchedule) console.log(`  rozpis na chess.cz zatím není (soutěž nemá zadaná kola)${teams.length ? '' : ', ani družstva'}`);
      } catch (e) {
        console.error(`  ! chess.cz: ${e.message}`);
      }
    }
    if (teams.length < 2 && c.tnr) try {
      // Přednost má export do Excelu: je to stabilnější rozhraní než stránka a desetkrát menší
      // přenos. Když export nevyjde, čte se stránka jako dřív.
      const rosterXlsx = await fetchExport(c.tnr, 8);
      if (rosterXlsx) {
        if (raw) await fs.writeFile(path.join(raw, `${c.id}_art8.xlsx`), Buffer.from(rosterXlsx));
        teams = parseRostersFromGrid(await xlsxToGrid(rosterXlsx)).filter((t) => t.players.length);
        if (teams.length >= 2) sources.push('soupisky: export');
      }
      if (teams.length < 2) {
        const rosterHtml = await fetchPage(c.tnr, 8);
        if (raw) await fs.writeFile(path.join(raw, `${c.id}_art8.html`), rosterHtml);
        teams = parseRosters(toDocument(rosterHtml)).filter((t) => t.players.length);
        if (teams.length >= 2) sources.push('soupisky: stránka');
      }
      await sleep(2000);

      if (teams.length >= 2) {
        const names = teams.map((t) => t.name);
        const drawXlsx = await fetchExport(c.tnr, 2);
        if (drawXlsx) {
          if (raw) await fs.writeFile(path.join(raw, `${c.id}_art2.xlsx`), Buffer.from(drawXlsx));
          rounds = parseRoundsFromGrid(await xlsxToGrid(drawXlsx), names);
          if (rounds.length) sources.push('rozlosování: export');
        }
        if (!rounds.length) {
          const drawHtml = await fetchPage(c.tnr, 2);
          if (raw) await fs.writeFile(path.join(raw, `${c.id}_art2.html`), drawHtml);
          rounds = parseRounds(toDocument(drawHtml), names);
          if (rounds.length) sources.push('rozlosování: stránka');
        }
        await sleep(2000);
      }
    } catch (e) {
      console.error(`  ! ${e.message}`);
    }
    if (sources.length) console.log(`  zdroj: ${sources.join(', ')}`);

    if (teams.length < 2) {
      // soutěž, která na chess.cz zatím nemá družstva ani kola, není chyba
      if (noSchedule && !teams.length) console.log('  ponechávám předchozí data');
      else console.error('  ! soupisky nenalezeny, ponechávám předchozí data');
      teams = old.teams ?? [];
      rounds = old.rounds ?? [];
    } else {
      ok++;
      const short = teams.filter((t) => t.players.length < c.boards).map((t) => t.name);
      if (short.length) console.error(`  ! méně hráčů než šachovnic: ${short.join(', ')}`);
      if (!rounds.length) {
        if (!noSchedule) console.error('  ! rozlosování nenalezeno, ponechávám předchozí');
        rounds = old.rounds ?? [];
      }
    }
    if (c.chesscz) comp.leaderMail = await leaderMail(c.chesscz, old.leaderMail);
    else if (typeof old.leaderMail === 'string') comp.leaderMail = old.leaderMail;
    comp.teams = teams;
    comp.rounds = rounds;
    const players = teams.reduce((n, t) => n + t.players.length, 0);
    console.log(`  družstev: ${teams.length}, hráčů: ${players}, kol: ${rounds.length}`);
    comps.push(comp);
  }

  if (!ok) {
    console.error('Nepodařilo se načíst žádnou soutěž.');
    return 1;
  }

  // Aktuální Elo z LOK. Když listina nevyjde, zůstanou ratingy z minulé aktualizace a data se uloží i tak.
  try {
    const lok = lokFile ? readLok(await fs.readFile(lokFile)) : await fetchLok();
    const sum = { players: 0, matched: 0, rating: 0, name: 0 };
    for (const c of comps) {
      const st = applyLok(c.teams, lok);
      for (const k of Object.keys(sum)) sum[k] += st[k];
    }
    // listina pro vyhledání hráče mimo soupisku v aplikaci; přepíše se jen při změně
    const lokOut = path.join(DATA_DIR, 'lok.json');
    const lokJson = JSON.stringify(lokIndex(lok));
    if ((await fs.readFile(lokOut, 'utf8').catch(() => '')) !== lokJson) {
      await fs.writeFile(lokOut, lokJson);
      console.log(`Zapsáno do data/: lok.json (${lok.size} hráčů, ${Math.round(lokJson.length / 1024)} kB)`);
    }
    console.log(
      `LOK (${lok.size} hráčů): spárováno ${sum.matched} z ${sum.players} hráčů, ` +
        `aktuální Elo u ${sum.rating}, jméno podle LOK u ${sum.name}`,
    );
  } catch (e) {
    // bez LOK zůstane Elo z minulé aktualizace, ne Elo z přihlášek ze soupisky; data/lok.json beze změny
    let kept = 0;
    for (const c of comps) kept += keepRatings(c.teams, previous.get(c.id)?.teams);
    console.error(`! LOK: ${e.message}. Ratingy zůstávají z minulé aktualizace (${kept} hráčů), listina pro hledání beze změny.`);
  }

  const changed = await writeData(DATA_DIR, { season: cfg.season, comps });
  console.log(changed.length ? `Zapsáno do data/: ${changed.join(', ')}` : 'Beze změn, soubory se nepřepisují.');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main());

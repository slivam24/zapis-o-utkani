// Zápis ve vzhledu svazového originálu: formulář ŠSČR „Zápis o konaném šachovém utkání“
// (chess.cz → Formuláře ŠSČR → Zápis.pdf, verze 03/2026) jako podklad a údaje vepsané do jeho políček.
// Podklad img/zapis-sscr.png je originál převedený na obrázek ve dvojnásobném rozlišení stránky.
// Souřadnice políček jsou změřené z originálního PDF a přepočtené na stránku 794 × 1123 (A4 při 96 dpi).
// Soutěž a skupina se píšou zvlášť („KP II“, „B“) a sezóna krátce, jak to lidé na papír píšou.
// U hráče pořadí na soupisce, jméno a Elo; číslo LOK ani typ hráče do zápisu nepatří.
import { RESULTS, REFEREE_ROLES, sortedLineup, boardResult, totals, fmtPoints, fmtDate, matchBoards } from './logic.js';
import { standardShort } from './catalog.js';
import { PAGE_W, PAGE_H, font, fitText, wrapLines, newPage, drawImageFit } from './render.js';

export const SSCR_BACKGROUND = 'img/zapis-sscr.png';
/** Originál má řádky pro 8 šachovnic. */
export const SSCR_MAX_BOARDS = 8;

const INK = '#16255c'; // vepsané údaje tmavě modře, jako propiskou, aby se odlišily od tisku formuláře
const MUTED = '#6b7280';

// políčka záhlaví [x1, y1, x2, y2]
const BOX = {
  comp: [75.7, 170, 287.4, 196.5],
  group: [298.7, 170, 502.9, 196.5],
  season: [514.3, 170, 631.5, 196.5],
  round: [642.1, 170, 717.7, 197.2],
  date: [75.7, 215.3, 287.4, 241.8],
  venue: [298.7, 215.3, 718.4, 241.8],
  homeTeam: [126, 296, 397.1, 324], // vpravo od předtištěného „Domácí“
  awayTeam: [397.1, 296, 678, 324], // před předtištěným „Hosté“
  referee: [75.8, 734.6, 718.5, 761.1],
  notes: [80, 791, 714, 984],
};
// sloupce tabulky: pořadí na soupisce, jméno, body domácích, body hostů, jméno, pořadí
const COL = {
  homeNo: [98.1, 124.9],
  homeName: [124.9, 363.1],
  homePts: [363.1, 397.1],
  awayPts: [397.1, 431.2],
  awayName: [431.2, 665.6],
  awayNo: [665.6, 695.8],
};
const ROWS = [348.8, 390.3, 431.4, 472.5, 513.6, 554.6, 595.7, 636.8, 677.9];
const TOTAL_ROW = [677.9, 719];
const SIGS = [
  [75.8, 1010.1, 280.2, 1080.1],
  [295, 1010.1, 499.5, 1080.1],
  [513.9, 1010.1, 718.4, 1080.1],
];

// skupina na konci zkratky soutěže: písmeno nebo světová strana
const GROUP_END = /^(.+?)\s+([A-Z]|východ|západ|sever|jih|střed)$/;

/** Soutěž a skupina do dvou políček: „KP II B“ → „KP II“ a „B“, „1. liga východ“ → „1. liga“ a „východ“. */
export function compFields(comp) {
  const short = (comp?.short || (comp?.name ? standardShort(comp) : '') || '').trim();
  const m = GROUP_END.exec(short);
  if (m) return { comp: m[1], group: m[2] };
  return { comp: short || comp?.name || '', group: comp?.group ?? '' };
}

/** Elo za jménem: FIDE (ELO FRL), jinak jiné Elo, které hráč má. */
const eloOf = (p) => [p?.fide, p?.nat, p?.rtg].find((n) => Number.isFinite(n) && n > 0) ?? null;

/** Druhý řádek u hráče: Elo v závorce (bez čísla LOK a typu hráče). */
export const playerInfo = (p) => (eloOf(p) ? `(${eloOf(p)})` : '');

/** Sezóna krátce, jak se píše do zápisu: „2026/2027“ → „2026/27“. */
export const shortSeason = (s) => String(s ?? '').replace(/^(\d{4})\s*\/\s*\d{2}(\d{2})$/, '$1/$2');

/** Rozhodčí do políčka „Jméno, příjmení a e-mailová adresa rozhodčího“. */
export function refereeLine(referee) {
  const name = referee?.name?.trim() ?? '';
  if (!name) return '';
  const role = referee?.role && referee.role !== 'delegated' ? ` (${REFEREE_ROLES[referee.role] ?? referee.role})` : '';
  return [name, referee?.email?.trim()].filter(Boolean).join(', ') + role;
}

/** Údaje, které se do originálu vepíšou (bez kreslení, kvůli testům). */
export function sscrData(state, comp) {
  const boards = Math.min(matchBoards(state, comp), SSCR_MAX_BOARDS);
  const home = sortedLineup(state.home.lineup);
  const away = sortedLineup(state.away.lineup);
  const sum = totals(state, boards);
  const rows = [];
  for (let b = 1; b <= boards; b++) {
    const code = boardResult(state, b);
    const side = (p) => (p ? { no: String(p.no), name: p.name, info: playerInfo(p) } : null);
    rows.push({ board: b, home: side(home[b - 1]), away: side(away[b - 1]), hp: code ? RESULTS[code].h : '', ap: code ? RESULTS[code].a : '' });
  }
  return {
    fields: {
      ...compFields(comp),
      season: shortSeason(comp?.season),
      round: String(state.round ?? ''),
      date: fmtDate(state.date),
      venue: state.venue ?? '',
    },
    homeTeam: state.home.team ?? '',
    awayTeam: state.away.team ?? '',
    rows,
    total: sum.missing.length ? null : { home: fmtPoints(sum.home), away: fmtPoints(sum.away) },
    referee: refereeLine(state.referee),
    notes: state.notes ?? '',
    signers: { home: state.home.captain ?? '', ref: state.referee?.name ?? '', away: state.away.captain ?? '' },
  };
}

const inBox = (ctx, text, [x1, y1, x2, y2], opts = {}) =>
  fitText(ctx, text ?? '', x1 + 8, (y1 + y2) / 2 + 0.5, x2 - x1 - 16, { size: 12.5, min: 7, color: INK, ...opts });

async function signature(ctx, env, dataUrl, name, [x1, y1, x2, y2]) {
  // nahoře v rámečku je předtištěná funkce (kapitán, rozhodčí), podpis pod ní, jméno dole
  if (dataUrl) {
    try {
      const img = await env.loadImage(dataUrl);
      const w = x2 - x1 - 16;
      const h = y2 - y1 - 36;
      const k = Math.min(w / img.width, h / img.height);
      ctx.drawImage(img, x1 + 8 + (w - img.width * k) / 2, y1 + 21 + (h - img.height * k) / 2, img.width * k, img.height * k);
    } catch {
      /* podpis se nepodařilo načíst, rámeček zůstane prázdný */
    }
  }
  fitText(ctx, name, x1 + 8, y2 - 8, x2 - x1 - 16, { size: 9, min: 6.5, color: INK, align: 'center' });
}

function notesLayout(ctx, text) {
  const [x1, y1, x2, y2] = BOX.notes;
  for (const [size, lineH] of [[11, 15], [10, 13.5], [9, 12]]) {
    font(ctx, size);
    const lines = wrapLines(ctx, text, x2 - x1);
    const fits = Math.floor((y2 - y1) / lineH);
    if (lines.length <= fits) return { size, lineH, lines, rest: [] };
  }
  const lineH = 12;
  font(ctx, 9);
  const lines = wrapLines(ctx, text, x2 - x1);
  const fits = Math.floor((y2 - y1) / lineH) - 1;
  return { size: 9, lineH, lines: lines.slice(0, fits), rest: lines.slice(fits) };
}

function drawLines(ctx, lines, x, y, lineH, size) {
  font(ctx, size);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => ctx.fillText(l, x, y + size + i * lineH));
}

function stamp(ctx, state, pageNo, pageCount) {
  font(ctx, 7);
  ctx.fillStyle = MUTED;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const when = new Date(state.updatedAt || Date.now()).toLocaleString('cs-CZ');
  ctx.fillText(`Vyplněno elektronicky v aplikaci Zápis o utkání, ${when}`, 76, PAGE_H - 22);
  if (pageCount > 1) {
    ctx.textAlign = 'right';
    ctx.fillText(`Strana ${pageNo} z ${pageCount}`, 718, PAGE_H - 22);
  }
}

/**
 * Vykreslí zápis do svazového originálu. Vrací pole pláten: originál a případně stranu
 * s pokračováním záznamu rozhodčího, když se do formuláře nevejde.
 * env: { createCanvas(w,h), loadImage(src) }
 */
export async function renderSscrPages(state, comp, env, { scale = 2, background = SSCR_BACKGROUND } = {}) {
  const d = sscrData(state, comp);
  const p1 = newPage(env, scale);
  const ctx = p1.ctx;
  await drawImageFit(ctx, env, background, 0, 0, PAGE_W, PAGE_H, 'left');

  for (const k of Object.keys(d.fields)) inBox(ctx, d.fields[k], BOX[k]);
  // název družstva vpravo od předtištěného „Domácí“ a vlevo od „Hosté“, jako na papíře
  inBox(ctx, d.homeTeam, BOX.homeTeam, { size: 14, weight: 'bold' });
  inBox(ctx, d.awayTeam, BOX.awayTeam, { size: 14, weight: 'bold' });

  for (const r of d.rows) {
    const y1 = ROWS[r.board - 1];
    const y2 = ROWS[r.board];
    const mid = (y1 + y2) / 2;
    const cell = (text, [x1, x2], opts = {}) => fitText(ctx, text, x1 + 2, mid + 0.5, x2 - x1 - 4, { size: 13, min: 7, color: INK, align: 'center', ...opts });
    const player = (p, [nx1, nx2], noCol) => {
      // neobsazená šachovnice: pomlčka místo jména, jak se píše na papír
      if (!p) return fitText(ctx, '—', nx1 + 10, mid + 0.5, 40, { size: 14, color: INK });
      cell(p.no, noCol, { size: 10.5 });
      const w = nx2 - nx1 - 12;
      if (p.info) {
        fitText(ctx, p.name, nx1 + 6, mid - 6.5, w, { size: 12.5, min: 7, weight: 'bold', color: INK });
        fitText(ctx, p.info, nx1 + 6, mid + 9, w, { size: 9, min: 6.5, color: INK });
      } else fitText(ctx, p.name, nx1 + 6, mid + 0.5, w, { size: 12.5, min: 7, weight: 'bold', color: INK });
    };
    player(r.home, COL.homeName, COL.homeNo);
    player(r.away, COL.awayName, COL.awayNo);
    cell(r.hp, COL.homePts, { weight: 'bold' });
    cell(r.ap, COL.awayPts, { weight: 'bold' });
  }
  if (d.total) {
    const mid = (TOTAL_ROW[0] + TOTAL_ROW[1]) / 2 + 0.5;
    for (const [t, [x1, x2]] of [[d.total.home, COL.homePts], [d.total.away, COL.awayPts]]) {
      fitText(ctx, t, x1 + 2, mid, x2 - x1 - 4, { size: 14, min: 8, weight: 'bold', color: INK, align: 'center' });
    }
  }

  inBox(ctx, d.referee, BOX.referee, { size: 12 });

  const notes = notesLayout(ctx, d.notes);
  drawLines(ctx, notes.lines, BOX.notes[0], BOX.notes[1], notes.lineH, notes.size);
  if (notes.rest.length) {
    font(ctx, 9, 'bold');
    ctx.fillStyle = '#b45309';
    ctx.fillText('— pokračování na straně 2 —', BOX.notes[0], BOX.notes[1] + notes.size + notes.lines.length * notes.lineH);
  }

  await signature(ctx, env, state.sig?.home, d.signers.home, SIGS[0]);
  await signature(ctx, env, state.sig?.ref, d.signers.ref, SIGS[1]);
  await signature(ctx, env, state.sig?.away, d.signers.away, SIGS[2]);

  const pages = [p1];
  if (notes.rest.length) {
    // pokračování záznamu rozhodčího jako příloha: originál druhou stranu nemá
    const p2 = newPage(env, scale);
    const c2 = p2.ctx;
    fitText(c2, 'ZÁPIS O KONANÉM ŠACHOVÉM UTKÁNÍ – POKRAČOVÁNÍ ZÁZNAMU ROZHODČÍHO', 76, 60, 642, { size: 14, weight: 'bold', color: '#111827' });
    fitText(c2, `${d.fields.comp}${d.fields.group ? `, ${d.fields.group}` : ''}, kolo ${d.fields.round}, ${d.fields.date}`, 76, 86, 642, { size: 11, color: '#111827' });
    fitText(c2, `${d.homeTeam} – ${d.awayTeam}`, 76, 104, 642, { size: 11, color: '#111827' });
    const lineH = 13.5;
    font(c2, 10);
    const per = Math.floor((PAGE_H - 60 - 130) / lineH);
    drawLines(c2, notes.rest.slice(0, per), 76, 126, lineH, 10);
    if (notes.rest.length > per) {
      fitText(c2, 'Text byl zkrácen, zkrať záznam nebo ho přilož jako samostatnou přílohu.', 76, PAGE_H - 44, 642, { size: 9.5, weight: 'bold', color: '#b91c1c' });
    }
    pages.push(p2);
  }
  pages.forEach((p, i) => stamp(p.ctx, state, i + 1, pages.length));
  return pages.map((p) => p.canvas);
}

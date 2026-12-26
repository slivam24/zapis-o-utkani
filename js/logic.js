// Čistá logika zápisu o utkání (bez DOM), použitelná v prohlížeči i v Node (testy).
// Pravidla vycházejí ze Soutěžního řádu ŠSČR: čl. 3.6.2 (sestava), 3.6.3 (hosté, volní hráči, cizinci),
// 3.4.1 (barvy), 5.1 a 5.3.1 (hodnocení partií a utkání).

export const RESULTS = {
  W: { label: '1 : 0', h: '1', a: '0', hp: 1, ap: 0, forfeit: false },
  D: { label: '½ : ½', h: '½', a: '½', hp: 0.5, ap: 0.5, forfeit: false },
  L: { label: '0 : 1', h: '0', a: '1', hp: 0, ap: 1, forfeit: false },
  WK: { label: '1K : 0K', h: '1K', a: '0K', hp: 1, ap: 0, forfeit: true },
  XK: { label: '0K : 0K', h: '0K', a: '0K', hp: 0, ap: 0, forfeit: true },
  LK: { label: '0K : 1K', h: '0K', a: '1K', hp: 0, ap: 1, forfeit: true },
};

export const REFEREE_ROLES = {
  delegated: 'delegovaný rozhodčí',
  substitute: 'náhradní rozhodčí',
  captain: 'kapitán domácího družstva',
  player: 'hráč ze soupisky',
};

/** Typy, které se počítají do limitu z čl. 3.6.3 (host, volný hráč, cizinec). */
const RESTRICTED = ['H', 'V', 'C'];

/** "Z,ZK" -> ['ZK'], "Z,H" -> ['H'], "Z" -> []  (Z = základní sestava, nezobrazuje se). */
export function parseTypes(raw) {
  return String(raw ?? '')
    .split(/[,\s/]+/)
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s && s !== 'Z');
}

export function typeLabel(types) {
  return (types ?? []).join(', ');
}

export function isRestricted(player) {
  return (player?.types ?? []).some((t) => RESTRICTED.includes(t));
}

export function restrictedCount(lineup) {
  return lineup.filter(isRestricted).length;
}

/** Nejvyšší povolený počet hostů+volných+cizinců: méně než polovina (8 -> 3, 5 -> 2). */
export function maxRestricted(boards) {
  return Math.ceil(boards / 2) - 1;
}

/** Nejmenší povolený počet hráčů v sestavě: alespoň polovina (8 -> 4, 5 -> 3). */
export function minPlayers(boards) {
  return Math.ceil(boards / 2);
}

/**
 * Počet šachovnic pro tenhle zápis. Bere se ze soutěže, ale zápis ho může přebít:
 * u soutěže se dá překlepnout a některé soutěže se řídí jinými pravidly.
 */
export function matchBoards(state, comp) {
  const own = Number(state?.boards);
  if (Number.isInteger(own) && own >= 1 && own <= 24) return own;
  return comp?.boards ?? 8;
}

/** Domácí hrají bílými na lichých šachovnicích (čl. 3.4.1). */
export function homeIsWhite(board) {
  return board % 2 === 1;
}

export function sortedLineup(lineup) {
  return [...(lineup ?? [])].sort((a, b) => a.no - b.no);
}

export function fmtPoints(p) {
  const whole = Math.floor(p);
  const half = p - whole >= 0.5;
  if (!half) return String(whole);
  return whole === 0 ? '½' : `${whole}½`;
}

export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return iso ?? '';
  return `${Number(m[3])}. ${Number(m[2])}. ${m[1]}`;
}

/**
 * Je barva přečtená z plátna (RGBA) blízko očekávané? Brave se standardní ochranou proti sledování
 * do čtení přimíchá neviditelný šum (o jednotky), proto se nečeká přesná shoda. Zablokované plátno
 * (bílé, průhledné nebo náhodné) se netrefí ani přibližně.
 */
export function nearColor(px, [r, g, b], tol = 16) {
  if (!px || px.length < 4) return false;
  return Math.abs(px[0] - r) <= tol && Math.abs(px[1] - g) <= tol && Math.abs(px[2] - b) <= tol && px[3] >= 255 - tol;
}

export function fmtRating(n) {
  return Number.isFinite(n) && n > 0 ? String(n) : '';
}

// Ratingy: 'rtg' je neoznačené Elo ze sloupce Rtg na chess-results, u kterého se neví, které to je
// (závisí na nastavení ve Swiss-Manageru). 'fide' a 'nat' jsou jen tam, kde je stránka rozlišuje.
export const RATING_KINDS = [
  { key: 'rtg', label: 'Elo', short: 'Elo' },
  { key: 'fide', label: 'Elo FIDE', short: 'FIDE' },
  { key: 'nat', label: 'Elo národní', short: 'Nár.' },
];

/**
 * Které kolonky s ratingem vypsat. Vrací jen ty, které v datech opravdu jsou,
 * takže při jediném načteném Elu je kolonka jedna a žádná prázdná se nepřidává.
 */
export function ratingColumns(players) {
  const list = players ?? [];
  const cols = RATING_KINDS.filter((k) => list.some((p) => Number.isFinite(p?.[k.key]) && p[k.key] > 0));
  return cols.length ? cols : [RATING_KINDS[0]];
}

/** Do které kolonky ukládat ručně zadaný rating. */
export function dominantRatingKey(players) {
  return ratingColumns(players)[0].key;
}

/** Ratingy hráče pro výpis v soupisce, např. '1920' nebo 'FIDE 1920 · Nár. 1950'. */
export function ratingSummary(player) {
  const parts = RATING_KINDS.filter((k) => Number.isFinite(player?.[k.key]) && player[k.key] > 0).map((k) =>
    k.key === 'rtg' ? String(player[k.key]) : `${k.short} ${player[k.key]}`,
  );
  return parts.join(' · ');
}

/** Výsledek šachovnice, který lze určit automaticky (chybějící hráč => kontumace). */
export function autoResult(homePlayer, awayPlayer) {
  if (homePlayer && awayPlayer) return null;
  if (homePlayer) return 'WK';
  if (awayPlayer) return 'LK';
  return 'XK';
}

/** Výsledek šachovnice `board` (1..boards) nebo null, pokud ještě není zadán. */
export function boardResult(state, board) {
  const hp = sortedLineup(state.home.lineup)[board - 1];
  const ap = sortedLineup(state.away.lineup)[board - 1];
  const auto = autoResult(hp, ap);
  if (auto) return auto;
  const r = state.results?.[board];
  return r && r.h === hp.no && r.a === ap.no && RESULTS[r.code] ? r.code : null;
}

export function setBoardResult(state, board, code) {
  const hp = sortedLineup(state.home.lineup)[board - 1];
  const ap = sortedLineup(state.away.lineup)[board - 1];
  if (!hp || !ap) return;
  state.results = state.results ?? {};
  if (!code || !RESULTS[code]) delete state.results[board];
  else state.results[board] = { code, h: hp.no, a: ap.no };
}

export function totals(state, boards) {
  let home = 0;
  let away = 0;
  let missing = [];
  for (let b = 1; b <= boards; b++) {
    const code = boardResult(state, b);
    if (!code) {
      missing.push(b);
      continue;
    }
    home += RESULTS[code].hp;
    away += RESULTS[code].ap;
  }
  return { home, away, missing };
}

export function newMatch({ today } = {}) {
  const t = today ?? new Date().toLocaleDateString('sv-SE');
  return {
    id: `z${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'draft',
    compId: '',
    boards: null, // null = podle soutěže
    round: '',
    date: t,
    venue: '',
    home: { team: '', lineup: [], captain: '' },
    away: { team: '', lineup: [], captain: '' },
    results: {},
    referee: { name: '', role: 'delegated', email: '' },
    notes: '',
    sig: { home: '', ref: '', away: '' },
    logos: { ...DEFAULT_LOGOS },
  };
}

export const isSigned = (state) => Object.values(state.sig ?? {}).some(Boolean);

/** Je v zápisu vybrané družstvo, hráč nebo podpis? */
export const isStarted = (state) =>
  !!(state.home.team || state.away.team || state.home.lineup.length || state.away.lineup.length || isSigned(state));

/** Jde zápis zahodit bez dotazu? Jen prázdný, nebo když archiv nese tutéž (či novější) verzi. */
export const canDiscard = (state, archive) =>
  !isStarted(state) || archive.some((m) => m.id === state.id && String(m.updatedAt) >= String(state.updatedAt));

/**
 * Loga v zápisu: šachový svaz, krajský svaz, domácí, hosté. Tady je jen, která se mají použít;
 * obrázky se drží v zařízení (store.js) a logo, ke kterému obrázek není, se vynechá.
 */
export const LOGO_SLOTS = ['svaz', 'kraj', 'home', 'away'];
export const DEFAULT_LOGOS = { svaz: true, kraj: true, home: true, away: true };

/** Volby log zápisu, u starších zápisů bez nich výchozí. */
export function logoFlags(state) {
  return { ...DEFAULT_LOGOS, ...(state?.logos ?? {}) };
}

/** Která loga se do zápisu opravdu dostanou: zapnutá a s obrázkem. */
export function activeLogos(state, images) {
  const flags = logoFlags(state);
  const out = {};
  for (const k of LOGO_SLOTS) out[k] = flags[k] && images?.[k] ? images[k] : null;
  return out;
}

// ---------- odeslání e-mailem ----------

function matchTitle(state, comp) {
  const parts = [comp?.short || comp?.name || '', state.round ? `${state.round}. kolo` : ''].filter(Boolean);
  return parts.join(', ');
}

/** Adresy z textu (oddělené čárkou, středníkem nebo mezerou), bez prázdných a bez opakování. */
export function mailList(text) {
  const seen = new Set();
  const out = [];
  for (const a of String(text ?? '').split(/[\s,;]+/)) {
    const k = a.toLowerCase();
    if (a && !seen.has(k)) {
      seen.add(k);
      out.push(a);
    }
  }
  return out;
}

/** E-mail kapitána družstva ze stránky družstva na chess.cz (team.mail), '' když není. */
export const teamMail = (comp, name) => (name && comp?.teams?.find((t) => t.name === name)?.mail) || '';

/** Odkaz mailto: s adresáty, kopií, předmětem a textem. Čárky mezi adresami a zavináče zůstanou čitelné. */
export function mailtoHref({ to = '', cc = '', subject = '', body = '' }) {
  const addr = (s) => mailList(s).map((a) => encodeURIComponent(a).replace(/%40/g, '@')).join(',');
  const q = [cc && mailList(cc).length ? `cc=${addr(cc)}` : '', `subject=${encodeURIComponent(subject)}`, `body=${encodeURIComponent(body)}`];
  return `mailto:${addr(to)}?${q.filter(Boolean).join('&')}`;
}

/** Předmět e-mailu se zápisem. */
export function mailSubject(state, comp) {
  const b = matchBoards(state, comp);
  const t = totals(state, b);
  const score = t.missing.length ? '' : ` ${fmtPoints(t.home)}:${fmtPoints(t.away)}`;
  const head = matchTitle(state, comp);
  return `Zápis o utkání${head ? ` ${head}` : ''}: ${state.home.team || 'Domácí'} – ${state.away.team || 'Hosté'}${score}`;
}

/** Text e-mailu: shrnutí utkání s výsledky na šachovnicích. PDF zápisu jde jako příloha. */
export function mailBody(state, comp, { attached = true, fileName = '' } = {}) {
  const b = matchBoards(state, comp);
  const t = totals(state, b);
  const home = sortedLineup(state.home.lineup);
  const away = sortedLineup(state.away.lineup);
  const lines = [];
  lines.push('Zápis o konaném šachovém utkání');
  const head = matchTitle(state, comp);
  if (head) lines.push(`Soutěž: ${head}${comp?.season ? ` (${comp.season})` : ''}`);
  lines.push(`Hráno: ${fmtDate(state.date)}${state.venue ? `, ${state.venue}` : ''}`);
  lines.push('');
  lines.push(
    `${state.home.team || 'Domácí'} – ${state.away.team || 'Hosté'}  ${
      t.missing.length ? '(neúplné)' : `${fmtPoints(t.home)} : ${fmtPoints(t.away)}`
    }`,
  );
  lines.push('');
  for (let i = 1; i <= b; i++) {
    const code = boardResult(state, i);
    const hp = home[i - 1]?.name ?? 'neobsazeno';
    const ap = away[i - 1]?.name ?? 'neobsazeno';
    lines.push(`${i}. ${hp} – ${ap}  ${code ? RESULTS[code].label : '–'}`);
  }
  lines.push('');
  if (state.referee?.name) lines.push(`Rozhodčí: ${state.referee.name}`);
  if (state.home.captain || state.away.captain)
    lines.push(`Kapitáni: ${state.home.captain || '—'} / ${state.away.captain || '—'}`);
  if (state.notes?.trim()) {
    lines.push('');
    lines.push('Záznam rozhodčího:');
    lines.push(state.notes.trim());
  }
  lines.push('');
  lines.push(
    attached
      ? 'Podepsaný zápis je v příloze (PDF).'
      : `Podepsaný zápis přikládám jako PDF${fileName ? ` (${fileName})` : ''}.`,
  );
  return lines.join('\n');
}

/** Výchozí kapitán družstva: hráč s typem K, jinak jméno z hlavičky soupisky. */
export function defaultCaptain(team) {
  if (!team) return '';
  const k = team.players?.find((p) => p.types?.includes('K'));
  return k ? k.name : team.captain ?? '';
}

/**
 * Kontrola zápisu. Vrací pole {level: 'error'|'warn'|'info', text}.
 * 'error' = porušení řádu nebo chybějící povinný údaj, 'warn' = stojí za kontrolu.
 */
export function validate(state, comp, { forFinal = false } = {}) {
  const issues = [];
  const boards = matchBoards(state, comp);
  // tab: krok aplikace, ve kterém se problém opraví
  const add = (level, text, tab) => issues.push({ level, text, tab });

  if (!state.compId) add('error', 'Není vybraná soutěž.', 'zapas');
  if (!state.home.team || !state.away.team) add('error', 'Vyber domácí i hostující družstvo.', 'zapas');
  else if (state.home.team === state.away.team) add('error', 'Domácí a hostující družstvo je stejné.', 'zapas');
  if (!state.date) add('error', 'Chybí datum utkání.', 'zapas');
  if (!state.venue?.trim()) add('warn', 'Chybí hrací místnost.', 'zapas');
  if (!String(state.round ?? '').trim()) add('warn', 'Chybí číslo kola.', 'zapas');

  for (const [side, label] of [
    ['home', 'Domácí'],
    ['away', 'Hosté'],
  ]) {
    const lineup = state[side].lineup;
    if (lineup.length === 0) add('error', `${label}: sestava je prázdná.`, 'sestavy');
    else if (lineup.length < minPlayers(boards))
      add('error', `${label}: v sestavě je ${lineup.length} hráčů, nejméně ${minPlayers(boards)} (čl. 3.6.2).`, 'sestavy');
    if (lineup.length > boards) add('error', `${label}: v sestavě je více než ${boards} hráčů.`, 'sestavy');
    const r = restrictedCount(lineup);
    // Jen upozornění, ne chyba: zápis to dovolí vyplnit, protože soutěž se může řídit jinými pravidly.
    if (r > maxRestricted(boards))
      add(
        'warn',
        `${label}: hostů, volných hráčů a cizinců je ${r}, čl. 3.6.3 povoluje nejvýše ${maxRestricted(boards)}.`,
        'sestavy',
      );
  }
  const noCaptain = [
    ['home', 'domácích'],
    ['away', 'hostů'],
  ].filter(([side]) => !state[side].captain?.trim());
  if (noCaptain.length) add('warn', `Chybí jméno kapitána ${noCaptain.map(([, x]) => x).join(' a ')}.`, 'zaver');

  const t = totals(state, boards);
  if (t.missing.length) add('error', `Chybí výsledek na šachovnicích: ${t.missing.join(', ')}.`, 'vysledky');

  if (!state.referee?.name?.trim()) add('error', 'Chybí jméno rozhodčího.', 'zaver');

  if (forFinal) {
    // chybějící podpisy v jednom řádku: „Chybí podpis kapitána domácích, rozhodčího a kapitána hostů.“
    const names = { home: 'kapitána domácích', ref: 'rozhodčího', away: 'kapitána hostů' };
    const missing = ['home', 'ref', 'away'].filter((k) => !state.sig?.[k]).map((k) => names[k]);
    if (missing.length) {
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} a ${missing.at(-1)}` : missing[0];
      add('warn', `Chybí podpis ${list}.`, 'zaver');
    }
  }
  return issues;
}

export function hasErrors(issues) {
  return issues.some((i) => i.level === 'error');
}

/** Bezpečný název souboru bez diakritiky. */
export function slug(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function fileBase(state, comp) {
  const parts = [
    'zapis',
    state.date,
    comp?.short ? slug(comp.short) : '',
    state.round ? `kolo${slug(state.round)}` : '',
    slug(state.home.team),
    slug(state.away.team),
  ].filter(Boolean);
  return parts.join('_').slice(0, 120);
}

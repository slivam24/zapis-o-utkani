// Ukládání do zařízení (localStorage): rozpracovaný zápis, archiv, naposledy použití rozhodčí a místnosti.
import { normalizeProfile } from './profile.js';
const KEY_DRAFT = 'zapis.draft.v1';
const KEY_ARCHIVE = 'zapis.archive.v1';
const KEY_REFEREES = 'zapis.referees.v1';
const KEY_VENUES = 'zapis.venues.v1';
const KEY_DATA = 'zapis.data.v1';
const KEY_COMPS = 'zapis.comps.v1';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadDraft = () => read(KEY_DRAFT, null);
export const saveDraft = (s) => write(KEY_DRAFT, s);
export const clearDraft = () => {
  try {
    localStorage.removeItem(KEY_DRAFT);
  } catch {
    /* nic */
  }
};

export const loadArchive = () => read(KEY_ARCHIVE, []);
export const saveArchive = (list) => write(KEY_ARCHIVE, list);

export function archiveMatch(state) {
  const list = loadArchive().filter((m) => m.id !== state.id);
  list.unshift({ ...state, status: 'done', updatedAt: new Date().toISOString() });
  return saveArchive(list);
}

export function deleteFromArchive(id) {
  return saveArchive(loadArchive().filter((m) => m.id !== id));
}

export const recentReferees = () => read(KEY_REFEREES, []);
export function rememberReferee(name) {
  const n = (name ?? '').trim();
  if (!n) return;
  const list = [n, ...recentReferees().filter((x) => x !== n)].slice(0, 12);
  write(KEY_REFEREES, list);
}

export const venueFor = (team) => read(KEY_VENUES, {})[team] ?? '';
export function rememberVenue(team, venue) {
  if (!team || !venue?.trim()) return;
  const map = read(KEY_VENUES, {});
  map[team] = venue.trim();
  write(KEY_VENUES, map);
}

export function forgetVenue(team) {
  const map = read(KEY_VENUES, {});
  if (!(team in map)) return;
  delete map[team];
  write(KEY_VENUES, map);
}

export const loadCachedData = () => read(KEY_DATA, null);
export const saveCachedData = (d) => write(KEY_DATA, d);

// Soutěže, které si uživatel přidal sám. Žijí jen v tomhle zařízení.
export const loadUserComps = () => read(KEY_COMPS, []);

export function saveUserComp(comp) {
  const list = loadUserComps().filter((c) => c.id !== comp.id);
  list.push(comp);
  return write(KEY_COMPS, list);
}

export function deleteUserComp(id) {
  return write(KEY_COMPS, loadUserComps().filter((c) => c.id !== id));
}


// Loga do zápisu: krajský svaz (jedno pro zařízení) a loga družstev podle názvu družstva.
// Logo šachového svazu je součástí aplikace (img/logo-sscr.png).
const KEY_LOGOS = 'zapis.logos.v1';
const loadLogos = () => read(KEY_LOGOS, { kraj: null, teams: {} });

export const krajLogo = () => loadLogos().kraj ?? null;
export function setKrajLogo(dataUrl) {
  const l = loadLogos();
  l.kraj = dataUrl || null;
  return write(KEY_LOGOS, l);
}

/** Všechna loga družstev v zařízení: { název družstva: data URL }. */
export const allTeamLogos = () => ({ ...(loadLogos().teams ?? {}) });

export const teamLogo = (team) => (team ? loadLogos().teams?.[team] ?? null : null);
export function setTeamLogo(team, dataUrl) {
  if (!team) return false;
  const l = loadLogos();
  l.teams = l.teams ?? {};
  if (dataUrl) l.teams[team] = dataUrl;
  else delete l.teams[team];
  return write(KEY_LOGOS, l);
}

// Nastavení aplikace: zapnuté funkce, lhůta archivu.
const KEY_SETTINGS = 'zapis.settings.v1';
export const loadSettings = () => read(KEY_SETTINGS, {});
export const saveSettings = (s) => write(KEY_SETTINGS, s);

/** Smaže všechna data aplikace z tohoto zařízení (zápisy, archiv, loga, nastavení). */
export function clearAll() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('zapis.')) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}

// Zobrazení: 'auto' (podle zařízení), 'desktop' nebo 'touch'.
const KEY_UI = 'zapis.ui.v1';
export const uiPref = () => read(KEY_UI, 'auto');
export const setUiPref = (v) => write(KEY_UI, v);

// Adresa, kam se zápisy posílají (řídicí soutěže), zvlášť pro každou soutěž. Přednost má adresa zadaná
// ručně, pak e-mail vedoucího soutěže z chess.cz (`fromData`), nakonec naposledy použitá adresa.
// Pamatuje se jen adresa, která se od chess.cz liší, aby se změna vedoucího na chess.cz projevila sama.
const KEY_MAIL = 'zapis.mail.v1';
export const mailFor = (compId, fromData = '') => {
  const m = read(KEY_MAIL, {});
  return m[compId] || fromData || m._last || '';
};
export function rememberMail(compId, to, fromData = '') {
  const m = read(KEY_MAIL, {});
  const v = (to ?? '').trim();
  if (compId) {
    if (v && v !== fromData) m[compId] = v;
    else delete m[compId];
  }
  if (v) m._last = v;
  write(KEY_MAIL, m);
}

// Kopie zápisu kapitánům, podle družstva (domácí i hosté zvlášť). Stejně jako u řídicího: pamatuje se jen
// adresa, která se liší od e-mailu kapitána na chess.cz.
const KEY_CC = 'zapis.cc.v1';
export const ccFor = (team, fromData = '') => (team && read(KEY_CC, {})[team]) || fromData || '';
export function rememberCc(team, cc, fromData = '') {
  if (!team) return;
  const m = read(KEY_CC, {});
  const v = (cc ?? '').trim();
  if (v && v !== fromData) m[team] = v;
  else delete m[team];
  write(KEY_CC, m);
}

// Verze aplikace (datum v seznamu změn), jejíž novinky uživatel už viděl.
const KEY_SEEN = 'zapis.seen.v1';
export const seenVersion = () => read(KEY_SEEN, '');
export const setSeenVersion = (v) => write(KEY_SEEN, v);

// Uživatelský profil: oblíbené kraje a soutěže, moje družstva, výchozí loga, můj podpis (js/profile.js).
// Kraj ze starého nastavení (dřív jen jeden) se převezme, dokud profil kraje nemá.
const KEY_PROFILE = 'zapis.profile.v1';
export const loadProfile = () => normalizeProfile(read(KEY_PROFILE, null), { legacyRegion: loadSettings().region ?? '' });
export const saveProfile = (p) => write(KEY_PROFILE, normalizeProfile(p));

/** Všechno, co jde do souboru s profilem (viz cleanSnapshot v js/profile.js). */
export function readSnapshot() {
  return {
    profile: loadProfile(),
    logos: loadLogos(),
    settings: loadSettings(),
    ui: uiPref(),
    mail: read(KEY_MAIL, {}),
    cc: read(KEY_CC, {}),
    referees: recentReferees(),
    venues: read(KEY_VENUES, {}),
    userComps: loadUserComps(),
  };
}

/** Zapíše snímek (po sloučení s profilem ze souboru). Vrací false, když se něco nevešlo. */
export function writeSnapshot(s) {
  const settings = { ...loadSettings(), ...s.settings };
  delete settings.region; // kraje jsou teď v profilu
  const ok = [
    write(KEY_PROFILE, normalizeProfile(s.profile)),
    write(KEY_LOGOS, s.logos),
    write(KEY_SETTINGS, settings),
    write(KEY_UI, s.ui),
    write(KEY_MAIL, { ...read(KEY_MAIL, {}), ...s.mail }),
    write(KEY_CC, { ...read(KEY_CC, {}), ...s.cc }),
    write(KEY_REFEREES, s.referees),
    write(KEY_VENUES, s.venues),
    write(KEY_COMPS, s.userComps),
  ];
  return ok.every(Boolean);
}

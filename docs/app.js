'use strict';
{
/* =========================================================
   1%everyday – Habit- & Life-Tracker
   Läuft mit dem Node-Server (Konten auf dem Server) oder
   ohne Server im "lokalen Modus" (Konten im Browser).
   ========================================================= */

// ---------- Hilfsfunktionen ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pkey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const dayDiff = (a, b) => Math.round((b - a) / 864e5);
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MSHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WDS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const num = (v, d = 1) => v == null || !isFinite(v) ? '–' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: d });
const pct = v => v == null || !isFinite(v) ? '–' : Math.round(v * 100) + ' %';
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const longDate = d => `${WDL[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const plural = (n, one, many) => `${num(n, 0)} ${n === 1 ? one : many}`;
const CHECK = '<svg viewBox="0 0 18 18" class="mk" aria-hidden="true"><path d="M3.2 9.8 7.1 13.6 15.1 4"/></svg>';
const CROSS = '<svg viewBox="0 0 18 18" class="mk" aria-hidden="true"><path d="M4.4 4.1 13.9 13.7M13.7 4.3 4.2 13.6"/></svg>';
// Logo: ein Prozentzeichen, dessen Strich ein Haken ist
const LOGO_MARK = '<svg class="lm" viewBox="96 96 324 324" aria-hidden="true"><path d="M132 284 218 378 384 132" fill="none" stroke="currentColor" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/><circle cx="172" cy="166" r="37" fill="none" stroke="var(--brand)" stroke-width="30"/><circle cx="352" cy="346" r="52" fill="var(--brand)"/></svg>';
const ICONS = {
  today: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12.5 3 3 5-6.5"/></svg>',
  month: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M9 10v10M14.5 10v10M8 3v4M16 3v4"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M4 20V4M4 20h16"/><path d="m7 15 4-5 3 3 5-7"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M5 7h9M18 7h1M5 17h3M12 17h7"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/><path d="M5 12h1M10 12h9"/><circle cx="8" cy="12" r="2"/></svg>',
};

// ---------- Katalog: tägliche Aufgaben ----------
const CATS = ['Gesundheit', 'Fitness', 'Geist', 'Lernen & Arbeit', 'Glaube', 'Haushalt & Geld', 'Soziales', 'Eigene'];
const HABIT_CATALOG = [
  ['wake5', 'Aufstehen um 5 Uhr', 'Gesundheit'], ['wake6', 'Aufstehen vor 7 Uhr', 'Gesundheit'], ['bed23', 'Vor 23 Uhr schlafen', 'Gesundheit'],
  ['water', '2 Liter Wasser trinken', 'Gesundheit'], ['healthy', 'Gesund essen', 'Gesundheit'], ['nosoda', 'Keine Softdrinks', 'Gesundheit'],
  ['nosugar', 'Kein Zucker / keine Süßigkeiten', 'Gesundheit'], ['nofastfood', 'Kein Fast Food', 'Gesundheit'], ['noalc', 'Kein Alkohol', 'Gesundheit'],
  ['nosmoke', 'Nicht rauchen', 'Gesundheit'], ['vitamins', 'Vitamine nehmen', 'Gesundheit'], ['fruit', 'Obst & Gemüse (5 Portionen)', 'Gesundheit'],
  ['shower', 'Duschen', 'Gesundheit'], ['cold', 'Kalt duschen', 'Gesundheit'], ['skincare', 'Hautpflege', 'Gesundheit'], ['teeth', 'Zahnseide', 'Gesundheit'],
  ['steps10k', '10.000 Schritte', 'Fitness'], ['workout', 'Training / Gym', 'Fitness'], ['plank', 'Plank > 2 Min', 'Fitness'],
  ['pushups', '50 Liegestütze', 'Fitness'], ['run', 'Laufen gehen', 'Fitness'], ['stretch', 'Dehnen / Yoga', 'Fitness'], ['walk', 'Spaziergang draußen', 'Fitness'],
  ['meditate', 'Meditieren', 'Geist'], ['journal', 'Tagebuch schreiben', 'Geist'], ['gratitude', '3 Dinge, für die ich dankbar bin', 'Geist'],
  ['read', '20 Minuten lesen', 'Geist'], ['screen3', 'Bildschirmzeit < 3 Std', 'Geist'], ['nosocialam', 'Kein Handy in der ersten Stunde', 'Geist'],
  ['noprocrast', 'Keine Prokrastination', 'Geist'], ['nonews', 'Kein Doomscrolling', 'Geist'],
  ['study2', 'Lernen > 2 Std', 'Lernen & Arbeit'], ['revise', 'Thema wiederholen', 'Lernen & Arbeit'], ['language', 'Sprache lernen', 'Lernen & Arbeit'],
  ['deepwork', 'Deep Work (90 Min)', 'Lernen & Arbeit'], ['plan', 'Morgen vorbereiten / To-do-Liste', 'Lernen & Arbeit'], ['inbox', 'Posteingang leer', 'Lernen & Arbeit'],
  ['skill', 'An einem Projekt arbeiten', 'Lernen & Arbeit'],
  ['prayers', '5 tägliche Gebete', 'Glaube'], ['quran', 'Koran lesen', 'Glaube'], ['bible', 'Bibel lesen', 'Glaube'], ['quiet', 'Gebet / stille Zeit', 'Glaube'],
  ['tidyroom', 'Zimmer aufräumen', 'Haushalt & Geld'], ['makebed', 'Bett machen', 'Haushalt & Geld'], ['dishes', 'Abwasch erledigt', 'Haushalt & Geld'],
  ['nospend', 'Keine unnötigen Ausgaben', 'Haushalt & Geld'], ['budget', 'Ausgaben notieren', 'Haushalt & Geld'], ['cook', 'Selbst kochen', 'Haushalt & Geld'],
  ['family', 'Familie / Freunde kontaktieren', 'Soziales'], ['kind', 'Etwas Nettes für jemanden tun', 'Soziales'], ['nophonemeal', 'Essen ohne Handy', 'Soziales'],
].map(([id, name, cat]) => ({ id, name, cat }));

// ---------- Katalog: Messwerte ----------
const SCALE5 = ['Sehr schlecht', 'Schlecht', 'Neutral', 'Gut', 'Sehr gut'];
const METRIC_CATALOG = [
  { id: 'sleep', name: 'Schlaf', unit: 'Std', min: 0, max: 14, step: 0.5, goal: 8, better: 'up', cat: 'Körper' },
  { id: 'mood', name: 'Stimmung', type: 'scale', goal: 4, better: 'up', labels: ['Traurig', 'Müde', 'Neutral', 'Glücklich', 'Sehr glücklich'], cat: 'Psyche' },
  { id: 'energy', name: 'Energie', type: 'scale', goal: 4, better: 'up', labels: ['Erschöpft', 'Schlapp', 'Okay', 'Fit', 'Voller Energie'], cat: 'Körper' },
  { id: 'stress', name: 'Stress', type: 'scale', goal: 2, better: 'down', labels: ['Entspannt', 'Ruhig', 'Mittel', 'Gestresst', 'Sehr gestresst'], cat: 'Psyche' },
  { id: 'focus', name: 'Produktivität', type: 'scale', goal: 4, better: 'up', labels: ['Sehr niedrig', 'Niedrig', 'Mittel', 'Hoch', 'Sehr hoch'], cat: 'Psyche' },
  { id: 'sleepq', name: 'Schlafqualität', type: 'scale', goal: 4, better: 'up', labels: SCALE5, cat: 'Körper' },
  { id: 'weight', name: 'Gewicht', unit: 'kg', min: 30, max: 250, step: 0.1, goal: null, better: 'none', cat: 'Körper' },
  { id: 'water', name: 'Wasser', unit: 'Gläser', min: 0, max: 20, step: 1, goal: 8, better: 'up', cat: 'Körper' },
  { id: 'steps', name: 'Schritte', unit: '', min: 0, max: 60000, step: 500, goal: 10000, better: 'up', cat: 'Körper' },
  { id: 'workoutmin', name: 'Training', unit: 'Min', min: 0, max: 300, step: 5, goal: 30, better: 'up', cat: 'Körper' },
  { id: 'pulse', name: 'Ruhepuls', unit: 'bpm', min: 30, max: 130, step: 1, goal: 60, better: 'down', cat: 'Körper' },
  { id: 'calories', name: 'Kalorien', unit: 'kcal', min: 0, max: 8000, step: 50, goal: 2200, better: 'none', cat: 'Körper' },
  { id: 'screen', name: 'Bildschirmzeit', unit: 'Std', min: 0, max: 18, step: 0.25, goal: 3, better: 'down', cat: 'Alltag' },
  { id: 'studyh', name: 'Lernzeit', unit: 'Std', min: 0, max: 16, step: 0.25, goal: 2, better: 'up', cat: 'Alltag' },
  { id: 'pages', name: 'Gelesene Seiten', unit: 'Seiten', min: 0, max: 1000, step: 1, goal: 20, better: 'up', cat: 'Alltag' },
  { id: 'meditatemin', name: 'Meditation', unit: 'Min', min: 0, max: 180, step: 1, goal: 10, better: 'up', cat: 'Alltag' },
  { id: 'coffee', name: 'Kaffee', unit: 'Tassen', min: 0, max: 15, step: 1, goal: 2, better: 'down', cat: 'Alltag' },
  { id: 'spend', name: 'Ausgaben', unit: '€', min: 0, max: 100000, step: 1, goal: 20, better: 'down', cat: 'Alltag' },
];
const normM = m => {
  const scale = m.type === 'scale', yn = m.type === 'yesno';
  return {
    unit: '', step: 1, better: 'up', goal: null, type: 'number', ...m,
    min: scale ? 1 : yn ? 0 : (m.min ?? 0), max: scale ? 5 : yn ? 1 : (m.max ?? 100),
    labels: scale ? (m.labels || SCALE5) : yn ? ['Nein', 'Ja'] : null,
  };
};

// ---------- Speicher (lokal, mit Fallback ohne localStorage) ----------
const LS = (() => {
  const mem = {};
  let ok = false;
  try { localStorage.setItem('_jt', '1'); localStorage.removeItem('_jt'); ok = true; } catch { ok = false; }
  return {
    get(k) { try { return ok ? localStorage.getItem(k) : (mem[k] ?? null); } catch { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { if (ok) localStorage.setItem(k, v); } catch { /* voll oder gesperrt */ } },
    del(k) { delete mem[k]; try { if (ok) localStorage.removeItem(k); } catch { /* egal */ } },
    persistent: ok,
  };
})();

async function hashPw(salt, pw) {
  const s = salt + ':' + pw;
  if (window.crypto?.subtle) {
    let buf = new TextEncoder().encode(s);
    for (let i = 0; i < 2000; i++) buf = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    return [...buf].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let r = 0; r < 500; r++) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
  return 'f' + h.toString(16);
}

const LocalAPI = {
  mode: 'local',
  users() { try { return JSON.parse(LS.get('jelly_users') || '{}'); } catch { return {}; } },
  saveUsers(u) { LS.set('jelly_users', JSON.stringify(u)); },
  cur() { return this.users()[LS.get('jelly_session')] || null; },
  async register(username, pw) {
    const name = username.trim(), key = name.toLowerCase();
    if (name.length < 3) throw new Error('Der Benutzername braucht mindestens 3 Zeichen.');
    if (pw.length < 6) throw new Error('Das Passwort braucht mindestens 6 Zeichen.');
    const u = this.users();
    if (u[key]) throw new Error('Dieser Benutzername ist schon vergeben.');
    const salt = uid() + uid();
    u[key] = { name, salt, hash: await hashPw(salt, pw), id: 'u' + uid() + uid() };
    this.saveUsers(u); LS.set('jelly_session', key);
    return { username: name };
  },
  async login(username, pw) {
    const u = this.users()[username.trim().toLowerCase()];
    if (!u) {
      const app = window.navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches;
      throw new Error(`Das Konto „${username.trim()}“ gibt es ${app ? 'in der Home-Bildschirm-App' : 'in diesem Browser'} nicht. Konten werden ohne Cloud nur dort gespeichert, wo du sie erstellt hast${app ? ' – die App vom Home-Bildschirm und Safari haben getrennte Speicher' : ' (anderer Browser, privater Modus oder die Home-Bildschirm-App zählen getrennt)'}. Erstelle es hier einfach neu.`);
    }
    if (u.hash !== await hashPw(u.salt, pw)) throw new Error('Das Passwort ist falsch.');
    LS.set('jelly_session', username.trim().toLowerCase());
    return { username: u.name };
  },
  async me() { const u = this.cur(); return u ? { username: u.name } : null; },
  async logout() { LS.del('jelly_session'); },
  async load() { const u = this.cur(); const raw = u && LS.get('jelly_data_' + u.id); try { return raw ? JSON.parse(raw) : null; } catch { return null; } },
  async save(d) { const u = this.cur(); if (!u) throw new Error('Nicht angemeldet'); LS.set('jelly_data_' + u.id, JSON.stringify(d)); },
  async changePassword(oldPw, newPw) {
    const users = this.users(), key = LS.get('jelly_session'), u = users[key];
    if (!u || u.hash !== await hashPw(u.salt, oldPw)) throw new Error('Das aktuelle Passwort stimmt nicht.');
    if (newPw.length < 6) throw new Error('Das neue Passwort braucht mindestens 6 Zeichen.');
    u.salt = uid() + uid(); u.hash = await hashPw(u.salt, newPw); this.saveUsers(users);
  },
  async deleteAccount() {
    const users = this.users(), key = LS.get('jelly_session'), u = users[key];
    if (u) LS.del('jelly_data_' + u.id);
    delete users[key]; this.saveUsers(users); LS.del('jelly_session');
  },
};

const RemoteAPI = {
  mode: 'server',
  async req(method, path, body) {
    const r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Serverfehler (' + r.status + ')');
    return j;
  },
  async register(u, p) { return (await this.req('POST', '/register', { username: u, password: p })).user; },
  async login(u, p) { return (await this.req('POST', '/login', { username: u, password: p })).user; },
  async me() { try { return (await this.req('GET', '/me')).user; } catch { return null; } },
  async logout() { await this.req('POST', '/logout'); },
  async load() { return (await this.req('GET', '/data')).data; },
  async save(d) { await this.req('PUT', '/data', { data: d }); },
  async changePassword(o, n) { await this.req('POST', '/password', { oldPassword: o, newPassword: n }); },
  async deleteAccount() { await this.req('DELETE', '/account'); },
};

async function detectApi() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch('api/health', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
    const j = r.ok ? await r.json() : null;
    return j && j.app === 'jelly' ? RemoteAPI : LocalAPI;
  } catch { return LocalAPI; }
}

// ---------- Designs ----------
const DESIGNS = [
  { id: 'notebook', name: 'Notizbuch', fonts: [] },
  { id: 'notebook-night', name: 'Notizbuch Nacht', fonts: [] },
  { id: 'minimal', name: 'Minimal', fonts: ['Inter:wght@400;500;600;800'] },
  { id: 'pastel', name: 'Pastell', fonts: ['Fredoka:wght@500;600', 'Nunito:wght@400;600;700;800'] },
  { id: 'ocean', name: 'Ozean', fonts: ['Outfit:wght@400;500;600;700;800'] },
  { id: 'forest', name: 'Wald', fonts: ['Fraunces:opsz,wght@9..144,600', 'Work+Sans:wght@400;500;600;700'] },
  { id: 'sunset', name: 'Sonnenuntergang', fonts: ['DM+Serif+Display', 'DM+Sans:opsz,wght@9..40,400;9..40,600;9..40,700'] },
  { id: 'neon', name: 'Neon', fonts: ['Orbitron:wght@600;700', 'Space+Grotesk:wght@400;500;600;700'] },
  { id: 'terminal', name: 'Terminal', fonts: ['VT323', 'IBM+Plex+Mono:wght@400;500;600;700'] },
  { id: 'news', name: 'Zeitung', fonts: ['Playfair+Display:wght@700;800', 'Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700'] },
  { id: 'sakura', name: 'Kirschblüte', fonts: ['Quicksand:wght@500;600;700'] },
  { id: 'bauhaus', name: 'Bauhaus', fonts: ['Archivo+Black', 'Archivo:wght@400;500;600;700;800'] },
  { id: 'chalk', name: 'Tafel', fonts: ['Cabin+Sketch:wght@400;700', 'Nunito:wght@400;600;700;800'] },
  { id: 'arctic', name: 'Arktis', fonts: ['Manrope:wght@400;500;600;700;800'] },
  { id: 'gold', name: 'Mitternacht & Gold', fonts: ['Cormorant+Garamond:wght@600;700', 'Montserrat:wght@400;500;600;700'] },
  { id: 'jellydance', name: 'Quallentanz', group: 'sea', fonts: ['Comfortaa:wght@700'] },
  { id: 'moonjelly', name: 'Mondqualle', group: 'sea', fonts: ['Urbanist:wght@400;500;600;700;800'] },
  { id: 'coralglow', name: 'Korallenglut', group: 'sea', fonts: ['Chakra+Petch:wght@400;500;600;700'] },
  { id: 'whitethreads', name: 'Weiße Fäden', group: 'sea', fonts: ['Poiret+One', 'Jost:wght@400;500;600;700;800'] },
  { id: 'lightpaths', name: 'Lichtspuren', group: 'sea', fonts: ['Marcellus', 'DM+Sans:opsz,wght@9..40,400;9..40,600;9..40,700'] },
  { id: 'goldjelly', name: 'Goldqualle', group: 'sea', fonts: ['Philosopher:wght@700', 'Mulish:wght@400;500;600;700;800'] },
  { id: 'deepsea', name: 'Tiefsee', group: 'sea', fonts: ['Spectral:wght@600', 'Karla:wght@400;500;600;700;800'] },
  { id: 'kelpforest', name: 'Kelpwald', group: 'sea', fonts: ['Grandstander:wght@700', 'Work+Sans:wght@400;500;600;700'] },
];
const loadedFonts = new Set();
function loadFonts(list) {
  const fresh = [...new Set(list)].filter(f => !loadedFonts.has(f));
  if (!fresh.length) return;
  fresh.forEach(f => loadedFonts.add(f));
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?' + fresh.map(f => 'family=' + f).join('&') + '&display=swap';
  document.head.appendChild(l);
}
function applyDesign(id) {
  const d = DESIGNS.find(x => x.id === id) || DESIGNS[0];
  loadFonts(d.fonts);
  if (d.id === 'notebook') delete document.documentElement.dataset.design; else document.documentElement.dataset.design = d.id;
  LS.set('ofe_design', d.id);
  requestAnimationFrame(() => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.body).backgroundColor; });
}
applyDesign(LS.get('ofe_design') || 'notebook');

// ---------- Zustand ----------
const DEFAULT_HABITS = ['wake6', 'water', 'healthy', 'steps10k', 'read', 'screen3', 'tidyroom', 'plan'];
const newData = name => ({
  v: 1, profile: { name, motto: 'Jeden Tag 1 % besser', dayGoal: 80, created: dkey(today()) },
  habits: [...DEFAULT_HABITS], metrics: ['sleep', 'mood'], customHabits: [], customMetrics: [], entries: {},
});
const S = { api: null, user: null, data: null, view: 'today', day: today(), mY: today().getFullYear(), mM: today().getMonth(), range: 30, corrA: null, corrB: null, authTab: 'login', welcome: false };
try { const v = LS.get('jelly_view'); if (['today', 'month', 'stats', 'settings'].includes(v)) S.view = v; } catch { /* egal */ }

const habitDefs = () => [...HABIT_CATALOG, ...(S.data.customHabits || []).map(h => ({ ...h, cat: h.cat || 'Eigene', custom: true }))];
const habitById = id => habitDefs().find(h => h.id === id);
const activeHabits = () => S.data.habits.map(habitById).filter(Boolean);
const metricDefs = () => [...METRIC_CATALOG, ...(S.data.customMetrics || []).map(m => ({ ...m, cat: 'Eigene', custom: true }))].map(normM);
const metricById = id => metricDefs().find(m => m.id === id);
const activeMetrics = () => S.data.metrics.map(metricById).filter(Boolean);
const entry = (k, create) => { let e = S.data.entries[k]; if (!e && create) e = S.data.entries[k] = { h: {}, m: {} }; if (e) { e.h ||= {}; e.m ||= {}; } return e; };
const hState = (k, id) => S.data.entries[k]?.h?.[id] ?? 0;
const mVal = (k, id) => { const v = S.data.entries[k]?.m?.[id]; return typeof v === 'number' && isFinite(v) ? v : null; };
const dayGoal = () => (S.data.profile.dayGoal || 80) / 100;
const goalMet = (m, v) => v == null || m.goal == null || m.better === 'none' ? null : m.better === 'down' ? v <= m.goal : v >= m.goal;
function dayRate(k) {
  const hs = S.data.habits; const e = S.data.entries[k];
  if (!hs.length || !e || !e.h || !hs.some(id => e.h[id])) return null;
  let d = 0; for (const id of hs) if (e.h[id] === 1) d++;
  return d / hs.length;
}
function firstKey() { const ks = Object.keys(S.data.entries).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort(); return ks[0] || dkey(today()); }

function pruneDay(k) {
  const e = S.data.entries[k]; if (!e) return;
  if (!Object.keys(e.h || {}).length && !Object.keys(e.m || {}).length && !e.note) delete S.data.entries[k];
}
function setH(k, id, v) { const e = entry(k, true); if (v) e.h[id] = v; else delete e.h[id]; pruneDay(k); commit(); }
function setM(k, id, v) { const e = entry(k, true); if (v == null || !isFinite(v)) delete e.m[id]; else e.m[id] = v; pruneDay(k); commit(); }

// ---------- Speichern ----------
let saveTimer = null, saving = Promise.resolve();
function setStatus(t, err) { const el = $('#status'); if (el) { el.textContent = t; el.classList.toggle('err', !!err); } }
function commit() {
  setStatus('Speichert …');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
}
function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  const snapshot = S.data;
  saving = saving.then(() => S.api.save(snapshot)).then(() => setStatus('Gespeichert'), e => setStatus('Nicht gespeichert: ' + e.message, true));
  return saving;
}
window.addEventListener('beforeunload', () => { if (saveTimer) flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) flush(); });

// ---------- Statistik-Berechnungen ----------
function habitStreaks(id) {
  const t = today(); const start = pkey(firstKey());
  let best = 0, run = 0;
  for (let d = new Date(start); d <= t; d = addDays(d, 1)) {
    if (hState(dkey(d), id) === 1) { run++; best = Math.max(best, run); } else run = 0;
  }
  let cur = 0, d = new Date(t);
  if (hState(dkey(d), id) !== 1) d = addDays(d, -1);
  while (hState(dkey(d), id) === 1) { cur++; d = addDays(d, -1); }
  return { cur, best };
}
function dayStreaks() {
  const t = today(), g = dayGoal(); const start = pkey(firstKey());
  let best = 0, run = 0;
  for (let d = new Date(start); d <= t; d = addDays(d, 1)) {
    const r = dayRate(dkey(d));
    if (r != null && r >= g) { run++; best = Math.max(best, run); } else if (dkey(d) !== dkey(t)) run = 0;
  }
  let cur = 0, d = new Date(t);
  const r0 = dayRate(dkey(d)); if (r0 == null || r0 < g) d = addDays(d, -1);
  for (;;) { const r = dayRate(dkey(d)); if (r != null && r >= g) { cur++; d = addDays(d, -1); } else break; }
  return { cur, best };
}
function rangeDays(n) {
  const t = today();
  if (n === 'all') { const s = pkey(firstKey()); n = Math.max(7, dayDiff(s, t) + 1); }
  return Array.from({ length: n }, (_, i) => addDays(t, i - n + 1));
}
function movingAvg(vals, w) {
  return vals.map((_, i) => { const win = vals.slice(Math.max(0, i - w + 1), i + 1).filter(v => v != null); return win.length ? mean(win) : null; });
}
function onePercent(rates) { let v = 100; return rates.map(r => { if (r != null) v *= 1 + 0.02 * (r - 0.5); return v; }); }
function pearson(pairs) {
  const n = pairs.length; if (n < 4) return null;
  const mx = mean(pairs.map(p => p[0])), my = mean(pairs.map(p => p[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
const rWords = r => { const a = Math.abs(r); const s = a < 0.15 ? 'kaum ein' : a < 0.35 ? 'ein schwacher' : a < 0.6 ? 'ein mittlerer' : 'ein starker'; return a < 0.15 ? 'kaum ein Zusammenhang' : `${s} ${r > 0 ? 'positiver' : 'negativer'} Zusammenhang`; };

// ---------- Diagramme (SVG, ohne Bibliothek) ----------
let ROS = [];
function mount(el, draw) {
  if (!el) return;
  const ro = new ResizeObserver(() => { try { draw(el); } catch (e) { console.error(e); } });
  ro.observe(el); ROS.push(ro);
}
function unmountAll() { ROS.forEach(r => r.disconnect()); ROS = []; }
function niceTicks(min, max, count) {
  if (min === max) { min -= 1; max += 1; }
  const step0 = (max - min) / count, mag = 10 ** Math.floor(Math.log10(step0)), n = step0 / mag;
  const step = (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}
function seriesPath(vals, x, y) {
  let d = '', pen = false;
  vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
  return d;
}
/* o = { n, xLabels[], series:[{vals,color,width,dots,dash,area,hand}], yMin,yMax, ticks, yFmt, goal, goalLabel, tip(i,v) } */
function lineChart(el, o) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const all = o.series.flatMap(s => s.vals).filter(v => v != null);
  if (o.goal != null) all.push(o.goal);
  let lo = o.yMin ?? Math.min(...all), hi = o.yMax ?? Math.max(...all);
  if (!all.length) { lo = 0; hi = 1; }
  const ticks = o.ticks || niceTicks(lo, hi, H < 220 ? 3 : 5);
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const fmt = o.yFmt || (v => num(v));
  const labW = Math.max(...ticks.map(t => String(fmt(t)).length)) * 7.4 + 12;
  const L = Math.min(labW, W * 0.4), R = 14, T = 12, B = 26, pw = W - L - R, ph = H - T - B;
  const x = i => L + (o.n <= 1 ? pw / 2 : i * pw / (o.n - 1));
  const y = v => T + ph - (v - y0) / (y1 - y0 || 1) * ph;
  let s = '';
  for (const t of ticks) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end"${o.handY ? ' class="hand"' : ''}>${esc(fmt(t))}</text>`;
  s += `<line class="ax" x1="${L}" x2="${L}" y1="${T - 4}" y2="${T + ph}"/><line class="ax" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
  if (o.goal != null && o.goal >= y0 && o.goal <= y1) s += `<line class="goal" x1="${L}" x2="${W - R}" y1="${y(o.goal)}" y2="${y(o.goal)}"/><text class="goaltx" x="${W - R}" y="${y(o.goal) - 6}" text-anchor="end">${esc(o.goalLabel || 'Ziel')}</text>`;
  let lastX = -1e9;
  (o.xLabels || []).forEach((lab, i) => {
    if (!lab) return; const xi = x(i), w = String(lab).length * 7 + 10;
    if (xi - lastX < w) return; lastX = xi;
    s += `<text x="${xi}" y="${H - 6}" text-anchor="middle">${esc(lab)}</text>`;
  });
  for (const se of o.series) {
    const d = seriesPath(se.vals, x, y);
    if (se.area && d) {
      const idx = se.vals.map((v, i) => v != null ? i : -1).filter(i => i >= 0);
      s += `<path d="${d} L${x(idx[idx.length - 1])} ${T + ph} L${x(idx[0])} ${T + ph}Z" style="fill:${se.color};opacity:.1"/>`;
    }
    s += `<path d="${d}" style="fill:none;stroke:${se.color};stroke-width:${se.width || 2};stroke-linejoin:round;stroke-linecap:round${se.dash ? ';stroke-dasharray:' + se.dash : ''}"/>`;
    if (se.dots) {
      const r = o.n > 120 ? 1.6 : o.n > 45 ? 2.4 : 3.6;
      se.vals.forEach((v, i) => { if (v == null) return; s += `<circle cx="${x(i)}" cy="${y(v)}" r="${r}" style="fill:${se.dotFill || 'var(--surface)'};stroke:${se.color};stroke-width:${se.dotFill ? 0 : 2}"><title>${esc(o.tip ? o.tip(i, v) : num(v))}</title></circle>`; });
    }
  }
  if (o.endLabel) {
    const se = o.series[o.endLabel.series || 0]; let li = -1; se.vals.forEach((v, i) => { if (v != null) li = i; });
    if (li >= 0) s += `<text x="${Math.min(x(li), W - R)}" y="${y(se.vals[li]) - 10}" text-anchor="end" style="fill:${se.color};font-weight:800">${esc(o.endLabel.fmt(se.vals[li]))}</text>`;
  }
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(o.label || 'Diagramm')}">${s}</svg>`;
}
function scatterChart(el, o) {
  const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]);
  const xt = o.xTicks || niceTicks(Math.min(...xs), Math.max(...xs), 4), yt = o.yTicks || niceTicks(Math.min(...ys), Math.max(...ys), 4);
  const L = 48, R = 14, T = 12, B = 42, pw = W - L - R, ph = H - T - B;
  const x = v => L + (v - xt[0]) / (xt[xt.length - 1] - xt[0] || 1) * pw, y = v => T + ph - (v - yt[0]) / (yt[yt.length - 1] - yt[0] || 1) * ph;
  let s = '';
  for (const t of yt) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${num(t)}</text>`;
  for (const t of xt) s += `<text x="${x(t)}" y="${T + ph + 18}" text-anchor="middle">${num(t)}</text>`;
  s += `<line class="ax" x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}"/><line class="ax" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
  s += `<text x="${L + pw / 2}" y="${H - 4}" text-anchor="middle" style="font-weight:600;fill:var(--ink)">${esc(o.xName)}</text>`;
  s += `<text x="${L + 4}" y="${T + 12}" style="font-weight:600;fill:var(--ink)">${esc(o.yName)}</text>`;
  // Regressionsgerade
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0;
  o.pts.forEach(([a, b]) => { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; });
  if (sxx) {
    const k = sxy / sxx, x0 = xt[0], x1 = xt[xt.length - 1];
    const c = v => clamp(v, yt[0], yt[yt.length - 1]);
    s += `<line x1="${x(x0)}" y1="${y(c(my + k * (x0 - mx)))}" x2="${x(x1)}" y2="${y(c(my + k * (x1 - mx)))}" style="stroke:var(--brand);stroke-width:2;stroke-dasharray:6 4"/>`;
  }
  // gestapelte Punkte leicht versetzen
  const seen = {};
  o.pts.forEach(([a, b]) => { const kk = a + '|' + b; const n = seen[kk] = (seen[kk] || 0) + 1; const j = (n - 1) * 2.2; s += `<circle cx="${x(a) + (n % 2 ? j : -j)}" cy="${y(b)}" r="4.5" style="fill:var(--ink);opacity:.55"><title>${num(a)} / ${num(b)}</title></circle>`; });
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Streudiagramm">${s}</svg>`;
}

// ---------- Beispieldaten ----------
function demoData(name) {
  const d = newData(name);
  d.profile.motto = 'Trying to be 1 % better';
  d.habits = ['wake5', 'prayers', 'quran', 'healthy', 'steps10k', 'water', 'plank', 'study2', 'revise', 'screen3', 'tidyroom', 'plan', 'nosoda', 'shower', 'noprocrast'];
  d.metrics = ['sleep', 'mood', 'energy', 'screen', 'steps', 'weight'];
  let seed = 20261101; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const base = { wake5: .25, prayers: .55, quran: .8, healthy: .35, steps10k: .45, water: .85, plank: .5, study2: .5, revise: .35, screen3: .3, tidyroom: .4, plan: .55, nosoda: .45, shower: .95, noprocrast: .2 };
  const t = today(), N = 150;
  for (let i = N; i >= 0; i--) {
    const day = addDays(t, -i), k = dkey(day), prog = (N - i) / N, wd = day.getDay(), we = wd === 0 || wd === 6;
    if (i > 0 && rnd() < 0.05) continue; // ein paar vergessene Tage
    const e = d.entries[k] = { h: {}, m: {} };
    const sleep = clamp(Math.round((5.6 + 1.9 * prog + (rnd() - .5) * 2.6 + (we ? .7 : 0)) * 2) / 2, 3.5, 10);
    const sleepBoost = (sleep - 6.5) * 0.06;
    let done = 0;
    for (const h of d.habits) {
      if (i === 0 && d.habits.indexOf(h) > 6) continue;
      let p = base[h] + 0.4 * prog + sleepBoost - (we && (h === 'study2' || h === 'revise') ? .25 : 0) + (we && h === 'wake5' ? -.15 : 0);
      p = clamp(p, .04, .97);
      const ok = rnd() < p; e.h[h] = ok ? 1 : -1; if (ok) done++;
    }
    const rate = done / d.habits.length;
    e.m.sleep = sleep;
    e.m.mood = clamp(Math.round(1.3 + rate * 2.6 + (sleep - 6.5) * .35 + (rnd() - .5) * 1.6), 1, 5);
    e.m.energy = clamp(Math.round(1.2 + (sleep - 5) * .55 + (e.h.steps10k === 1 ? .7 : 0) + (rnd() - .5) * 1.4), 1, 5);
    e.m.screen = clamp(Math.round((6.4 - 3.4 * prog + (e.h.screen3 === 1 ? -1.6 : .6) + (rnd() - .5) * 1.6) * 4) / 4, .5, 12);
    e.m.steps = Math.round((5200 + 4800 * prog + (e.h.steps10k === 1 ? 2600 : -800) + (rnd() - .5) * 3000) / 100) * 100;
    e.m.weight = Math.round((83.4 - 3.6 * prog + (rnd() - .5) * .9) * 10) / 10;
    if (i === 0) { delete e.m.steps; delete e.m.screen; }
    if (rnd() < .08) e.note = ['Lange gelernt, guter Tag.', 'Zu spät ins Bett gegangen.', 'Mit Freunden draußen gewesen.', 'Kopfschmerzen, wenig geschafft.', 'Neuer persönlicher Rekord beim Plank!'][Math.floor(rnd() * 5)];
  }
  return d;
}

// ---------- Rendering ----------
const app = $('#app');
function render() {
  unmountAll();
  if (!S.user) return renderAuth();
  const tabs = [['today', 'Heute'], ['month', 'Monat'], ['stats', 'Statistik'], ['settings', 'Einstellungen']];
  app.innerHTML = `
  <header class="top"><div class="top-in">
    <h1 class="logo hand">${LOGO_MARK}1%everyday<span>jeden Tag 1 % besser</span></h1>
    <nav class="tabs" aria-label="Bereiche">${tabs.map(([v, l]) => `<button data-act="nav" data-v="${v}" class="${S.view === v ? 'on' : ''}" aria-current="${S.view === v ? 'page' : 'false'}">${ICONS[v]}<span>${l}</span></button>`).join('')}</nav>
    <div class="who"><span class="status" id="status">${S.api.mode === 'local' ? 'Lokal gespeichert' : 'Synchronisiert'}</span><span class="uname">· ${esc(S.user.username)}</span><button class="btn small" data-act="logout">Abmelden</button></div>
  </div></header>
  <main id="main"></main>`;
  renderView();
}
function renderView() {
  unmountAll();
  const main = $('#main'); if (!main) return;
  const fn = { today: viewToday, month: viewMonth, stats: viewStats, settings: viewSettings }[S.view];
  main.innerHTML = fn();
  after[S.view]?.();
  $$('.tabs button').forEach(b => { b.classList.toggle('on', b.dataset.v === S.view); b.setAttribute('aria-current', b.dataset.v === S.view ? 'page' : 'false'); });
}
const after = {};

// ----- Anmeldung -----
function renderAuth() {
  const reg = S.authTab === 'register';
  let seed = 42; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rows = ['Aufstehen um 5', '5 Gebete', 'Koran lesen', 'Gesund essen', '10k Schritte', 'Wasser trinken', 'Plank > 2 Min', 'Lernen > 2 Std', 'Bildschirm < 3 Std', 'Zimmer aufräumen'];
  const cols = 12;
  const prev = `<table><tr><th></th>${Array.from({ length: cols }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr>${rows.map((r, ri) => `<tr><td class="n">${r}</td>${Array.from({ length: cols }, (_, c) => { if (c > 9) return '<td></td>'; const ok = rnd() < .35 + c * .055 + (ri % 3) * .05; return `<td class="${ok ? 's1' : 's-1'}">${ok ? CHECK : CROSS}</td>`; }).join('')}</tr>`).join('')}</table>`;
  app.innerHTML = `
  <div class="auth">
    <div class="auth-card">
      <h1 class="logo hand">${LOGO_MARK}1%everyday</h1>
      <p class="muted" style="margin:0">Dein Konto für tägliche Ziele, Tracking und Statistiken.</p>
      <div class="seg" role="tablist"><button data-act="auth-tab" data-v="login" class="${reg ? '' : 'on'}">Anmelden</button><button data-act="auth-tab" data-v="register" class="${reg ? 'on' : ''}">Konto erstellen</button></div>
      <form id="auth-form" novalidate>
        <label class="f">Benutzername<input type="text" id="au-user" autocomplete="username" autocapitalize="none" required minlength="3" maxlength="32"></label>
        <label class="f">Passwort<input type="password" id="au-pw" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6"></label>
        ${reg ? '<label class="f">Passwort wiederholen<input type="password" id="au-pw2" autocomplete="new-password" required></label>' : ''}
        <p class="err" id="au-err" role="alert"></p>
        <button class="btn primary" type="submit">${reg ? 'Konto erstellen' : 'Anmelden'}</button>
      </form>
      ${S.api.mode === 'local' ? `<button class="btn" data-act="demo">Demo mit Beispieldaten ansehen</button>
      <p class="muted" style="font-size:13px;margin:0">Lokaler Modus: Konten und Daten bleiben in diesem Browser${LS.persistent ? '' : ' (hier nur bis zum Neuladen)'}. Mit dem 1%everyday-Server werden sie zentral gespeichert.</p>` : ''}
    </div>
    <div class="auth-art">
      <h2 class="hand">Dezember ${today().getFullYear()} <u>[jeden Tag 1 % besser]</u></h2>
      <div class="preview">${prev}</div>
      <div class="feat"><div><b>Abhaken</b>Tägliche Aufgaben mit ✓ und ✗, wie im Notizbuch.</div><div><b>Tracken</b>Schlaf, Stimmung, Gewicht, Schritte und eigene Werte.</div><div><b>Auswerten</b>Serien, Trends, Wochentage, Zusammenhänge.</div></div>
    </div>
  </div>`;
}

// ----- Heute -----
function viewToday() {
  const k = dkey(S.day), isToday = k === dkey(today()), future = S.day > today();
  const hs = activeHabits(), ms = activeMetrics();
  const done = hs.filter(h => hState(k, h.id) === 1).length;
  const rate = hs.length ? done / hs.length : 0;
  const ds = dayStreaks();
  const last7 = rangeDays(7).map(d => dayRate(dkey(d))).filter(v => v != null);
  const C = 2 * Math.PI * 54;
  const e = S.data.entries[k];
  return `
  ${S.welcome ? `<div class="banner"><span><b>Willkommen bei 1%everyday!</b> Wir haben dir ein paar Aufgaben vorgeschlagen. Stell dir unter Einstellungen zusammen, was du jeden Tag erfüllen und tracken willst.</span><span class="row"><button class="btn small primary" data-act="nav" data-v="settings">Jetzt auswählen</button><button class="btn small" data-act="welcome-off">Später</button></span></div>` : ''}
  <div class="dayhead">
    <button class="iconbtn" data-act="day" data-d="-1" aria-label="Vorheriger Tag">‹</button>
    <h1 class="hand">${isToday ? 'Heute, ' : ''}${esc(longDate(S.day))}</h1>
    <button class="iconbtn" data-act="day" data-d="1" aria-label="Nächster Tag">›</button>
    <span class="grow"></span>
    ${isToday ? '' : '<button class="btn small" data-act="day" data-d="0">Zu heute</button>'}
  </div>
  <section class="card summary">
    <div class="ring" aria-label="${done} von ${hs.length} erledigt">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" style="fill:none;stroke:var(--surface2);stroke-width:11"/><circle cx="60" cy="60" r="54" style="fill:none;stroke:${rate >= dayGoal() ? 'var(--good)' : 'var(--ink)'};stroke-width:11;stroke-linecap:round;stroke-dasharray:${(C * rate).toFixed(1)} ${C.toFixed(1)}"/></svg>
      <b><span>${Math.round(rate * 100)}<small>%</small></span></b>
    </div>
    <div>
      <p class="motto hand">„${esc(S.data.profile.motto)}“</p>
      <div class="sumstats">
        <div><b>${done} / ${hs.length}</b>Aufgaben erledigt</div>
        <div><b>${plural(ds.cur, 'Tag', 'Tage')}</b>Serie ≥ ${Math.round(dayGoal() * 100)} %</div>
        <div><b>${pct(mean(last7))}</b>Schnitt 7 Tage</div>
        <div><b>${plural(ds.best, 'Tag', 'Tage')}</b>Beste Serie</div>
      </div>
    </div>
  </section>
  ${future ? '<p class="empty" style="margin-top:18px">Dieser Tag liegt in der Zukunft. Du kannst ihn abhaken, sobald er da ist.</p>' : `
  <div class="today">
    <section class="card">
      <h2 class="hand">Tägliche Aufgaben</h2>
      <p class="sub">Tippe auf eine Aufgabe zum Abhaken, auf ✗ wenn du sie nicht geschafft hast.</p>
      ${hs.length ? `<ul class="hlist">${hs.map(h => {
        const st = hState(k, h.id), sk = habitStreaks(h.id).cur;
        return `<li class="hrow s${st}"><button class="hmain" data-act="h-toggle" data-id="${esc(h.id)}" aria-pressed="${st === 1}"><span class="box">${st === 1 ? CHECK : ''}</span><span class="hname"><span>${esc(h.name)}</span><small>${esc(h.cat)}${sk > 1 ? ` · ${sk} Tage in Folge` : ''}</small></span></button><button class="hmiss" data-act="h-miss" data-id="${esc(h.id)}" aria-label="${esc(h.name)} nicht geschafft" aria-pressed="${st === -1}">${CROSS}</button></li>`;
      }).join('')}</ul>` : '<p class="empty">Noch keine Aufgaben. Wähle sie unter Einstellungen aus.</p>'}
    </section>
    <section class="card">
      <h2 class="hand">Messwerte</h2>
      <p class="sub">Trag ein, was du heute messen willst. Leere Felder zählen nicht.</p>
      ${ms.length ? `<div class="mlist">${ms.map(m => metricInput(m, k)).join('')}</div>` : '<p class="empty">Keine Messwerte aktiv.</p>'}
      <label class="f" style="margin-top:14px">Notiz zum Tag<textarea id="note" data-in="note" placeholder="Was war heute los?">${esc(e?.note || '')}</textarea></label>
    </section>
  </div>`}`;
}
function goalText(m) {
  if (m.goal == null || m.better === 'none') return '';
  const g = m.labels ? `${m.goal} (${m.labels[m.goal - m.min] || ''})` : `${num(m.goal, 2)} ${m.unit}`;
  return `Ziel ${m.better === 'down' ? '≤' : '≥'} ${g}`;
}
function metricInput(m, k) {
  const v = mVal(k, m.id), hit = goalMet(m, v);
  const head = `<div class="mhead"><b>${esc(m.name)}</b><span class="${hit ? 'hit' : ''}" data-goal="${esc(m.id)}">${hit ? '✓ ' : ''}${esc(goalText(m))}</span></div>`;
  if (m.type === 'scale') return `<div class="mcard">${head}<div class="scale" role="group" aria-label="${esc(m.name)}">${m.labels.map((l, i) => `<button data-act="scale" data-id="${esc(m.id)}" data-v="${i + 1}" class="${v === i + 1 ? 'on' : ''}" aria-pressed="${v === i + 1}"><b>${i + 1}</b><small>${esc(l)}</small></button>`).join('')}</div></div>`;
  if (m.type === 'yesno') return `<div class="mcard">${head}<div class="toggle2"><button class="btn ${v === 1 ? 'on' : ''}" data-act="scale" data-id="${esc(m.id)}" data-v="1">Ja</button><button class="btn ${v === 0 ? 'on' : ''}" data-act="scale" data-id="${esc(m.id)}" data-v="0">Nein</button></div></div>`;
  return `<div class="mcard">${head}<div class="stepper"><button class="iconbtn" data-act="step" data-id="${esc(m.id)}" data-d="-1" aria-label="${esc(m.name)} verringern">−</button><input type="number" inputmode="decimal" id="m-${esc(m.id)}" data-in="metric" data-id="${esc(m.id)}" min="${m.min}" max="${m.max}" step="${m.step}" value="${v ?? ''}" placeholder="–" aria-label="${esc(m.name)}"><button class="iconbtn" data-act="step" data-id="${esc(m.id)}" data-d="1" aria-label="${esc(m.name)} erhöhen">+</button><span class="unit">${esc(m.unit)}</span></div></div>`;
}

// ----- Monat (Notizbuch-Seite) -----
function viewMonth() {
  const y = S.mY, mo = S.mM, n = new Date(y, mo + 1, 0).getDate(), t = today(), tk = dkey(t);
  const hs = activeHabits(), ms = activeMetrics();
  const days = Array.from({ length: n }, (_, i) => new Date(y, mo, i + 1));
  const past = days.filter(d => d <= t);
  const rows = hs.map(h => {
    const done = past.filter(d => hState(dkey(d), h.id) === 1).length;
    return `<tr><th class="name" scope="row" title="${esc(h.name)}">${esc(h.name)}</th>${days.map(d => {
      const k = dkey(d), st = hState(k, h.id), fut = d > t;
      return `<td class="c s${st}${fut ? ' fut' : ''}${k === tk ? ' tcol' : ''}"><button ${fut ? 'disabled' : `data-act="cell" data-k="${k}" data-id="${esc(h.id)}"`} aria-label="${esc(h.name)}, ${d.getDate()}. ${MONTHS[mo]}: ${st === 1 ? 'erledigt' : st === -1 ? 'nicht geschafft' : 'offen'}">${st === 1 ? CHECK : st === -1 ? CROSS : ''}</button></td>`;
    }).join('')}<td class="p">${past.length ? Math.round(done / past.length * 100) + ' %' : '–'}</td></tr>`;
  }).join('');
  const foot = `<tr><th class="name" scope="row">Erfüllt</th>${days.map(d => { const r = d > t ? null : dayRate(dkey(d)); return `<td>${r == null ? '' : Math.round(r * 100)}</td>`; }).join('')}<td class="p"></td></tr>`;
  const rates = past.map(d => dayRate(dkey(d))).filter(v => v != null);
  const ranked = hs.map(h => { const tr = past.filter(d => dayRate(dkey(d)) != null); return { h, r: tr.length ? tr.filter(d => hState(dkey(d), h.id) === 1).length / tr.length : null }; }).filter(x => x.r != null).sort((a, b) => b.r - a.r);
  return `
  <div class="mhead2">
    <button class="iconbtn" data-act="month" data-d="-1" aria-label="Vorheriger Monat">‹</button>
    <h1 class="mtitle hand"><u>${MONTHS[mo]}</u> <u>${y}</u></h1>
    <button class="iconbtn" data-act="month" data-d="1" aria-label="Nächster Monat">›</button>
    <input class="mottoin" id="motto-m" data-in="motto" value="${esc(S.data.profile.motto)}" aria-label="Motto">
  </div>
  <div class="kpis">
    <div class="kpi"><span>Erfüllungsquote</span><b>${pct(mean(rates))}</b></div>
    <div class="kpi"><span>Tage ≥ ${Math.round(dayGoal() * 100)} %</span><b>${rates.filter(r => r >= dayGoal()).length} / ${past.length}</b></div>
    <div class="kpi"><span>Stärkste Aufgabe</span><b style="font-size:18px;white-space:normal">${ranked[0] ? esc(ranked[0].h.name) : '–'}</b><em class="up">${ranked[0] ? pct(ranked[0].r) : ''}</em></div>
    <div class="kpi"><span>Braucht Aufmerksamkeit</span><b style="font-size:18px;white-space:normal">${ranked.length > 1 ? esc(ranked[ranked.length - 1].h.name) : '–'}</b><em class="down">${ranked.length > 1 ? pct(ranked[ranked.length - 1].r) : ''}</em></div>
  </div>
  <section class="sheet">
    ${hs.length ? `<div class="gridwrap" id="gridwrap"><table class="month"><thead><tr><th class="name">Tägliche Aufgaben</th>${days.map(d => `<th class="${dkey(d) === tk ? 'today' : ''}">${d.getDate()}<small>${WDS[d.getDay()]}</small></th>`).join('')}<th class="p">%</th></tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    <div class="legend"><span><i class="s1">${CHECK}</i>erledigt</span><span><i class="s-1">${CROSS}</i>nicht geschafft</span><span>Tippe auf ein Kästchen: leer → ✓ → ✗ → leer</span></div>` : '<p class="empty" style="margin:16px">Noch keine Aufgaben aktiv.</p>'}
  </section>
  <div class="grid g2" style="margin-top:18px">
    <section class="card"><div class="chead"><h2 class="hand">Erfüllung pro Tag</h2></div><div class="fig short" id="mrate"></div></section>
    ${ms.map(m => { const vs = past.map(d => mVal(dkey(d), m.id)).filter(v => v != null); return `<section class="card"><div class="chead"><h2 class="hand">${esc(m.name)}${m.unit ? ` <span class="muted" style="font-size:16px">[in ${esc(m.unit)}]</span>` : ''}</h2><div class="nums"><span>Schnitt <b>${m.labels && m.type === 'scale' ? num(mean(vs), 1) : num(mean(vs), 1) + ' ' + esc(m.unit)}</b></span></div></div><div class="fig short" id="mm-${esc(m.id)}"></div></section>`; }).join('')}
  </div>`;
}
after.month = () => {
  const y = S.mY, mo = S.mM, n = new Date(y, mo + 1, 0).getDate(), t = today();
  const days = Array.from({ length: n }, (_, i) => new Date(y, mo, i + 1));
  const xl = days.map(d => String(d.getDate()));
  const rv = days.map(d => d > t ? null : dayRate(dkey(d)));
  mount($('#mrate'), el => lineChart(el, { n, xLabels: xl, series: [{ vals: rv.map(v => v == null ? null : v * 100), color: 'var(--ink)', width: 2, dots: true }], ticks: [0, 25, 50, 75, 100], yFmt: v => v + ' %', goal: dayGoal() * 100, label: 'Erfüllung pro Tag', tip: (i, v) => `${i + 1}. ${MSHORT[mo]}: ${Math.round(v)} %` }));
  for (const m of activeMetrics()) {
    const vals = days.map(d => d > t ? null : mVal(dkey(d), m.id));
    const sc = m.type !== 'number';
    mount($('#mm-' + CSS.escape(m.id)), el => lineChart(el, {
      n, xLabels: xl, series: [{ vals, color: 'var(--ink)', width: 2, dots: true }],
      ticks: sc ? Array.from({ length: m.max - m.min + 1 }, (_, i) => m.min + i) : undefined,
      yFmt: sc ? (v => m.labels[v - m.min] || v) : undefined, handY: sc,
      goal: m.better === 'none' ? null : m.goal, label: m.name, tip: (i, v) => `${i + 1}. ${MSHORT[mo]}: ${sc ? m.labels[v - m.min] : num(v, 2) + ' ' + m.unit}`,
    }));
  }
  const gw = $('#gridwrap');
  if (gw && S.gridScroll == null && y === t.getFullYear() && mo === t.getMonth()) gw.scrollLeft = Math.max(0, t.getDate() * 31 - gw.clientWidth * .6);
  else if (gw && S.gridScroll != null) gw.scrollLeft = S.gridScroll;
  S.gridScroll = null;
};

// ----- Statistik -----
function viewStats() {
  const hs = activeHabits(), ms = activeMetrics();
  const days = rangeDays(S.range), keys = days.map(dkey), n = days.length;
  const rates = keys.map(dayRate), tracked = rates.filter(r => r != null);
  const avg = mean(tracked);
  const prevDays = Array.from({ length: n }, (_, i) => addDays(days[0], i - n));
  const prevRates = prevDays.map(d => dayRate(dkey(d))).filter(r => r != null);
  const pavg = mean(prevRates);
  const diff = avg != null && pavg != null ? Math.round((avg - pavg) * 100) : null;
  const ds = dayStreaks(), idx = onePercent(rates);
  const strong = tracked.filter(r => r >= dayGoal()).length;
  const rangeLbl = S.range === 'all' ? 'insgesamt' : `in den letzten ${n} Tagen`;
  const finding = avg == null ? 'Noch keine Einträge in diesem Zeitraum.' : `Du hast ${rangeLbl} ${pct(avg)} deiner Aufgaben erfüllt${diff != null ? `, ${diff >= 0 ? '+' : '−'}${Math.abs(diff)} Punkte zum Zeitraum davor` : ''}.`;
  const habitRows = hs.map(h => {
    const tk = keys.filter((k, i) => rates[i] != null);
    const r = tk.length ? tk.filter(k => hState(k, h.id) === 1).length / tk.length : null;
    return { h, r, st: habitStreaks(h.id) };
  }).sort((a, b) => (b.r ?? -1) - (a.r ?? -1));
  const last14 = rangeDays(14).map(dkey);
  // Wochentage (Mo–So)
  const wd = [1, 2, 3, 4, 5, 6, 0].map(w => ({ w, v: mean(keys.filter((k, i) => days[i].getDay() === w && rates[i] != null).map(k => dayRate(k))) }));
  const bestW = wd.reduce((a, b) => (b.v ?? -1) > (a.v ?? -1) ? b : a, wd[0]);
  const worstW = wd.filter(x => x.v != null).reduce((a, b) => b.v < a.v ? b : a, wd.find(x => x.v != null) || wd[0]);
  return `
  <div class="page-head">
    <div><h1 class="page-title hand">Statistik</h1><p class="finding" style="margin-top:8px">${esc(finding)}</p></div>
    <div class="seg" role="group" aria-label="Zeitraum">${[[7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage'], [365, '1 Jahr'], ['all', 'Alles']].map(([v, l]) => `<button data-act="range" data-v="${v}" class="${S.range === v ? 'on' : ''}">${l}</button>`).join('')}</div>
  </div>
  <div class="kpis">
    <div class="kpi"><span>Erfüllungsquote</span><b>${pct(avg)}</b>${diff != null ? `<em class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)} Pkt.</em>` : '<em class="muted">kein Vergleich</em>'}</div>
    <div class="kpi"><span>Tage ≥ ${Math.round(dayGoal() * 100)} %</span><b>${strong}</b><em class="muted">von ${tracked.length} erfassten</em></div>
    <div class="kpi"><span>Aktuelle Serie</span><b>${plural(ds.cur, 'Tag', 'Tage')}</b><em class="muted">Rekord ${plural(ds.best, 'Tag', 'Tage')}</em></div>
    <div class="kpi"><span>1 %-Index</span><b>${num(idx[idx.length - 1], 1)}</b><em class="${idx[idx.length - 1] >= 100 ? 'up' : 'down'}">Start = 100</em></div>
    <div class="kpi"><span>Erfasste Tage</span><b>${tracked.length} / ${n}</b><em class="muted">${pct(tracked.length / n)} dokumentiert</em></div>
  </div>
  ${!tracked.length && !ms.length ? '<p class="empty">Sobald du Aufgaben abhakst, erscheinen hier deine Diagramme.</p>' : ''}
  <div class="grid g2">
    <section class="card span2"><div class="chead"><h2 class="hand">Tägliche Erfüllung</h2><div class="key"><span><i style="background:color-mix(in srgb,var(--ink) 35%,transparent)"></i>pro Tag</span><span><i style="background:var(--ink)"></i>7-Tage-Schnitt</span><span><i style="background:var(--good)"></i>Tagesziel</span></div></div><div class="fig tall" id="c-rate"></div></section>
    <section class="card"><div class="chead"><h2 class="hand">1 %-Kurve</h2><span class="muted" style="font-size:13px">Jeder Tag zählt: 100 % erfüllt = +1 %, 0 % = −1 %</span></div><div class="fig" id="c-idx"></div></section>
    <section class="card"><div class="chead"><h2 class="hand">Wochentage</h2><span class="muted" style="font-size:13px">${bestW.v != null ? `Am stärksten: ${WDL[bestW.w]}, am schwächsten: ${WDL[worstW.w]}` : ''}</span></div>
      <div class="wdays">${wd.map(x => `<div class="wd ${x === bestW && x.v != null ? 'best' : ''}"><b>${x.v == null ? '–' : Math.round(x.v * 100) + '%'}</b><div class="col"><i style="height:${Math.round((x.v || 0) * 100)}%"></i></div><span>${WDS[x.w]}</span></div>`).join('')}</div></section>
    <section class="card span2"><div class="chead"><h2 class="hand">Aufgaben im Vergleich</h2><span class="muted" style="font-size:13px">Quote im Zeitraum · Serie aktuell / Rekord · letzte 14 Tage</span></div>
      ${habitRows.length ? `<div class="hbars">${habitRows.map(x => `<div class="hb"><div class="nm">${esc(x.h.name)}<small>Serie ${x.st.cur} / Rekord ${x.st.best}</small></div><div class="bar"><i style="width:${Math.round((x.r || 0) * 100)}%"></i></div><div class="v">${pct(x.r)}</div><div class="dots14">${last14.map(k => `<i class="s${hState(k, x.h.id)}" title="${esc(k)}"></i>`).join('')}</div></div>`).join('')}</div>` : '<p class="empty">Keine Aufgaben aktiv.</p>'}
    </section>
    <section class="card span2"><div class="chead"><h2 class="hand">Dein Jahr</h2><span class="muted" style="font-size:13px">Jedes Kästchen ist ein Tag, je dunkler desto mehr erfüllt</span></div>${heatmap()}</section>
    ${ms.map(m => metricCard(m, keys)).join('')}
    <section class="card span2"><div class="chead"><h2 class="hand">Zusammenhänge</h2><span class="muted" style="font-size:13px">Was hängt bei dir womit zusammen?</span></div>
      ${insightsHtml(keys)}
      ${corrHtml()}
    </section>
  </div>`;
}
function metricCard(m, keys) {
  const vals = keys.map(k => mVal(k, m.id)).filter(v => v != null);
  const half = Math.floor(keys.length / 2);
  const a = mean(keys.slice(0, half).map(k => mVal(k, m.id)).filter(v => v != null)), b = mean(keys.slice(half).map(k => mVal(k, m.id)).filter(v => v != null));
  let trend = '';
  if (a != null && b != null && a !== b) {
    const up = b > a, good = m.better === 'none' ? null : (m.better === 'up') === up;
    trend = `<span>Trend <b class="${good == null ? '' : good ? 'up' : 'down'}">${up ? '▲' : '▼'} ${num(Math.abs(b - a), Math.abs(b - a) >= 100 ? 0 : 1)}</b></span>`;
  }
  const hits = vals.filter(v => goalMet(m, v)).length;
  const u = m.type === 'number' ? ' ' + esc(m.unit) : '';
  return `<section class="card"><div class="chead"><h2 class="hand">${esc(m.name)}</h2><div class="nums"><span>Ø <b>${num(mean(vals), 1)}${u}</b></span><span>Min <b>${num(vals.length ? Math.min(...vals) : null, 1)}</b></span><span>Max <b>${num(vals.length ? Math.max(...vals) : null, 1)}</b></span>${m.goal != null && m.better !== 'none' && vals.length ? `<span>Ziel erreicht <b>${pct(hits / vals.length)}</b></span>` : ''}${trend}</div></div>${vals.length ? `<div class="fig" id="sm-${esc(m.id)}"></div>` : '<p class="empty">Noch keine Werte in diesem Zeitraum.</p>'}</section>`;
}
function heatmap() {
  const t = today(); const start = addDays(t, -364 - ((t.getDay() + 6) % 7));
  let html = '<div class="heat"><div class="heatg"><span></span>' + ['Mo', '', 'Mi', '', 'Fr', '', 'So'].map(l => `<em>${l}</em>`).join('');
  let lastM = -1;
  for (let w = start; w <= t; w = addDays(w, 7)) {
    const m = w.getMonth();
    html += `<span>${m !== lastM ? MSHORT[m] : ''}</span>`; lastM = m;
    for (let i = 0; i < 7; i++) {
      const d = addDays(w, i);
      if (d > t) { html += '<i class="x"></i>'; continue; }
      const r = dayRate(dkey(d));
      html += `<i title="${d.getDate()}. ${MSHORT[d.getMonth()]}: ${r == null ? 'keine Einträge' : Math.round(r * 100) + ' %'}" style="${r == null ? '' : `background:color-mix(in srgb,var(--good) ${Math.round(18 + r * 82)}%,var(--surface2))`}"></i>`;
    }
  }
  html += '</div></div><div class="scalekey">weniger ' + [0, .25, .5, .75, 1].map(r => `<i style="background:color-mix(in srgb,var(--good) ${Math.round(18 + r * 82)}%,var(--surface2))"></i>`).join('') + ' mehr</div>';
  return html;
}
function insightsHtml(keys) {
  const ms = activeMetrics().filter(m => m.type !== 'yesno');
  const out = [];
  for (const h of activeHabits()) for (const m of ms) {
    const yes = [], no = [];
    for (const k of keys) { const v = mVal(k, m.id), st = hState(k, h.id); if (v == null || !st) continue; (st === 1 ? yes : no).push(v); }
    if (yes.length < 4 || no.length < 4) continue;
    const a = mean(yes), b = mean(no), eff = (a - b) / ((m.max - m.min) || 1);
    out.push({ h, m, a, b, eff, good: m.better === 'none' ? null : (m.better === 'up') === (a > b) });
  }
  out.sort((x, y) => Math.abs(y.eff) - Math.abs(x.eff));
  const top = []; const used = new Set();
  for (const x of out) { if (top.length >= 5) break; if (used.has(x.h.id + x.m.id) || Math.abs(x.eff) < 0.04) continue; used.add(x.h.id + x.m.id); top.push(x); }
  if (!top.length) return '<p class="muted">Für automatische Erkenntnisse braucht es mindestens je 4 Tage mit und ohne eine Aufgabe, an denen auch Messwerte eingetragen sind.</p>';
  return `<ul class="insights">${top.map(x => {
    const u = x.m.type === 'number' ? ' ' + x.m.unit : '';
    return `<li class="${x.good == null ? '' : x.good ? 'pos' : 'neg'}">An Tagen mit <b>${esc(x.h.name)}</b> liegt <b>${esc(x.m.name)}</b> im Schnitt bei <b>${num(x.a, 1)}${esc(u)}</b> statt ${num(x.b, 1)}${esc(u)}.</li>`;
  }).join('')}</ul>`;
}
function corrOptions() { return [['rate', 'Erfüllungsquote (%)'], ...activeMetrics().map(m => [m.id, m.name + (m.unit ? ` (${m.unit})` : '')])]; }
function corrHtml() {
  const opts = corrOptions();
  if (opts.length < 2) return '';
  const ids = opts.map(o => o[0]);
  if (!ids.includes(S.corrA)) S.corrA = ids.includes('sleep') ? 'sleep' : ids[1];
  if (!ids.includes(S.corrB) || S.corrB === S.corrA) S.corrB = ids.includes('mood') && S.corrA !== 'mood' ? 'mood' : ids.find(i => i !== S.corrA);
  const sel = (id, cur) => `<select id="${id}" data-in="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<h3 style="margin-top:18px;font-size:16px">Zwei Werte vergleichen</h3><div class="corrsel">${sel('corrA', S.corrA)}<span class="muted">gegen</span>${sel('corrB', S.corrB)}</div><p id="corr-r" class="muted" style="margin:0 0 6px"></p><div class="fig" id="c-corr"></div>`;
}
const corrVal = (id, k) => id === 'rate' ? (dayRate(k) == null ? null : Math.round(dayRate(k) * 100)) : mVal(k, id);
const corrName = id => id === 'rate' ? 'Erfüllungsquote %' : (metricById(id)?.name || id);
after.stats = () => {
  const days = rangeDays(S.range), keys = days.map(dkey), n = days.length;
  const xl = days.map((d, i) => n <= 31 ? `${d.getDate()}.${d.getMonth() + 1}.` : (d.getDate() === 1 || i === 0 ? MSHORT[d.getMonth()] : ''));
  const rates = keys.map(dayRate);
  const pr = rates.map(r => r == null ? null : r * 100);
  mount($('#c-rate'), el => lineChart(el, {
    n, xLabels: xl, ticks: [0, 25, 50, 75, 100], yFmt: v => v + ' %', goal: dayGoal() * 100, goalLabel: 'Tagesziel', label: 'Tägliche Erfüllung',
    series: [{ vals: pr, color: 'color-mix(in srgb,var(--ink) 30%,transparent)', width: 1, dots: true, dotFill: 'color-mix(in srgb,var(--ink) 40%,transparent)' }, { vals: movingAvg(pr, 7), color: 'var(--ink)', width: 3 }],
    tip: (i, v) => `${keys[i]}: ${Math.round(v)} %`, endLabel: { series: 1, fmt: v => Math.round(v) + ' %' },
  }));
  const idx = onePercent(rates);
  mount($('#c-idx'), el => lineChart(el, { n, xLabels: xl, series: [{ vals: idx, color: 'var(--good)', width: 3, area: true }], goal: 100, goalLabel: 'Start', label: '1 %-Kurve', endLabel: { fmt: v => num(v, 1) } }));
  for (const m of activeMetrics()) {
    const vals = keys.map(k => mVal(k, m.id)); const sc = m.type !== 'number';
    mount($('#sm-' + CSS.escape(m.id)), el => lineChart(el, {
      n, xLabels: xl, label: m.name,
      series: [{ vals, color: 'color-mix(in srgb,var(--ink) 35%,transparent)', width: 1.2, dots: n <= 120, dotFill: 'color-mix(in srgb,var(--ink) 45%,transparent)' }, { vals: movingAvg(vals, 7), color: 'var(--ink)', width: 2.6 }],
      ticks: sc ? Array.from({ length: m.max - m.min + 1 }, (_, i) => m.min + i) : undefined, yFmt: sc ? (v => m.labels[v - m.min] || v) : undefined, handY: sc,
      goal: m.better === 'none' ? null : m.goal, tip: (i, v) => `${keys[i]}: ${sc ? m.labels[v - m.min] : num(v, 2) + ' ' + m.unit}`,
    }));
  }
  drawCorr(keys);
};
function drawCorr(keys) {
  const el = $('#c-corr'); if (!el) return;
  const pts = keys.map(k => [corrVal(S.corrA, k), corrVal(S.corrB, k)]).filter(p => p[0] != null && p[1] != null);
  const r = pearson(pts);
  $('#corr-r').innerHTML = r == null ? 'Zu wenige gemeinsame Tage (mind. 4).' : `<span class="rbadge">r = ${num(r, 2)}</span> · ${pts.length} Tage · ${esc(rWords(r))} zwischen ${esc(corrName(S.corrA))} und ${esc(corrName(S.corrB))}.`;
  if (r == null) { el.innerHTML = ''; return; }
  const tk = id => { const m = metricById(id); return m && m.type !== 'number' ? Array.from({ length: m.max - m.min + 1 }, (_, i) => m.min + i) : id === 'rate' ? [0, 25, 50, 75, 100] : undefined; };
  mount(el, e => scatterChart(e, { pts, xName: corrName(S.corrA), yName: corrName(S.corrB), xTicks: tk(S.corrA), yTicks: tk(S.corrB) }));
}

// ----- Einstellungen -----
function viewSettings() {
  const p = S.data.profile, act = new Set(S.data.habits), actM = new Set(S.data.metrics);
  const hDefs = habitDefs(), mDefs = metricDefs();
  const catBlocks = CATS.map(c => { const list = hDefs.filter(h => h.cat === c); return list.length ? `<div class="cat"><h3>${esc(c)}</h3><div class="chips">${list.map(h => `<button class="chip ${act.has(h.id) ? 'on' : ''}" data-act="hab-toggle" data-id="${esc(h.id)}" data-name="${esc(h.name.toLowerCase())}" aria-pressed="${act.has(h.id)}"><span class="box">${act.has(h.id) ? CHECK : ''}</span>${esc(h.name)}</button>`).join('')}</div></div>` : ''; }).join('');
  const mCats = [...new Set(mDefs.map(m => m.cat))];
  const mBlocks = mCats.map(c => `<div class="cat"><h3>${esc(c)}</h3><div class="chips">${mDefs.filter(m => m.cat === c).map(m => `<button class="chip ${actM.has(m.id) ? 'on' : ''}" data-act="met-toggle" data-id="${esc(m.id)}" aria-pressed="${actM.has(m.id)}"><span class="box">${actM.has(m.id) ? CHECK : ''}</span>${esc(m.name)} <small>${m.type === 'scale' ? 'Skala 1–5' : m.type === 'yesno' ? 'Ja/Nein' : esc(m.unit || 'Zahl')}</small></button>`).join('')}</div></div>`).join('');
  const list = (items, kind) => `<ol class="alist">${items.map((x, i) => `<li><span>${esc(x.name)}<small>${esc(x.cat)}${kind === 'met' && goalText(x) ? ' · ' + esc(goalText(x)) : ''}${x.custom ? ' · eigene' : ''}</small></span><button class="iconbtn" data-act="${kind}-move" data-id="${esc(x.id)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">↑</button><button class="iconbtn" data-act="${kind}-move" data-id="${esc(x.id)}" data-d="1" ${i === items.length - 1 ? 'disabled' : ''} aria-label="Nach unten">↓</button><button class="iconbtn" data-act="${kind}-off" data-id="${esc(x.id)}" aria-label="Entfernen">✕</button></li>`).join('')}</ol>`;
  const customH = S.data.customHabits || [], customM = S.data.customMetrics || [];
  return `
  <div class="page-head"><div><h1 class="page-title hand">Einstellungen</h1><p class="sub">Stell dir zusammen, was du jeden Tag erfüllen und tracken willst. Änderungen werden sofort gespeichert; alte Einträge bleiben erhalten.</p></div></div>
  <div class="set">
    <section class="card span2" id="design">
      <h2 class="hand">Design <span class="tag">${esc((DESIGNS.find(d => d.id === (S.data.profile.design || 'notebook')) || DESIGNS[0]).name)}</span></h2>
      <p class="sub">Tippe auf ein Design. Es wird sofort übernommen und mit deinem Konto gespeichert.</p>
      ${[['sea', 'Unterwasserwelt'], [undefined, 'Klassisch']].map(([g, title]) => `<h3 class="dgroup">${title}</h3><div class="designs" role="radiogroup" aria-label="Design wählen: ${title}">${DESIGNS.filter(d => d.group === g).map(d => {
        const on = (S.data.profile.design || 'notebook') === d.id;
        return `<button class="dtile ${on ? 'on' : ''}" data-design="${d.id}" data-act="design" data-id="${d.id}" role="radio" aria-checked="${on}">
          <span class="dt-title">1% everyday</span>
          <span class="dt-card">
            <span class="dt-row"><i class="s1">${CHECK}</i><b><span style="width:86%"></span></b></span>
            <span class="dt-row"><i class="s1">${CHECK}</i><b><span style="width:62%"></span></b></span>
            <span class="dt-row"><i class="s-1">${CROSS}</i><b><span style="width:34%"></span></b></span>
          </span>
          <span class="dt-name"><span>${esc(d.name)}</span><span class="dt-dots"><u style="background:var(--ink)"></u><u style="background:var(--good)"></u><u style="background:var(--brand)"></u></span></span>
        </button>`;
      }).join('')}</div>`).join('')}
    </section>
    <section class="card span2">
      <h2 class="hand">Tägliche Aufgaben <span class="tag">${S.data.habits.length} aktiv</span></h2>
      <p class="sub">Tippe an, was auf deine Liste soll. Tippe noch einmal, um es zu entfernen.</p>
      <input type="search" id="hab-search" placeholder="Aufgabe suchen …" aria-label="Aufgaben durchsuchen">
      <div id="hab-cats" style="display:grid;gap:10px">${catBlocks}</div>
      <form id="add-habit" class="form2" style="border-top:1px solid var(--line);padding-top:14px">
        <label class="f full">Eigene Aufgabe hinzufügen<input type="text" id="nh-name" maxlength="60" placeholder="z. B. Gitarre üben" required></label>
        <label class="f">Kategorie<select id="nh-cat">${CATS.map(c => `<option ${c === 'Eigene' ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <div style="display:flex;align-items:end"><button class="btn primary" type="submit" style="width:100%">Hinzufügen</button></div>
      </form>
      ${customH.length ? `<details class="more"><summary>Eigene Aufgaben verwalten (${customH.length})</summary><ul class="alist">${customH.map(h => `<li><span>${esc(h.name)}<small>${esc(h.cat || 'Eigene')}</small></span><button class="btn small danger" data-act="hab-del" data-id="${esc(h.id)}">Löschen</button></li>`).join('')}</ul></details>` : ''}
    </section>
    <section class="card">
      <h2 class="hand">Reihenfolge der Aufgaben</h2>
      ${S.data.habits.length ? list(activeHabits(), 'hab') : '<p class="empty">Keine Aufgaben aktiv.</p>'}
    </section>
    <section class="card">
      <h2 class="hand">Profil & Ziel</h2>
      <label class="f">Anzeigename<input type="text" id="s-name" data-in="pname" value="${esc(p.name)}" maxlength="40"></label>
      <label class="f">Motto des Monats<input type="text" id="s-motto" data-in="motto" value="${esc(p.motto)}" maxlength="60"></label>
      <label class="f">Tagesziel: <span id="dg-out">${p.dayGoal} %</span> der Aufgaben erfüllt<input type="range" id="s-dg" data-in="daygoal" min="50" max="100" step="5" value="${p.dayGoal}"></label>
      <p class="muted" style="font-size:14px;margin:0">Ein Tag zählt als „geschafft“ für Serien und Statistiken, wenn du mindestens so viel erledigst.</p>
    </section>
    <section class="card span2">
      <h2 class="hand">Messwerte <span class="tag">${S.data.metrics.length} aktiv</span></h2>
      <p class="sub">Werte, die du täglich einträgst und als Diagramm siehst.</p>
      ${mBlocks}
      <form id="add-metric" class="form2" style="border-top:1px solid var(--line);padding-top:14px">
        <label class="f full">Eigenen Messwert hinzufügen<input type="text" id="nm-name" maxlength="40" placeholder="z. B. Liegestütze, Laune am Abend, Zigaretten" required></label>
        <label class="f">Art<select id="nm-type"><option value="number">Zahl</option><option value="scale">Skala 1–5</option><option value="yesno">Ja / Nein</option></select></label>
        <label class="f nm-num">Einheit<input type="text" id="nm-unit" maxlength="12" placeholder="z. B. Min, km, Stück"></label>
        <label class="f nm-num">Minimum<input type="number" id="nm-min" value="0" step="any"></label>
        <label class="f nm-num">Maximum<input type="number" id="nm-max" value="100" step="any"></label>
        <label class="f nm-num">Schrittweite<input type="number" id="nm-step" value="1" step="any" min="0.01"></label>
        <label class="f">Ziel (optional)<input type="number" id="nm-goal" step="any" placeholder="–"></label>
        <label class="f">Besser, wenn der Wert<select id="nm-better"><option value="up">höher ist</option><option value="down">niedriger ist</option><option value="none">egal</option></select></label>
        <div style="display:flex;align-items:end"><button class="btn primary" type="submit" style="width:100%">Hinzufügen</button></div>
        <p class="err full" id="nm-err"></p>
      </form>
      ${customM.length ? `<details class="more"><summary>Eigene Messwerte verwalten (${customM.length})</summary><ul class="alist">${customM.map(m => `<li><span>${esc(m.name)}<small>${m.type === 'scale' ? 'Skala 1–5' : m.type === 'yesno' ? 'Ja/Nein' : esc(m.unit || 'Zahl')}</small></span><button class="btn small danger" data-act="met-del" data-id="${esc(m.id)}">Löschen</button></li>`).join('')}</ul></details>` : ''}
    </section>
    <section class="card">
      <h2 class="hand">Reihenfolge der Messwerte</h2>
      ${S.data.metrics.length ? list(activeMetrics(), 'met') : '<p class="empty">Keine Messwerte aktiv.</p>'}
    </section>
    <section class="card">
      <h2 class="hand">Daten</h2>
      <p class="sub">${Object.keys(S.data.entries).length} Tage mit Einträgen · Speicherort: ${S.api.mode === 'local' ? 'dieser Browser' : '1%everyday-Server'}</p>
      <div class="row"><button class="btn" data-act="export">Als JSON exportieren</button><label class="btn" for="import-file">Importieren<input type="file" id="import-file" accept="application/json,.json" hidden></label></div>
      <a id="dl" hidden></a>
      <div class="row"><button class="btn" data-act="demo-fill" id="demo-fill">Beispieldaten laden</button></div>
      <p class="ok" id="data-msg"></p>
    </section>
    <section class="card">
      <h2 class="hand">Konto</h2>
      <p class="sub">Angemeldet als <b>${esc(S.user.username)}</b></p>
      <form id="pw-form" class="form2">
        <label class="f">Aktuelles Passwort<input type="password" id="pw-old" autocomplete="current-password" required></label>
        <label class="f">Neues Passwort<input type="password" id="pw-new" autocomplete="new-password" minlength="6" required></label>
        <div class="full row"><button class="btn" type="submit">Passwort ändern</button><span class="ok" id="pw-msg"></span></div>
      </form>
      <div class="row"><button class="btn primary" data-act="logout">Abmelden</button><button class="btn danger" data-act="del-account" id="del-account">Konto löschen</button></div>
    </section>
  </div>`;
}
after.settings = () => {
  loadFonts(DESIGNS.flatMap(d => d.fonts));
  const sync = () => { const t = $('#nm-type')?.value; $$('.nm-num').forEach(e => { e.hidden = t !== 'number'; }); };
  $('#nm-type')?.addEventListener('change', sync); sync();
};

// ---------- Ereignisse ----------
const confirmOnce = (btn, text, fn) => {
  if (btn.dataset.armed) return fn();
  btn.dataset.armed = '1'; const old = btn.textContent; btn.textContent = text;
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = old; } }, 4000);
};
function rerenderKeepScroll() { const y = window.scrollY; renderView(); window.scrollTo(0, y); }

app.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (a === 'auth-tab') { S.authTab = b.dataset.v; renderAuth(); return; }
  if (a === 'demo') { await startDemo(); return; }
  if (!S.data) return;
  switch (a) {
    case 'nav': S.view = b.dataset.v; LS.set('jelly_view', S.view); if (S.view === 'settings') S.welcome = false; renderView(); window.scrollTo(0, 0); break;
    case 'welcome-off': S.welcome = false; rerenderKeepScroll(); break;
    case 'day': S.day = b.dataset.d === '0' ? today() : addDays(S.day, +b.dataset.d); rerenderKeepScroll(); break;
    case 'h-toggle': { const k = dkey(S.day); setH(k, id, hState(k, id) === 1 ? 0 : 1); rerenderKeepScroll(); break; }
    case 'h-miss': { const k = dkey(S.day); setH(k, id, hState(k, id) === -1 ? 0 : -1); rerenderKeepScroll(); break; }
    case 'scale': { const k = dkey(S.day), v = +b.dataset.v; setM(k, id, mVal(k, id) === v ? null : v); rerenderKeepScroll(); break; }
    case 'step': {
      const k = dkey(S.day), m = metricById(id); const cur = mVal(k, id);
      const nv = cur == null ? (m.goal ?? m.min) : clamp(+(cur + (+b.dataset.d) * m.step).toFixed(4), m.min, m.max);
      setM(k, id, nv); const inp = $('#m-' + CSS.escape(id)); if (inp) inp.value = nv; updateGoal(m, nv); break;
    }
    case 'month': { const d = new Date(S.mY, S.mM + (+b.dataset.d), 1); S.mY = d.getFullYear(); S.mM = d.getMonth(); renderView(); break; }
    case 'cell': { const k = b.dataset.k, st = hState(k, id); setH(k, id, st === 0 ? 1 : st === 1 ? -1 : 0); S.gridScroll = $('#gridwrap')?.scrollLeft ?? null; rerenderKeepScroll(); break; }
    case 'design': S.data.profile.design = id; applyDesign(id); commit(); rerenderKeepScroll(); break;
    case 'range': S.range = b.dataset.v === 'all' ? 'all' : +b.dataset.v; rerenderKeepScroll(); break;
    case 'hab-toggle': { const L = S.data.habits; const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else L.push(id); commit(); rerenderKeepScroll(); keepSearch(); break; }
    case 'met-toggle': { const L = S.data.metrics; const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else L.push(id); commit(); rerenderKeepScroll(); break; }
    case 'hab-off': S.data.habits = S.data.habits.filter(x => x !== id); commit(); rerenderKeepScroll(); break;
    case 'met-off': S.data.metrics = S.data.metrics.filter(x => x !== id); commit(); rerenderKeepScroll(); break;
    case 'hab-move': case 'met-move': {
      const L = a === 'hab-move' ? S.data.habits : S.data.metrics; const i = L.indexOf(id), j = i + (+b.dataset.d);
      if (i >= 0 && j >= 0 && j < L.length) { [L[i], L[j]] = [L[j], L[i]]; commit(); rerenderKeepScroll(); }
      break;
    }
    case 'hab-del': confirmOnce(b, 'Sicher?', () => { S.data.customHabits = S.data.customHabits.filter(h => h.id !== id); S.data.habits = S.data.habits.filter(x => x !== id); commit(); rerenderKeepScroll(); }); break;
    case 'met-del': confirmOnce(b, 'Sicher?', () => { S.data.customMetrics = S.data.customMetrics.filter(m => m.id !== id); S.data.metrics = S.data.metrics.filter(x => x !== id); commit(); rerenderKeepScroll(); }); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(S.data, null, 2)], { type: 'application/json' });
      const aEl = $('#dl'); aEl.href = URL.createObjectURL(blob); aEl.download = `1everyday-${S.user.username}-${dkey(today())}.json`; aEl.click();
      $('#data-msg').textContent = 'Export erstellt.'; break;
    }
    case 'demo-fill': confirmOnce(b, 'Überschreibt alle Daten – nochmal tippen', async () => { S.data = demoData(S.data.profile.name); await flush(); $('#data-msg') && ($('#data-msg').textContent = 'Beispieldaten geladen.'); rerenderKeepScroll(); }); break;
    case 'logout': if (saveTimer) await flush(); await S.api.logout().catch(() => {}); S.user = null; S.data = null; render(); break;
    case 'del-account': confirmOnce(b, 'Endgültig löschen? Nochmal tippen', async () => { try { clearTimeout(saveTimer); saveTimer = null; await S.api.deleteAccount(); S.user = null; S.data = null; render(); } catch (e) { b.textContent = e.message; } }); break;
  }
});
function keepSearch() { const q = S.habSearch; if (q) { const s = $('#hab-search'); if (s) { s.value = q; filterHabits(q); } } }
function filterHabits(q) {
  q = q.trim().toLowerCase();
  $$('#hab-cats .chip').forEach(c => { c.hidden = !!q && !c.dataset.name.includes(q); });
  $$('#hab-cats .cat').forEach(c => { c.hidden = !$$('.chip', c).some(x => !x.hidden); });
}
function updateGoal(m, v) {
  const el = $(`[data-goal="${CSS.escape(m.id)}"]`); if (!el) return;
  const hit = goalMet(m, v); el.classList.toggle('hit', !!hit); el.textContent = (hit ? '✓ ' : '') + goalText(m);
}

app.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.in; if (!k || !S.data) return;
  if (k === 'metric') { const m = metricById(t.dataset.id); const v = t.value === '' ? null : clamp(parseFloat(t.value.replace(',', '.')), m.min, m.max); setM(dkey(S.day), m.id, Number.isFinite(v) ? v : null); updateGoal(m, v); }
  else if (k === 'note') { const e = entry(dkey(S.day), true); e.note = t.value.slice(0, 2000); if (!e.note) delete e.note; pruneDay(dkey(S.day)); commit(); }
  else if (k === 'motto') { S.data.profile.motto = t.value.slice(0, 60); commit(); }
  else if (k === 'pname') { S.data.profile.name = t.value.slice(0, 40); commit(); }
  else if (k === 'daygoal') { S.data.profile.dayGoal = +t.value; $('#dg-out').textContent = t.value + ' %'; commit(); }
});
app.addEventListener('input', ev => { if (ev.target.id === 'hab-search') { S.habSearch = ev.target.value; filterHabits(ev.target.value); } });
app.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.in === 'corrA' || t.dataset.in === 'corrB') { S[t.dataset.in] = t.value; rerenderKeepScroll(); }
  if (t.dataset.in === 'metric') { const m = metricById(t.dataset.id); const v = mVal(dkey(S.day), m.id); t.value = v ?? ''; }
  if (t.id === 'import-file' && t.files[0]) importFile(t.files[0]);
});
app.addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target;
  if (f.id === 'auth-form') {
    const u = $('#au-user').value.trim(), p = $('#au-pw').value, err = $('#au-err');
    err.textContent = '';
    if (u.length < 3) { err.textContent = 'Der Benutzername braucht mindestens 3 Zeichen.'; return; }
    if (p.length < 6) { err.textContent = 'Das Passwort braucht mindestens 6 Zeichen.'; return; }
    if (S.authTab === 'register' && p !== $('#au-pw2').value) { err.textContent = 'Die Passwörter stimmen nicht überein.'; return; }
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      S.user = S.authTab === 'register' ? await S.api.register(u, p) : await S.api.login(u, p);
      await loadUserData(S.authTab === 'register');
    } catch (e) { err.textContent = e.message; btn.disabled = false; }
  }
  if (f.id === 'add-habit') {
    const name = $('#nh-name').value.trim(); if (!name) return;
    const h = { id: 'c_' + uid(), name, cat: $('#nh-cat').value };
    S.data.customHabits.push(h); S.data.habits.push(h.id); commit(); rerenderKeepScroll();
  }
  if (f.id === 'add-metric') {
    const name = $('#nm-name').value.trim(), type = $('#nm-type').value, err = $('#nm-err');
    if (!name) return;
    const m = { id: 'c_' + uid(), name, type, better: $('#nm-better').value };
    const g = $('#nm-goal').value;
    if (type === 'number') {
      m.unit = $('#nm-unit').value.trim(); m.min = parseFloat($('#nm-min').value); m.max = parseFloat($('#nm-max').value); m.step = parseFloat($('#nm-step').value) || 1;
      if (!(m.max > m.min)) { err.textContent = 'Das Maximum muss größer als das Minimum sein.'; return; }
    }
    m.goal = g === '' ? null : parseFloat(g);
    if (type === 'scale' && m.goal != null) m.goal = clamp(Math.round(m.goal), 1, 5);
    if (type === 'yesno') { m.goal = m.better === 'none' ? null : (m.better === 'up' ? 1 : 0); }
    S.data.customMetrics.push(m); S.data.metrics.push(m.id); commit(); rerenderKeepScroll();
  }
  if (f.id === 'pw-form') {
    const msg = $('#pw-msg');
    try { await S.api.changePassword($('#pw-old').value, $('#pw-new').value); msg.className = 'ok'; msg.textContent = 'Passwort geändert.'; f.reset(); }
    catch (e) { msg.className = 'err'; msg.textContent = e.message; }
  }
});
async function importFile(file) {
  const msg = $('#data-msg');
  try {
    const d = JSON.parse(await file.text());
    if (!d || typeof d.entries !== 'object' || !Array.isArray(d.habits)) throw new Error('Das ist keine 1%everyday-Datei.');
    S.data = migrate(d); applyDesign(S.data.profile.design || 'notebook'); await flush(); rerenderKeepScroll(); $('#data-msg').textContent = 'Import erfolgreich.';
  } catch (e) { msg.className = 'err'; msg.textContent = 'Import fehlgeschlagen: ' + e.message; }
}
function migrate(d) {
  const base = newData(S.user?.username || '');
  d.profile = { ...base.profile, ...(d.profile || {}) };
  for (const k of ['habits', 'metrics', 'customHabits', 'customMetrics']) if (!Array.isArray(d[k])) d[k] = base[k];
  d.entries ||= {};
  return d;
}
async function loadUserData(isNew) {
  let d = await S.api.load();
  if (!d) { d = newData(S.user.username); S.welcome = true; S.data = d; await flush(); }
  S.data = migrate(d);
  applyDesign(S.data.profile.design || LS.get('ofe_design') || 'notebook');
  if (isNew) S.welcome = true;
  S.day = today();
  render();
  window.scrollTo(0, 0);
}
async function startDemo() {
  try { S.user = await S.api.login('Demo', 'demo-jelly'); }
  catch { S.user = await S.api.register('Demo', 'demo-jelly'); S.data = demoData('Demo'); await flush(); }
  S.view = 'month';
  await loadUserData(false);
}

// ---------- Start ----------
(async () => {
  S.api = await detectApi();
  S.user = await S.api.me();
  if (S.user) { try { await loadUserData(false); return; } catch { S.user = null; } }
  render();
})();
}

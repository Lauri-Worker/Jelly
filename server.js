// 1%everyday – Habit-Tracker-Server ohne Abhängigkeiten (nur Node.js >= 18)
// Start: node server.js   →   http://localhost:3000
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'docs');
const SESSION_DAYS = 30;
const MAX_BODY = 5 * 1024 * 1024;

fs.mkdirSync(path.join(DATA_DIR, 'users'), { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'db.json');

let db = { users: {}, sessions: {} };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* neue Datenbank */ }
db.users ||= {}; db.sessions ||= {};

function writeAtomic(file, text) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
const saveDb = () => writeAtomic(DB_FILE, JSON.stringify(db));
const userFile = id => path.join(DATA_DIR, 'users', id + '.json');
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function send(res, code, obj, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Anfrage zu groß'), { status: 413 })); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(Object.assign(new Error('Ungültiges JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(req, token, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
  return `jelly_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function currentUser(req) {
  const token = cookies(req).jelly_session;
  const s = token && db.sessions[token];
  if (!s) return null;
  if (s.exp < Date.now() || !db.users[s.user]) { delete db.sessions[token]; saveDb(); return null; }
  return { token, key: s.user, user: db.users[s.user] };
}

function startSession(req, key) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { user: key, exp: Date.now() + SESSION_DAYS * 864e5 };
  // abgelaufene Sitzungen aufräumen
  for (const [t, s] of Object.entries(db.sessions)) if (s.exp < Date.now()) delete db.sessions[t];
  saveDb();
  return sessionCookie(req, token, SESSION_DAYS * 86400);
}

// einfache Bremse gegen Passwort-Raten
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < 15 * 60e3);
  attempts.set(ip, list);
  return list.length >= 20;
}
const noteFailure = ip => attempts.set(ip, [...(attempts.get(ip) || []), Date.now()]);

const USER_RE = /^[a-zA-Z0-9_.\-äöüÄÖÜß]{3,32}$/;

async function api(req, res, route) {
  const ip = req.socket.remoteAddress || '';
  if (route === '/health' && req.method === 'GET') return send(res, 200, { ok: true, app: 'jelly' });

  if (route === '/register' && req.method === 'POST') {
    const { username = '', password = '' } = await readBody(req);
    const name = String(username).trim();
    if (!USER_RE.test(name)) return send(res, 400, { error: 'Benutzername: 3–32 Zeichen, nur Buchstaben, Zahlen, . _ -' });
    if (String(password).length < 6) return send(res, 400, { error: 'Das Passwort braucht mindestens 6 Zeichen.' });
    const key = name.toLowerCase();
    if (db.users[key]) return send(res, 409, { error: 'Dieser Benutzername ist schon vergeben.' });
    const salt = crypto.randomBytes(16).toString('hex');
    db.users[key] = { id: crypto.randomBytes(12).toString('hex'), name, salt, hash: hashPw(String(password), salt), created: new Date().toISOString() };
    saveDb();
    return send(res, 201, { user: { username: name } }, { 'Set-Cookie': startSession(req, key) });
  }

  if (route === '/login' && req.method === 'POST') {
    if (tooManyAttempts(ip)) return send(res, 429, { error: 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.' });
    const { username = '', password = '' } = await readBody(req);
    const key = String(username).trim().toLowerCase();
    const u = db.users[key];
    if (!u || !sameHash(hashPw(String(password), u.salt), u.hash)) {
      noteFailure(ip);
      return send(res, 401, { error: 'Benutzername oder Passwort falsch.' });
    }
    return send(res, 200, { user: { username: u.name } }, { 'Set-Cookie': startSession(req, key) });
  }

  const me = currentUser(req);
  if (route === '/me' && req.method === 'GET') return send(res, 200, { user: me ? { username: me.user.name } : null });
  if (!me) return send(res, 401, { error: 'Bitte melde dich an.' });

  if (route === '/logout' && req.method === 'POST') {
    delete db.sessions[me.token]; saveDb();
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }

  if (route === '/data' && req.method === 'GET') {
    let data = null;
    try { data = JSON.parse(fs.readFileSync(userFile(me.user.id), 'utf8')); } catch { /* noch keine Daten */ }
    return send(res, 200, { data });
  }

  if (route === '/data' && req.method === 'PUT') {
    const { data } = await readBody(req);
    if (!data || typeof data !== 'object' || typeof data.entries !== 'object') return send(res, 400, { error: 'Ungültige Daten.' });
    writeAtomic(userFile(me.user.id), JSON.stringify(data));
    return send(res, 200, { ok: true, saved: new Date().toISOString() });
  }

  if (route === '/password' && req.method === 'POST') {
    const { oldPassword = '', newPassword = '' } = await readBody(req);
    if (!sameHash(hashPw(String(oldPassword), me.user.salt), me.user.hash)) return send(res, 401, { error: 'Das aktuelle Passwort stimmt nicht.' });
    if (String(newPassword).length < 6) return send(res, 400, { error: 'Das neue Passwort braucht mindestens 6 Zeichen.' });
    me.user.salt = crypto.randomBytes(16).toString('hex');
    me.user.hash = hashPw(String(newPassword), me.user.salt);
    for (const [t, s] of Object.entries(db.sessions)) if (s.user === me.key && t !== me.token) delete db.sessions[t];
    saveDb();
    return send(res, 200, { ok: true });
  }

  if (route === '/account' && req.method === 'DELETE') {
    try { fs.unlinkSync(userFile(me.user.id)); } catch { /* keine Datei */ }
    delete db.users[me.key];
    for (const [t, s] of Object.entries(db.sessions)) if (s.user === me.key) delete db.sessions[t];
    saveDb();
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }

  return send(res, 404, { error: 'Unbekannte Anfrage.' });
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) {
      // unbekannte Pfade → App ausliefern
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(html);
      });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url.pathname.slice(4));
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serveStatic(req, res, url.pathname);
  } catch (e) {
    send(res, e.status || 500, { error: e.status ? e.message : 'Interner Serverfehler.' });
    if (!e.status) console.error(e);
  }
});

server.listen(PORT, () => console.log(`1%everyday läuft auf http://localhost:${PORT}`));

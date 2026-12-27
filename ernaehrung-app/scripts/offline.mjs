// Macht den Web-Build offline startfähig: legt einen Service Worker an, der alle Dateien der App
// vorhält. Gespeicherte Einträge liegen getrennt davon im Browserspeicher.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(dist, join(f.parentPath, f.name)).split(sep).join('/'))
  .filter((f) => !['index.html', 'sw.js', 'metadata.json'].includes(f))
  .sort();

const page = join(dist, 'index.html');
const register =
  "<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})</script>";
const html = readFileSync(page, 'utf8').replace(register, '').replace('</body>', `${register}</body>`);
writeFileSync(page, html);

const hash = createHash('sha256').update(html);
for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
const cache = `tellerruh-${hash.digest('hex').slice(0, 12)}`;
const urls = ['/', ...files.map((f) => `/${f.split('/').map(encodeURIComponent).join('/')}`)];

writeFileSync(
  join(dist, 'sw.js'),
  `const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(urls)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tellerruh-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Seiten: zuerst Netz, damit neue Versionen ankommen. Dateien haben eindeutige Namen: zuerst Speicher.
  e.respondWith(e.request.mode === 'navigate'
    ? fetch(e.request).catch(() => caches.match('/', { cacheName: CACHE }))
    : caches.match(e.request, { cacheName: CACHE }).then((hit) => hit ?? fetch(e.request)));
});
`,
);
console.log(`Offline-Paket: ${urls.length} Dateien, ${cache}`);

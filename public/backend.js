// Server-Version: spricht mit der Express-API (npm start).
export async function getOptions() {
  return (await fetch('/api/options')).json();
}
export async function aiStatus() {
  const { ai } = await getOptions();
  return { ai, keyBox: false, label: ai ? '✨ KI-Modus aktiv' : '⚙️ Offline-Modus (kein API-Schlüssel)' };
}
export async function extract(files) {
  const fd = new FormData();
  files.forEach((f) => fd.append('files', f));
  const res = await fetch('/api/extract', { method: 'POST', body: fd });
  return (await res.json()).files;
}
export async function generate(body) {
  const res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
export async function download({ deck, settings, images, logo, filename }) {
  const res = await fetch('/api/pptx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deck, settings, images, logo }) });
  if (!res.ok) throw new Error((await res.json()).error);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = filename;
  a.click();
}

import * as backend from './backend.js';

const $ = (id) => document.getElementById(id);
const state = { materials: [], images: [], subject: 'allgemein', theme: 'klassisch', deck: null, logo: null, options: null };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (c) => '#' + c;

async function init() {
  state.options = await backend.getOptions();
  const { subjects, themes } = state.options;
  $('modeRow').hidden = true;
  refreshAi();
  if (backend.saveKey) {
    $('geminiSave').onclick = async () => {
      $('geminiStatus').textContent = 'Prüfe Schlüssel …';
      try {
        const models = await backend.saveKey($('geminiKey').value.trim(), $('geminiModel').value);
        fillModels(models);
        $('geminiStatus').textContent = '✅ Schlüssel funktioniert und ist gespeichert.';
      } catch (e) { $('geminiStatus').textContent = '⚠️ ' + e.message; }
      refreshAi();
    };
    $('geminiClear').onclick = () => { backend.clearKey(); $('geminiKey').value = ''; fillModels([]); $('geminiStatus').textContent = 'Schlüssel entfernt.'; refreshAi(); };
    $('geminiModel').onchange = () => backend.setModel($('geminiModel').value);
  }
  $('date').valueAsDate = new Date();

  $('subjects').innerHTML = Object.entries(subjects).map(([k, s]) => `<button class="chip${k === state.subject ? ' on' : ''}" data-k="${k}">${s.icon} ${esc(s.name)}</button>`).join('');
  $('subjects').onclick = (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    state.subject = b.dataset.k;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
    renderPreview();
  };

  $('themes').innerHTML = Object.entries(themes).map(([k, t]) => `
    <button class="theme${k === state.theme ? ' on' : ''}" data-k="${k}">
      <div class="mini" style="background:${hex(t.bg)}">
        ${t.style === 'band' ? `<div style="position:absolute;left:0;right:0;top:0;height:22%;background:${hex(t.primary)};border-bottom:3px solid ${hex(t.accent)}"></div>` : ''}
        ${t.style === 'bar' ? `<div style="position:absolute;left:7%;top:8%;width:3%;height:16%;background:${hex(t.accent)}"></div>` : ''}
        ${t.style === 'round' ? `<div style="position:absolute;left:6%;right:6%;top:6%;height:18%;border-radius:20px;background:${hex(t.surface)}"></div>` : ''}
        <div style="position:absolute;left:12%;top:10%;font:700 13px ${t.headFont};color:${hex(t.style === 'band' ? t.onPrimary : t.style === 'bar' ? t.text : t.primary)}">Titel</div>
        <div style="position:absolute;left:12%;top:38%;right:10%">
          ${[80, 65, 72].map((w) => `<div style="height:5px;margin:7px 0;width:${w}%;border-radius:3px;background:${hex(t.muted)};opacity:.6"></div>`).join('')}
        </div>
        <div style="position:absolute;right:8%;bottom:10%;width:22%;height:18%;border-radius:4px;background:${hex(t.accent)}"></div>
      </div>
      <div class="name">${esc(t.name)}</div>
    </button>`).join('');
  $('themes').onclick = (e) => {
    const b = e.target.closest('.theme'); if (!b) return;
    state.theme = b.dataset.k;
    document.querySelectorAll('.theme').forEach((c) => c.classList.toggle('on', c === b));
    $('accentColor').value = hex(themes[state.theme].accent);
    renderPreview();
  };

  // Datei-Upload
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => uploadFiles(e.dataTransfer.files));
  $('fileInput').onchange = (e) => { uploadFiles(e.target.files); e.target.value = ''; };

  $('slideCount').oninput = () => ($('countOut').textContent = $('slideCount').value);
  $('logo').onchange = async (e) => { state.logo = e.target.files[0] ? await toDataUrl(e.target.files[0]) : null; renderPreview(); };
  ['useAccent', 'accentColor', 'aspect', 'footer', 'slideNumbers', 'showSubjectInFooter', 'author', 'school', 'date', 'grade', 'fontSize'].forEach((id) => $(id).addEventListener('input', renderPreview));
  $('genBtn').onclick = generate;
  $('dlBtn').onclick = download;
}

function refreshAi() {
  backend.aiStatus().then(({ ai, label, keyBox, key, model, models }) => {
    $('modeBadge').textContent = label;
    $('modeBadge').className = 'badge ' + (ai ? 'ai' : 'off');
    $('modeRow').hidden = !ai;
    $('aiKeyBox').hidden = !keyBox;
    if (keyBox && key && !$('geminiKey').value) $('geminiKey').value = key;
    if (keyBox && models) fillModels(models, model);
  });
}

function fillModels(models, selected) {
  $('geminiModel').innerHTML = models.length
    ? models.map((m) => `<option value="${esc(m.id)}"${m.id === selected ? ' selected' : ''}>${esc(m.label)}</option>`).join('')
    : '<option value="">– erst Schlüssel prüfen –</option>';
}

const toDataUrl = (file) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });

async function uploadFiles(files) {
  if (!files?.length) return;
  setStatus('<span class="spinner"></span>Dateien werden gelesen …');
  try {
    const out = await backend.extract([...files]);
    for (const f of out) {
      if (f.error) { state.materials.push({ name: f.name, error: f.error }); continue; }
      if (f.text?.trim()) state.materials.push({ name: f.name, text: f.text, kind: f.kind });
      else if (f.kind !== 'image') state.materials.push({ name: f.name, error: 'Kein Text gefunden (evtl. gescanntes PDF).' });
      f.images.forEach((img) => state.images.push({ ...img, from: f.name }));
    }
    setStatus('');
  } catch (e) { setStatus('Fehler beim Hochladen: ' + e.message, true); }
  renderFiles();
}

function renderFiles() {
  const rows = state.materials.map((m, i) => m.error
    ? `<li class="err">⚠️ ${esc(m.name)} – ${esc(m.error)} <button data-rm="m${i}">✕</button></li>`
    : `<li>📄 ${esc(m.name)} <span class="meta">${m.text.length.toLocaleString('de')} Zeichen</span> <button data-rm="m${i}" title="Entfernen">✕</button></li>`);
  state.images.forEach((img, i) => rows.push(`<li><img src="${img.dataUrl}" style="height:28px;border-radius:4px"> ${esc(img.name)} <span class="meta">Bild${img.from !== img.name ? ' aus ' + esc(img.from) : ''}</span> <button data-rm="i${i}" title="Entfernen">✕</button></li>`));
  $('fileList').innerHTML = rows.join('');
  $('fileList').onclick = (e) => {
    const k = e.target.dataset.rm; if (!k) return;
    (k[0] === 'm' ? state.materials : state.images).splice(+k.slice(1), 1);
    renderFiles();
  };
}

function settings() {
  const v = (id) => $(id).value.trim();
  const c = (id) => $(id).checked;
  const date = $('date').value ? new Date($('date').value).toLocaleDateString('de-DE') : '';
  return {
    subject: state.subject, theme: state.theme, grade: v('grade'),
    title: v('title'), subtitle: v('subtitle'), author: v('author'), school: v('school'), date, footer: v('footer'),
    slideCount: +$('slideCount').value, language: v('language'), detail: v('detail'), tone: v('tone'),
    aspect: v('aspect'), fontSize: v('fontSize'), accentColor: c('useAccent') ? $('accentColor').value : '',
    notes: c('notes'), slideNumbers: c('slideNumbers'), showSubjectInFooter: c('showSubjectInFooter'),
    instructions: v('instructions'), mode: c('offline') ? 'offline' : 'auto',
    include: { agenda: c('inc_agenda'), objectives: c('inc_objectives'), task: c('inc_task'), quiz: c('inc_quiz'), summary: c('inc_summary'), sources: c('inc_sources') },
  };
}

function setStatus(html, err = false) { $('status').innerHTML = html; $('status').className = err ? 'err' : ''; }

async function generate() {
  const mats = state.materials.filter((m) => !m.error);
  const pasted = $('pasteText').value.trim();
  if (pasted) mats.push({ name: 'Eingefügter Text', text: pasted });
  if (!mats.length && !state.images.length) return setStatus('Bitte zuerst Materialien hochladen oder Text einfügen.', true);
  $('genBtn').disabled = true;
  setStatus('<span class="spinner"></span>Folien werden erstellt … (mit KI kann das 1–3 Minuten dauern)');
  try {
    const data = await backend.generate({ materials: mats, images: state.images, settings: settings() });
    state.deck = data.deck;
    setStatus(`✅ ${state.deck.slides.length + 1} Folien erstellt (${data.mode === 'ki' ? 'mit KI' : 'Offline-Modus'}).`);
    $('dlBtn').disabled = false;
    $('editHint').hidden = false;
    renderPreview();
    $('s5').scrollIntoView({ behavior: 'smooth' });
  } catch (e) { setStatus('Fehler: ' + e.message, true); }
  $('genBtn').disabled = false;
}

async function download() {
  $('dlBtn').disabled = true;
  setStatus('<span class="spinner"></span>PowerPoint wird erzeugt …');
  try {
    const filename = (state.deck.title || 'Praesentation').replace(/[\\/:*?"<>|]/g, '') + '.pptx';
    await backend.download({ deck: state.deck, settings: settings(), images: state.images, logo: state.logo, filename });
    setStatus('✅ PowerPoint heruntergeladen.');
  } catch (e) { setStatus('Fehler: ' + e.message, true); }
  $('dlBtn').disabled = false;
}

// ---------- Vorschau ----------
function ed(path, text, tag = 'span', attrs = '') {
  return `<${tag} contenteditable="true" data-path="${path}" ${attrs}>${esc(text)}</${tag}>`;
}
function list(path, items, style = '') {
  return `<ul style="${style}">${(items || []).map((b, i) => ed(`${path}.${i}`, b, 'li')).join('')}</ul>`;
}

function renderPreview() {
  const deck = state.deck; if (!deck) return;
  const s = settings();
  const base = state.options.themes[s.theme];
  const t = { ...base, ...(s.accentColor ? { accent: s.accentColor.slice(1) } : {}) };
  const subj = state.options.subjects[s.subject];
  const cls = 'slide' + (s.aspect === '4:3' ? ' r43' : '');
  const fsc = { klein: 0.88, normal: 1, gross: 1.15 }[s.fontSize] || 1;
  const footer = [s.footer, s.showSubjectInFooter ? subj.name : ''].filter(Boolean).join('  ·  ');
  const logo = state.logo ? `<img class="logo" src="${state.logo}">` : '';
  const html = [];

  // Titelfolie
  const plain = t.style === 'plain';
  const onC = plain ? t.text : t.onPrimary;
  html.push(`<div class="slidewrap"><div class="${cls}" style="background:${hex(plain ? t.bg : t.primary)};color:${hex(onC)};font-family:${t.bodyFont}">
    <div class="title-slide">
      <div class="tag" style="color:${hex(plain ? t.accent : onC)}">${subj.icon} ${esc(subj.name)}${s.grade ? ' · ' + esc(s.grade) : ''}</div>
      ${ed('title', deck.title, 'h1', `style="font-family:${t.headFont};color:${hex(plain ? t.primary : onC)};font-size:${7 * fsc}cqw"`)}
      ${ed('subtitle', deck.subtitle || '', 'div', `style="font-size:${3.2 * fsc}cqw"`)}
      <div style="font-size:${2.8 * fsc}cqw;opacity:.85">${esc([s.author, s.school, s.date].filter(Boolean).join(' · '))}</div>
    </div>${logo}
    <div class="acc" style="background:${hex(t.accent)}"></div></div><div class="lbl">Folie 1 · Titel</div></div>`);

  deck.slides.forEach((d, i) => {
    const p = `slides.${i}`;
    const tools = `<div class="tools"><button data-act="up" data-i="${i}" title="Nach vorne">◀</button><button data-act="down" data-i="${i}" title="Nach hinten">▶</button><button data-act="del" data-i="${i}" title="Folie löschen">🗑</button></div>`;
    const num = s.slideNumbers ? `<div class="sn">${i + 2}</div>` : '';
    if (d.layout === 'section') {
      html.push(`<div class="slidewrap"><div class="${cls}" style="background:${hex(t.primary)};color:${hex(t.onPrimary)};font-family:${t.headFont}">${tools}
        <div class="title-slide">${ed(`${p}.title`, d.title, 'h1', `style="font-size:${6 * fsc}cqw"`)}<div style="width:12%;height:1.2cqw;background:${hex(t.accent)};margin:.5em 0"></div>${ed(`${p}.subtitle`, d.subtitle || '', 'div', 'style="font-size:3cqw"')}</div>${num}</div>
        <div class="lbl">Folie ${i + 2} · Kapitel</div></div>`);
      return;
    }
    let head = '';
    let titleColor = t.text;
    if (t.style === 'band') { head = `<div class="band" style="background:${hex(t.primary)};border-bottom:.6cqw solid ${hex(t.accent)}"></div>`; titleColor = t.onPrimary; }
    if (t.style === 'bar') head = `<div style="position:absolute;left:3.5%;top:5.5%;width:.8%;height:12%;background:${hex(t.accent)}"></div>`;
    if (t.style === 'round') { head = `<div style="position:absolute;left:4%;right:4%;top:4.5%;height:15%;border-radius:99px;background:${hex(t.surface)}"></div>`; titleColor = t.primary; }
    if (t.style === 'plain') { head = `<div style="position:absolute;left:5.5%;top:19.5%;width:14%;height:.6cqw;background:${hex(t.accent)}"></div>`; titleColor = t.primary; }
    const box = `background:${hex(t.surface)}`;
    let body = '';
    switch (d.layout) {
      case 'two_column':
        body = `<div class="cols">${['left', 'right'].map((k, j) => d[k] ? `<div class="box" style="${box}">${ed(`${p}.${k}.heading`, d[k].heading, 'h4', `style="color:${hex(j ? t.accent : t.primary)}"`)}${list(`${p}.${k}.bullets`, d[k].bullets, 'font-size:.85em')}</div>` : '<div></div>').join('')}</div>`;
        break;
      case 'definition':
        body = `<div class="box" style="${box};border-left:1cqw solid ${hex(t.accent)}">${ed(`${p}.term`, d.term || d.title, 'div', `class="big" style="color:${hex(t.primary)}"`)}${ed(`${p}.definition`, d.definition || '', 'div')}${d.example ? `<div style="margin-top:.6em;color:${hex(t.muted)};font-style:italic"><b style="color:${hex(t.accent)}">Beispiel:</b> ${ed(`${p}.example`, d.example)}</div>` : ''}</div>`;
        break;
      case 'quote':
        body = `<div style="display:flex;gap:3%;height:100%;align-items:center"><div style="font:700 14cqw Georgia;color:${hex(t.accent)};line-height:.8;align-self:flex-start">“</div><div>${ed(`${p}.quote`, d.quote || '', 'div', `style="font-size:1.4em;font-style:italic;font-family:${t.headFont}"`)}${d.author ? `<div style="text-align:right;color:${hex(t.muted)};margin-top:.5em">— ${ed(`${p}.author`, d.author)}</div>` : ''}</div></div>`;
        break;
      case 'steps': {
        const steps = d.steps?.length ? d.steps : (d.bullets || []).map((b, k) => ({ label: String(k + 1), text: b }));
        const sp = d.steps?.length ? `${p}.steps` : null;
        body = `<div class="steps">${steps.slice(0, 6).map((st, k) => `<div style="${box}"><b style="background:${hex(t.primary)};color:${hex(t.onPrimary)}">${sp ? ed(`${sp}.${k}.label`, st.label) : esc(st.label)}</b><div>${sp ? ed(`${sp}.${k}.text`, st.text) : ed(`${p}.bullets.${k}`, st.text)}</div></div>`).join('')}</div>`;
        break;
      }
      case 'quiz':
        body = (d.questions || []).map((q, k) => `<div style="margin-bottom:.7em"><b>${k + 1}. ${ed(`${p}.questions.${k}.question`, q.question)}</b>${q.options?.length ? `<div style="color:${hex(t.muted)};font-size:.85em">${q.options.map((o, j) => `${String.fromCharCode(65 + j)}) ${esc(o)}`).join(' &nbsp; ')}</div>` : ''}</div>`).join('');
        break;
      case 'task':
        body = `<div class="box" style="${box};display:flex;gap:3%"><div style="font-size:2em;color:${hex(t.accent)}">✎</div>${list(`${p}.bullets`, d.bullets)}</div>`;
        break;
      case 'image': {
        const img = state.images[d.imageIndex];
        body = `<div style="display:flex;gap:3%;height:100%">${img ? `<img class="img" style="flex:${d.bullets?.length ? 1.4 : 1}" src="${img.dataUrl}">` : '<div style="flex:1;display:grid;place-items:center;opacity:.5">(Bild fehlt)</div>'}${d.bullets?.length ? `<div style="flex:1">${list(`${p}.bullets`, d.bullets)}</div>` : ''}</div>`;
        break;
      }
      case 'agenda': case 'objectives': case 'summary':
        body = (d.bullets || []).slice(0, 7).map((b, k) => `<div style="display:flex;align-items:center;gap:2.5%;margin-bottom:.5em"><span style="flex:none;width:5.5cqw;height:5.5cqw;border-radius:50%;display:grid;place-items:center;font-size:.8em;font-weight:700;background:${hex(k % 2 ? t.accent : t.primary)};color:${hex(t.onPrimary)}">${d.layout === 'agenda' ? k + 1 : d.layout === 'objectives' ? '◎' : '✓'}</span>${ed(`${p}.bullets.${k}`, b)}</div>`).join('');
        break;
      case 'sources':
        body = list(`${p}.bullets`, d.bullets, `font-size:.75em;color:${hex(t.muted)}`);
        break;
      default:
        body = list(`${p}.bullets`, d.bullets, 'font-size:1.08em');
    }
    const layoutName = { bullets: 'Stichpunkte', two_column: 'Zwei Spalten', definition: 'Definition', quote: 'Zitat', steps: 'Ablauf', quiz: 'Quiz', task: 'Arbeitsauftrag', image: 'Bild', summary: 'Zusammenfassung', agenda: 'Agenda', objectives: 'Lernziele', sources: 'Quellen' }[d.layout] || d.layout;
    const sol = d.layout === 'quiz' && d.questions?.some((q) => q.answer) ? 'Lösungen: ' + d.questions.map((q, k) => `${k + 1}. ${q.answer}`).join('; ') : '';
    const noteText = [d.notes, sol].filter(Boolean).join('\n');
    const notes = s.notes && noteText ? `<div class="notes">🗒 ${esc(noteText)}</div>` : '';
    html.push(`<div class="slidewrap"><div class="${cls}" style="background:${hex(t.bg)};color:${hex(t.text)};font-family:${t.bodyFont}">${tools}${head}
      ${ed(`${p}.title`, d.title, 'div', `class="hd" style="color:${hex(titleColor)};font-family:${t.headFont};font-size:${4.6 * fsc}cqw${state.logo ? ';right:18%' : ''}"`)}
      <div class="bd" style="font-size:${3.1 * fsc}cqw">${body}</div>${logo}
      ${footer ? `<div class="ft">${esc(footer)}</div>` : ''}${num}</div>
      <div class="lbl">Folie ${i + 2} · ${layoutName}</div>${notes}</div>`);
  });
  $('preview').innerHTML = html.join('');
}

// Bearbeitung in der Vorschau übernehmen
document.addEventListener('focusout', (e) => {
  const path = e.target.dataset?.path; if (!path || !state.deck) return;
  const keys = path.split('.');
  let o = state.deck;
  for (const k of keys.slice(0, -1)) o = o[k];
  const val = e.target.innerText.trim();
  const last = keys.at(-1);
  if (Array.isArray(o) && !val) o.splice(+last, 1); else o[last] = val;
  if (Array.isArray(o) && !val) renderPreview();
});
document.addEventListener('keydown', (e) => {
  // Enter in einem Stichpunkt = neuer Stichpunkt
  const path = e.target.dataset?.path;
  if (e.key !== 'Enter' || !path || e.target.tagName !== 'LI') return;
  e.preventDefault();
  const keys = path.split('.');
  let o = state.deck;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[+keys.at(-1)] = e.target.innerText.trim();
  o.splice(+keys.at(-1) + 1, 0, 'Neuer Punkt');
  renderPreview();
  document.querySelector(`[data-path="${keys.slice(0, -1).join('.')}.${+keys.at(-1) + 1}"]`)?.focus();
});
$('preview').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const i = +b.dataset.i; const sl = state.deck.slides;
  if (b.dataset.act === 'del') sl.splice(i, 1);
  if (b.dataset.act === 'up' && i > 0) [sl[i - 1], sl[i]] = [sl[i], sl[i - 1]];
  if (b.dataset.act === 'down' && i < sl.length - 1) [sl[i + 1], sl[i]] = [sl[i], sl[i + 1]];
  renderPreview();
});

init();

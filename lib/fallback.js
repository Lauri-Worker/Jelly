// Offline-Modus ohne KI: baut den Foliensatz regelbasiert aus Überschriften, Absätzen und Sätzen.

const clean = (s) => s.replace(/\s+/g, ' ').trim();

function shorten(s, max = 110) {
  s = clean(s).replace(/^[-•*–\d.)]+\s+/, '');
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')) + ' …';
}

function sentences(text) {
  return clean(text).split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9„"])/).filter((s) => s.length > 15);
}

function isHeading(line) {
  const l = line.trim();
  if (/^#{1,6}\s/.test(l)) return true;
  if (/^(\d+(\.\d+)*\.?|[IVX]+\.)\s+\S/.test(l) && l.length < 70 && !/[.:;,]$/.test(l)) return true;
  return l.length > 2 && l.length < 60 && !/[.,;:!?]$/.test(l) && /^[A-ZÄÖÜ]/.test(l) && l.split(' ').length <= 8;
}

function sections(text) {
  const out = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (isHeading(line)) {
      cur = { title: line.replace(/^#+\s*/, '').replace(/^## Folie \d+:\s*/, ''), lines: [] };
      out.push(cur);
    } else {
      if (!cur) { cur = { title: 'Einführung', lines: [] }; out.push(cur); }
      cur.lines.push(line);
    }
  }
  return out.filter((s) => s.lines.length);
}

function bulletsFrom(lines, n) {
  const listItems = lines.filter((l) => /^[-•*–]|^\d+[.)]\s/.test(l));
  const src = listItems.length >= 2 ? listItems : sentences(lines.join(' '));
  return src.slice(0, n).map((s) => shorten(s));
}

const L = {
  Deutsch: { agenda: 'Überblick', obj: 'Lernziele', objPre: 'Ich kann …', sum: 'Zusammenfassung', quiz: 'Überprüfe dein Wissen', explain: 'Erkläre in eigenen Worten', task: 'Arbeitsauftrag', sources: 'Quellen', cont: '(Fortsetzung)' },
  Englisch: { agenda: 'Overview', obj: 'Learning objectives', objPre: 'I can …', sum: 'Summary', quiz: 'Check your knowledge', explain: 'Explain in your own words', task: 'Task', sources: 'Sources', cont: '(continued)' },
};

export function generateFallback({ materials, images, settings }) {
  const t = L[settings.language] || L.Deutsch;
  const perSlide = settings.detail === 'knapp' ? 3 : settings.detail === 'ausführlich' ? 6 : 4;
  const text = materials.map((m) => m.text).join('\n\n');
  let secs = sections(text);
  if (!secs.length) secs = [{ title: settings.title || 'Inhalt', lines: [text || 'Keine Textinhalte gefunden.'] }];

  const content = [];
  const target = Math.max(3, (settings.slideCount || 10) - Object.values(settings.include || {}).filter(Boolean).length);
  for (const sec of secs) {
    const all = bulletsFrom(sec.lines, 30);
    for (let i = 0; i < all.length && i < perSlide * 2; i += perSlide) {
      content.push({
        layout: 'bullets',
        title: i === 0 ? sec.title : `${sec.title} ${t.cont}`,
        bullets: all.slice(i, i + perSlide),
        notes: settings.notes ? shorten(sec.lines.join(' '), 600) : undefined,
      });
    }
  }
  const body = content.slice(0, target);
  images.forEach((img, i) => {
    if (body.length < target + images.length) body.splice(Math.min(body.length, (i + 1) * 2), 0, { layout: 'image', title: img.name.replace(/\.[^.]+$/, ''), imageIndex: i, bullets: [] });
  });

  const slides = [];
  const titles = [...new Set(body.filter((s) => s.layout === 'bullets').map((s) => s.title.replace(` ${t.cont}`, '')))];
  if (settings.include?.agenda) slides.push({ layout: 'agenda', title: t.agenda, bullets: titles.slice(0, 7) });
  if (settings.include?.objectives) slides.push({ layout: 'objectives', title: t.obj, bullets: titles.slice(0, 4).map((x) => `${t.objPre} ${x}`) });
  slides.push(...body);
  if (settings.include?.task) slides.push({ layout: 'task', title: t.task, bullets: titles.slice(0, 3).map((x) => `${t.explain}: ${x}`) });
  if (settings.include?.quiz) {
    slides.push({ layout: 'quiz', title: t.quiz, questions: titles.slice(0, 3).map((x) => ({ question: `${t.explain}: ${x}`, options: [], answer: '' })) });
  }
  if (settings.include?.summary) slides.push({ layout: 'summary', title: t.sum, bullets: secs.slice(0, 6).map((s) => shorten(sentences(s.lines.join(' '))[0] || s.lines[0], 90)) });
  if (settings.include?.sources) slides.push({ layout: 'sources', title: t.sources, bullets: materials.map((m) => m.name) });

  const h1 = text.match(/^#\s+(.+)$/m)?.[1];
  const first = h1 || secs[0]?.title;
  return { title: settings.title || first || 'Präsentation', subtitle: settings.subtitle || '', slides };
}

// Baut aus dem Foliensatz (JSON) eine echte .pptx-Datei mit dem gewählten Design.
import PptxGenJS from 'pptxgenjs';
import { THEMES, SUBJECTS } from './options.js';

const FONT_SCALE = { klein: 0.88, normal: 1, gross: 1.15 };

export async function buildPptx(deck, settings, images = [], logo = null) {
  const base = THEMES[settings.theme] || THEMES.klassisch;
  const th = { ...base, ...(settings.accentColor ? { accent: settings.accentColor.replace('#', '').toUpperCase() } : {}) };
  const subj = SUBJECTS[settings.subject] || SUBJECTS.allgemein;
  const fs = (n) => Math.round(n * (FONT_SCALE[settings.fontSize] || 1));

  const pptx = new PptxGenJS();
  const wide = settings.aspect !== '4:3';
  pptx.layout = wide ? 'LAYOUT_16x9' : 'LAYOUT_4x3';
  const W = 10;
  const H = wide ? 5.625 : 7.5;
  pptx.title = deck.title;
  pptx.author = settings.author || '';
  pptx.subject = subj.name;

  const M = 0.55; // Seitenrand
  const top = 1.3;

  function chrome(slide, title, idx) {
    slide.background = { color: th.bg };
    if (th.style === 'band') {
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 1.0, fill: { color: th.primary }, line: { color: th.primary } });
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: 1.0, w: W, h: 0.06, fill: { color: th.accent }, line: { color: th.accent } });
      slide.addText(title, { x: M, y: 0.12, w: W - 2 * M - (logo ? 0.9 : 0), h: 0.8, fontFace: th.headFont, fontSize: fs(26), bold: true, color: th.onPrimary, valign: 'middle', fit: 'shrink' });
    } else if (th.style === 'bar') {
      slide.addShape(pptx.ShapeType.rect, { x: M - 0.2, y: 0.3, w: 0.08, h: 0.7, fill: { color: th.accent }, line: { color: th.accent } });
      slide.addText(title, { x: M, y: 0.25, w: W - 2 * M - (logo ? 0.9 : 0), h: 0.8, fontFace: th.headFont, fontSize: fs(26), bold: true, color: th.text, valign: 'middle', fit: 'shrink' });
    } else if (th.style === 'round') {
      slide.addShape(pptx.ShapeType.roundRect, { x: M - 0.15, y: 0.25, w: W - 2 * M + 0.3 - (logo ? 0.9 : 0), h: 0.85, fill: { color: th.surface }, line: { color: th.surface }, rectRadius: 0.4 });
      slide.addText(title, { x: M + 0.1, y: 0.27, w: W - 2 * M - 0.2 - (logo ? 0.9 : 0), h: 0.8, fontFace: th.headFont, fontSize: fs(26), bold: true, color: th.primary, valign: 'middle', fit: 'shrink' });
    } else {
      slide.addText(title, { x: M, y: 0.25, w: W - 2 * M - (logo ? 0.9 : 0), h: 0.8, fontFace: th.headFont, fontSize: fs(28), bold: true, color: th.primary, valign: 'middle', fit: 'shrink' });
      slide.addShape(pptx.ShapeType.line, { x: M, y: 1.1, w: 1.4, h: 0, line: { color: th.accent, width: 3 } });
    }
    if (logo) slide.addImage({ data: logo, x: W - M - 0.75, y: 0.17, w: 0.75, h: 0.75, sizing: { type: 'contain', w: 0.75, h: 0.75 } });
    const footer = [settings.footer, settings.showSubjectInFooter ? `${subj.name}` : ''].filter(Boolean).join('  ·  ');
    if (footer) slide.addText(footer, { x: M, y: H - 0.42, w: W - 2.5, h: 0.3, fontFace: th.bodyFont, fontSize: fs(10), color: th.muted });
    if (settings.slideNumbers) slide.addText(String(idx), { x: W - M - 0.8, y: H - 0.42, w: 0.8, h: 0.3, fontFace: th.bodyFont, fontSize: fs(10), color: th.muted, align: 'right' });
  }

  function bulletList(slide, items, box, size = 18, color = th.text) {
    if (!items?.length) return;
    slide.addText(items.map((b) => ({ text: b, options: { bullet: { code: '25A0', indent: 18 }, breakLine: true, paraSpaceAfter: 8 } })), {
      ...box, fontFace: th.bodyFont, fontSize: fs(size), color, valign: 'top', fit: 'shrink',
    });
  }

  const bodyH = H - top - 0.6;

  // Titelfolie
  {
    const s = pptx.addSlide();
    s.background = { color: th.style === 'plain' ? th.bg : th.primary };
    const onC = th.style === 'plain' ? th.text : th.onPrimary;
    s.addShape(pptx.ShapeType.rect, { x: 0, y: H - 0.35, w: W, h: 0.35, fill: { color: th.accent }, line: { color: th.accent } });
    if (settings.showSubjectIcon !== false) s.addText(`${subj.icon}  ${subj.name}${settings.grade ? ' · ' + settings.grade : ''}`, { x: M, y: 0.5, w: W - 2 * M, h: 0.4, fontFace: th.bodyFont, fontSize: fs(14), color: th.style === 'plain' ? th.accent : onC, bold: true });
    s.addText(deck.title, { x: M, y: H * 0.3, w: W - 2 * M, h: 1.4, fontFace: th.headFont, fontSize: fs(40), bold: true, color: th.style === 'plain' ? th.primary : onC, valign: 'bottom', fit: 'shrink' });
    const sub = [deck.subtitle, [settings.author, settings.school, settings.date].filter(Boolean).join(' · ')].filter(Boolean);
    if (sub.length) s.addText(sub.join('\n'), { x: M, y: H * 0.3 + 1.5, w: W - 2 * M, h: 1.0, fontFace: th.bodyFont, fontSize: fs(18), color: onC, valign: 'top' });
    if (logo) s.addImage({ data: logo, x: W - M - 1.2, y: 0.4, w: 1.2, h: 1.2, sizing: { type: 'contain', w: 1.2, h: 1.2 } });
    if (deck.titleNotes) s.addNotes(deck.titleNotes);
  }

  deck.slides.forEach((d, i) => {
    const s = pptx.addSlide();
    const idx = i + 2;
    if (d.layout === 'section') {
      s.background = { color: th.primary };
      s.addText(d.title, { x: M, y: H / 2 - 0.8, w: W - 2 * M, h: 1.2, fontFace: th.headFont, fontSize: fs(36), bold: true, color: th.onPrimary, fit: 'shrink' });
      if (d.subtitle) s.addText(d.subtitle, { x: M, y: H / 2 + 0.45, w: W - 2 * M, h: 0.6, fontFace: th.bodyFont, fontSize: fs(18), color: th.onPrimary });
      s.addShape(pptx.ShapeType.rect, { x: M, y: H / 2 + 0.35, w: 1.2, h: 0.06, fill: { color: th.accent }, line: { color: th.accent } });
      if (settings.slideNumbers) s.addText(String(idx), { x: W - M - 0.8, y: H - 0.42, w: 0.8, h: 0.3, fontSize: fs(10), color: th.onPrimary, align: 'right' });
    } else {
      chrome(s, d.title, idx);
      renderBody(s, d);
    }
    if (d.notes && settings.notes) s.addNotes(d.notes);
  });

  function card(s, x, y, w, h, fillColor = th.surface) {
    s.addShape(th.style === 'round' ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, { x, y, w, h, fill: { color: fillColor }, line: { color: fillColor }, rectRadius: 0.15 });
  }

  function renderBody(s, d) {
    const x = M;
    const w = W - 2 * M;
    switch (d.layout) {
      case 'two_column': {
        const cw = (w - 0.3) / 2;
        [d.left, d.right].forEach((col, k) => {
          if (!col) return;
          const cx = x + k * (cw + 0.3);
          card(s, cx, top, cw, bodyH);
          s.addText(col.heading, { x: cx + 0.2, y: top + 0.1, w: cw - 0.4, h: 0.5, fontFace: th.headFont, fontSize: fs(18), bold: true, color: k ? th.accent : th.primary, fit: 'shrink' });
          bulletList(s, col.bullets, { x: cx + 0.2, y: top + 0.65, w: cw - 0.4, h: bodyH - 0.75 }, 15);
        });
        break;
      }
      case 'definition': {
        card(s, x, top, w, bodyH);
        s.addShape(pptx.ShapeType.rect, { x, y: top, w: 0.1, h: bodyH, fill: { color: th.accent }, line: { color: th.accent } });
        s.addText(d.term || d.title, { x: x + 0.35, y: top + 0.15, w: w - 0.6, h: 0.6, fontFace: th.headFont, fontSize: fs(24), bold: true, color: th.primary, fit: 'shrink' });
        s.addText(d.definition || (d.bullets || []).join(' '), { x: x + 0.35, y: top + 0.8, w: w - 0.6, h: bodyH * 0.5, fontFace: th.bodyFont, fontSize: fs(18), color: th.text, valign: 'top', fit: 'shrink' });
        if (d.example) s.addText([{ text: 'Beispiel: ', options: { bold: true, color: th.accent } }, { text: d.example }], { x: x + 0.35, y: top + 0.8 + bodyH * 0.5, w: w - 0.6, h: bodyH * 0.5 - 0.9, fontFace: th.bodyFont, fontSize: fs(15), color: th.muted, valign: 'top', fit: 'shrink', italic: true });
        break;
      }
      case 'quote': {
        s.addText('“', { x, y: top - 0.2, w: 1, h: 1.2, fontFace: 'Georgia', fontSize: 90, color: th.accent });
        s.addText(d.quote || (d.bullets || []).join(' '), { x: x + 0.8, y: top + 0.2, w: w - 1.2, h: bodyH - 1.0, fontFace: th.headFont, fontSize: fs(24), italic: true, color: th.text, valign: 'middle', fit: 'shrink' });
        if (d.author) s.addText(`— ${d.author}`, { x: x + 0.8, y: top + bodyH - 0.75, w: w - 1.2, h: 0.5, fontFace: th.bodyFont, fontSize: fs(16), color: th.muted, align: 'right' });
        break;
      }
      case 'steps': {
        const steps = (d.steps?.length ? d.steps : (d.bullets || []).map((b, k) => ({ label: String(k + 1), text: b }))).slice(0, 6);
        const n = Math.max(steps.length, 1);
        const gap = 0.15;
        const sw = (w - gap * (n - 1)) / n;
        s.addShape(pptx.ShapeType.line, { x, y: top + 0.45, w, h: 0, line: { color: th.accent, width: 2 } });
        steps.forEach((st, k) => {
          const sx = x + k * (sw + gap);
          s.addShape(pptx.ShapeType.ellipse, { x: sx + sw / 2 - 0.4, y: top + 0.05, w: 0.8, h: 0.8, fill: { color: th.primary }, line: { color: th.bg, width: 2 } });
          s.addText(st.label, { x: sx + sw / 2 - 0.4, y: top + 0.05, w: 0.8, h: 0.8, fontFace: th.headFont, fontSize: fs(st.label.length > 3 ? 10 : 16), bold: true, color: th.onPrimary, align: 'center', valign: 'middle', fit: 'shrink' });
          card(s, sx, top + 1.0, sw, bodyH - 1.0);
          s.addText(st.text, { x: sx + 0.08, y: top + 1.08, w: sw - 0.16, h: bodyH - 1.16, fontFace: th.bodyFont, fontSize: fs(n > 4 ? 12 : 14), color: th.text, valign: 'top', align: 'center', fit: 'shrink' });
        });
        break;
      }
      case 'quiz': {
        const qs = (d.questions || []).slice(0, 4);
        const qh = bodyH / Math.max(qs.length, 1);
        qs.forEach((q, k) => {
          const runs = [{ text: `${k + 1}. ${q.question}`, options: { bold: true, color: th.text, breakLine: true } }];
          if (q.options?.length) runs.push({ text: q.options.map((o, j) => `${String.fromCharCode(65 + j)}) ${o}`).join('     '), options: { color: th.muted, fontSize: fs(14) } });
          s.addText(runs, { x, y: top + k * qh, w, h: qh - 0.08, fontFace: th.bodyFont, fontSize: fs(16), valign: 'top', fit: 'shrink' });
        });
        const sol = qs.filter((q) => q.answer).map((q, k) => `${k + 1}. ${q.answer}`).join('\n');
        if (sol) s.addNotes(`Lösungen:\n${sol}${d.notes ? '\n\n' + d.notes : ''}`);
        break;
      }
      case 'task': {
        card(s, x, top, w, bodyH);
        s.addText('✎', { x: x + 0.2, y: top + 0.1, w: 0.6, h: 0.6, fontSize: fs(28), color: th.accent });
        bulletList(s, d.bullets, { x: x + 0.85, y: top + 0.15, w: w - 1.1, h: bodyH - 0.3 }, 18);
        break;
      }
      case 'image': {
        const img = images[d.imageIndex ?? -1];
        const hasText = d.bullets?.length;
        const iw = hasText ? w * 0.58 : w;
        if (img) s.addImage({ data: img.dataUrl, x, y: top, w: iw, h: bodyH, sizing: { type: 'contain', w: iw, h: bodyH } });
        if (hasText) bulletList(s, d.bullets, { x: x + iw + 0.25, y: top, w: w - iw - 0.25, h: bodyH }, 16);
        break;
      }
      case 'summary':
      case 'objectives':
      case 'agenda': {
        const items = (d.bullets || []).slice(0, 7);
        const rh = Math.min(0.62, bodyH / Math.max(items.length, 1));
        items.forEach((b, k) => {
          const y = top + k * rh;
          const mark = d.layout === 'agenda' ? String(k + 1) : d.layout === 'objectives' ? '◎' : '✓';
          s.addShape(pptx.ShapeType.ellipse, { x, y: y + 0.06, w: rh - 0.14, h: rh - 0.14, fill: { color: k % 2 ? th.accent : th.primary }, line: { color: th.bg } });
          s.addText(mark, { x, y: y + 0.06, w: rh - 0.14, h: rh - 0.14, fontSize: fs(13), bold: true, color: th.onPrimary, align: 'center', valign: 'middle' });
          s.addText(b, { x: x + rh + 0.05, y, w: w - rh - 0.05, h: rh, fontFace: th.bodyFont, fontSize: fs(17), color: th.text, valign: 'middle' });
        });
        break;
      }
      case 'sources':
        bulletList(s, d.bullets, { x, y: top, w, h: bodyH }, 13, th.muted);
        break;
      default:
        bulletList(s, d.bullets, { x, y: top, w, h: bodyH }, 20);
    }
  }

  return pptx.write({ outputType: 'nodebuffer' });
}

// Baut aus dem Foliensatz (JSON) eine echte .pptx-Datei mit dem gewählten Design.
import { THEMES, SUBJECTS } from './options.js';

// Relative Leuchtdichte / Kontrast nach WCAG, um unlesbare Farbkombinationen zu vermeiden.
function lum(hex) {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function readable(fg, bg) {
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05) >= 3;
}

const FONT_SCALE = { klein: 0.88, normal: 1, gross: 1.15 };

export async function buildPptx(deck, settings, images = [], logo = null, { PptxGenJS, outputType = 'nodebuffer' } = {}) {
  const base = THEMES[settings.theme] || THEMES.klassisch;
  const th = { ...base, ...(settings.accentColor ? { accent: settings.accentColor.replace('#', '').toUpperCase() } : {}) };
  const subj = SUBJECTS[settings.subject] || SUBJECTS.allgemein;
  th.strong = readable(th.primary, th.surface) && readable(th.primary, th.bg) ? th.primary : th.accent;
  th.onAccent = [th.onPrimary, th.bg, th.text, '111111', 'FFFFFF'].find((c) => readable(c, th.accent));
  const fs = (n) => Math.round(n * (FONT_SCALE[settings.fontSize] || 1));

  const pptx = new PptxGenJS();
  const wide = settings.aspect !== '4:3';
  pptx.layout = wide ? 'LAYOUT_16x9' : 'LAYOUT_4x3';
  const W = 10;
  const H = wide ? 5.625 : 7.5;
  pptx.title = deck.title;
  pptx.author = settings.author || '';
  pptx.subject = subj.name;
  pptx.company = 'Erstellt mit Presentle';

  const M = 0.55; // Seitenrand
  const top = 1.3;

  const NEW_STYLES = ['glow', 'frame', 'geo', 'notebook', 'split', 'magazine'];
  const SH = () => pptx.ShapeType;
  const rect = (s, x, y, w, h, color, transparency = 0) => s.addShape(SH().rect, { x, y, w, h, fill: { color, transparency }, line: { type: 'none' } });
  const oval = (s, x, y, w, h, color, transparency = 0) => s.addShape(SH().ellipse, { x, y, w, h, fill: { color, transparency }, line: { type: 'none' } });
  const hline = (s, x, y, w, color, width = 1, transparency = 0) => s.addShape(SH().line, { x, y, w, h: 0, line: { color, width, transparency } });
  const vline = (s, x, y, h, color, width = 1, transparency = 0) => s.addShape(SH().line, { x, y, w: 0, h, line: { color, width, transparency } });

  // Verzierungen je Design-Stil. kind: 'content' | 'title' | 'section'
  function decorate(s, kind) {
    switch (th.style) {
      case 'glow': // LED-Leisten mit weichem Leuchten, wie indirekte Beleuchtung
        rect(s, 0, 0, W, 0.32, th.accent, 88);
        hline(s, 0, 0.07, W, th.accent, 2);
        rect(s, 0, 0, 0.42, H, th.accent, 90);
        vline(s, 0.16, 0, H, th.accent, 1.5, 10);
        if (kind !== 'content') {
          oval(s, W * 0.55, -H * 0.35, W * 0.75, W * 0.75, th.primary, 55);
          oval(s, W * 0.68, H * 0.15, W * 0.4, W * 0.4, th.primary, 70);
          rect(s, 0, H - 0.45, W, 0.45, th.accent, 90);
          hline(s, 0, H - 0.12, W, th.accent, 2);
        } else {
          rect(s, 0, H - 0.3, W, 0.3, th.primary, 60);
        }
        break;
      case 'frame': // edler Doppelrahmen
        s.addShape(SH().rect, { x: 0.18, y: 0.18, w: W - 0.36, h: H - 0.36, fill: { type: 'none' }, line: { color: th.accent, width: 1.25 } });
        s.addShape(SH().rect, { x: 0.25, y: 0.25, w: W - 0.5, h: H - 0.5, fill: { type: 'none' }, line: { color: th.accent, width: 0.5, transparency: 40 } });
        if (kind !== 'content') {
          s.addShape(SH().diamond, { x: W / 2 - 0.12, y: 0.06, w: 0.24, h: 0.24, fill: { color: th.primary }, line: { color: th.accent, width: 1 } });
          s.addShape(SH().diamond, { x: W / 2 - 0.12, y: H - 0.3, w: 0.24, h: 0.24, fill: { color: th.primary }, line: { color: th.accent, width: 1 } });
        }
        break;
      case 'geo': // große, transparente Kreise und Formen
        oval(s, W - 2.4, -1.3, 3.6, 3.6, th.primary, kind === 'content' ? 90 : 75);
        oval(s, W - 1.1, kind === 'content' ? 0.5 : 1.4, 1.5, 1.5, th.accent, kind === 'content' ? 82 : 60);
        s.addShape(SH().triangle, { x: -0.5, y: H - 1.3, w: 2.2, h: 1.6, fill: { color: th.accent, transparency: kind === 'content' ? 85 : 65 }, line: { type: 'none' }, rotate: 12 });
        break;
      case 'notebook': // liniertes Papier mit roter Randlinie
        for (let y = 1.3; y < H - 0.25; y += 0.34) hline(s, 0, y, W, th.primary, 0.5, 82);
        vline(s, 0.38, 0, H, th.accent, 1.25, 25);
        for (let k = 0; k < 4; k++) oval(s, 0.1, H * (0.15 + k * 0.23), 0.14, 0.14, th.muted, 70);
        break;
      case 'split': // farbiger Seitenstreifen
        rect(s, 0, 0, kind === 'content' ? 0.26 : W * 0.5, H, th.primary);
        rect(s, kind === 'content' ? 0.26 : W * 0.5, 0, 0.07, H, th.accent);
        if (kind !== 'content') {
          oval(s, W * 0.5 - 1.2, H - 1.6, 2.4, 2.4, th.accent, 70);
          oval(s, W - 1.6, 0.4, 1.1, 1.1, th.surface);
          oval(s, W - 1.1, 1.2, 0.6, 0.6, th.accent, 40);
        }
        break;
      case 'magazine': // Zeitschriften-Look mit Linien
        hline(s, 0.55, 0.22, W - 1.1, th.primary, 2.5);
        hline(s, 0.55, 0.28, W - 1.1, th.primary, 0.75);
        if (kind !== 'content') rect(s, 0.55, H - 0.9, 1.6, 0.18, th.accent);
        break;
    }
  }

  function chrome(slide, title, idx) {
    slide.background = { color: th.bg };
    const tw = W - 2 * M - (logo ? 0.9 : 0);
    if (NEW_STYLES.includes(th.style)) {
      decorate(slide, 'content');
      const mag = th.style === 'magazine';
      const tx = th.style === 'split' ? M + 0.05 : M;
      slide.addText(mag ? title.toUpperCase() : title, {
        x: tx, y: mag ? 0.35 : 0.3, w: tw - (mag ? 1.0 : 0), h: 0.8, fontFace: th.headFont, fontSize: fs(mag ? 24 : 26), bold: true,
        color: th.style === 'glow' ? th.text : th.strong, valign: 'middle', fit: 'shrink', charSpacing: mag ? 2 : 0,
      });
      if (th.style === 'glow') rect(slide, tx, 1.1, 0.9, 0.05, th.accent);
      if (th.style === 'frame' || th.style === 'notebook' || th.style === 'split' || th.style === 'geo') rect(slide, tx, 1.1, 0.6, 0.05, th.accent);
      if (mag) {
        hline(slide, M, 1.18, W - 2 * M, th.primary, 0.75);
        slide.addText(String(idx).padStart(2, '0'), { x: W - M - 1.0, y: 0.35, w: 1.0, h: 0.8, fontFace: th.headFont, fontSize: fs(34), bold: true, color: th.accent, align: 'right', valign: 'middle' });
      }
    } else if (th.style === 'band') {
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
    const meta = [settings.author, settings.school, settings.date].filter(Boolean).join(' · ');
    const tag = `${subj.icon}  ${subj.name}${settings.grade ? ' · ' + settings.grade : ''}`;
    if (NEW_STYLES.includes(th.style)) {
      s.background = { color: th.bg };
      decorate(s, 'title');
      const split = th.style === 'split';
      const mag = th.style === 'magazine';
      const centered = th.style === 'frame';
      const tx = split ? M : centered ? 0.8 : M + (th.style === 'notebook' ? 0.1 : 0);
      const tw = split ? W * 0.5 - 2 * M + 0.2 : centered ? W - 1.6 : W * (mag ? 0.85 : 0.62);
      const onPanel = split ? th.onPrimary : th.style === 'glow' ? th.text : th.strong;
      if (settings.showSubjectIcon !== false) s.addText(tag, { x: tx, y: split ? 0.5 : 0.55, w: tw, h: 0.4, fontFace: th.bodyFont, fontSize: fs(13), bold: true, color: split ? th.onPrimary : th.accent, align: centered ? 'center' : 'left', charSpacing: 1 });
      s.addText(mag ? deck.title.toUpperCase() : deck.title, { x: tx, y: H * 0.24, w: tw, h: H * 0.38, fontFace: th.headFont, fontSize: fs(mag ? 44 : split ? 32 : 38), bold: true, color: onPanel, valign: 'bottom', align: centered ? 'center' : 'left', fit: 'shrink', charSpacing: mag ? 1 : 0 });
      const lineY = H * 0.24 + H * 0.38 + 0.12;
      if (!mag) rect(s, centered ? W / 2 - 0.5 : tx, lineY, 1.0, 0.06, th.accent);
      const sub = [deck.subtitle, meta].filter(Boolean).join('\n');
      if (sub) s.addText(sub, { x: tx, y: lineY + 0.15, w: tw, h: 1.0, fontFace: th.bodyFont, fontSize: fs(16), color: split ? th.onPrimary : th.style === 'glow' ? th.muted : th.text, valign: 'top', align: centered ? 'center' : 'left' });
      if (logo) s.addImage({ data: logo, x: W - M - 1.2, y: split ? H - 1.7 : 0.45, w: 1.2, h: 1.2, sizing: { type: 'contain', w: 1.2, h: 1.2 } });
    } else {
      s.background = { color: th.style === 'plain' ? th.bg : th.primary };
      const onC = th.style === 'plain' ? th.text : th.onPrimary;
      s.addShape(pptx.ShapeType.rect, { x: 0, y: H - 0.35, w: W, h: 0.35, fill: { color: th.accent }, line: { color: th.accent } });
      if (settings.showSubjectIcon !== false) s.addText(tag, { x: M, y: 0.5, w: W - 2 * M, h: 0.4, fontFace: th.bodyFont, fontSize: fs(14), color: th.style === 'plain' ? th.accent : onC, bold: true });
      s.addText(deck.title, { x: M, y: H * 0.3, w: W - 2 * M, h: 1.4, fontFace: th.headFont, fontSize: fs(40), bold: true, color: th.style === 'plain' ? th.primary : onC, valign: 'bottom', fit: 'shrink' });
      const sub = [deck.subtitle, meta].filter(Boolean);
      if (sub.length) s.addText(sub.join('\n'), { x: M, y: H * 0.3 + 1.5, w: W - 2 * M, h: 1.0, fontFace: th.bodyFont, fontSize: fs(18), color: onC, valign: 'top' });
      if (logo) s.addImage({ data: logo, x: W - M - 1.2, y: 0.4, w: 1.2, h: 1.2, sizing: { type: 'contain', w: 1.2, h: 1.2 } });
    }
    if (deck.titleNotes) s.addNotes(deck.titleNotes);
  }

  deck.slides.forEach((d, i) => {
    const s = pptx.addSlide();
    const idx = i + 2;
    if (d.layout === 'section' && NEW_STYLES.includes(th.style)) {
      s.background = { color: th.bg };
      decorate(s, 'section');
      const split = th.style === 'split';
      const tx = split ? M : M + 0.2;
      const tw = split ? W * 0.5 - 2 * M + 0.2 : W * 0.6;
      s.addText(String(idx).padStart(2, '0'), { x: tx, y: H * 0.2, w: tw, h: 0.9, fontFace: th.headFont, fontSize: fs(44), bold: true, color: th.accent });
      s.addText(d.title, { x: tx, y: H * 0.2 + 0.9, w: tw, h: 1.3, fontFace: th.headFont, fontSize: fs(32), bold: true, color: split ? th.onPrimary : th.style === 'glow' ? th.text : th.strong, valign: 'top', fit: 'shrink' });
      if (d.subtitle) s.addText(d.subtitle, { x: tx, y: H * 0.2 + 2.3, w: tw, h: 0.8, fontFace: th.bodyFont, fontSize: fs(16), color: split ? th.onPrimary : th.muted });
    } else if (d.layout === 'section') {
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
          s.addText(col.heading, { x: cx + 0.2, y: top + 0.1, w: cw - 0.4, h: 0.5, fontFace: th.headFont, fontSize: fs(18), bold: true, color: k ? th.accent : th.strong, fit: 'shrink' });
          bulletList(s, col.bullets, { x: cx + 0.2, y: top + 0.65, w: cw - 0.4, h: bodyH - 0.75 }, 15);
        });
        break;
      }
      case 'definition': {
        card(s, x, top, w, bodyH);
        s.addShape(pptx.ShapeType.rect, { x, y: top, w: 0.1, h: bodyH, fill: { color: th.accent }, line: { color: th.accent } });
        s.addText(d.term || d.title, { x: x + 0.35, y: top + 0.15, w: w - 0.6, h: 0.6, fontFace: th.headFont, fontSize: fs(24), bold: true, color: th.strong, fit: 'shrink' });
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
          s.addText(mark, { x, y: y + 0.06, w: rh - 0.14, h: rh - 0.14, fontSize: fs(13), bold: true, color: k % 2 ? th.onAccent : th.onPrimary, align: 'center', valign: 'middle' });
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

  return pptx.write({ outputType });
}

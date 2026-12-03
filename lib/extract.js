// Liest hochgeladene Materialien aus: Text aus PDF, Word, PowerPoint, Text/Markdown; Bilder werden mitgegeben.
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { PDFParse } from 'pdf-parse';

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

function ext(name) {
  return (name.split('.').pop() || '').toLowerCase();
}

function decodeXml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

async function fromPptx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slides = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  const parts = [];
  for (const [i, f] of slides.entries()) {
    const xml = await zip.file(f).async('string');
    const paras = xml.split('</a:p>').map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join('')).filter((t) => t.trim());
    if (paras.length) parts.push(`## Folie ${i + 1}: ${paras[0]}\n${paras.slice(1).join('\n')}`);
  }
  const images = [];
  for (const f of Object.keys(zip.files).filter((f) => f.startsWith('ppt/media/'))) {
    const type = IMAGE_TYPES[ext(f)];
    if (!type) continue;
    const data = await zip.file(f).async('base64');
    if (data.length > 30) images.push({ name: f.split('/').pop(), dataUrl: `data:${type};base64,${data}` });
  }
  return { text: parts.join('\n\n'), images };
}

export async function extractFile(file) {
  const e = ext(file.originalname);
  const name = file.originalname;
  if (IMAGE_TYPES[e]) {
    return { name, kind: 'image', text: '', images: [{ name, dataUrl: `data:${IMAGE_TYPES[e]};base64,${file.buffer.toString('base64')}` }] };
  }
  if (e === 'pdf') {
    const parser = new PDFParse({ data: new Uint8Array(file.buffer) });
    try {
      const r = await parser.getText();
      return { name, kind: 'pdf', text: r.text || '', images: [] };
    } finally {
      await parser.destroy?.();
    }
  }
  if (e === 'docx') {
    const r = await mammoth.extractRawText({ buffer: file.buffer });
    return { name, kind: 'docx', text: r.value, images: [] };
  }
  if (e === 'pptx') {
    const r = await fromPptx(file.buffer);
    return { name, kind: 'pptx', ...r };
  }
  if (['txt', 'md', 'markdown', 'csv', 'html', 'htm', 'rtf', 'json'].includes(e)) {
    let text = file.buffer.toString('utf8');
    if (e === 'html' || e === 'htm') text = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
    return { name, kind: 'text', text, images: [] };
  }
  throw new Error(`Dateityp .${e} wird nicht unterstützt (${name}). Erlaubt: PDF, DOCX, PPTX, TXT, MD, HTML, Bilder.`);
}

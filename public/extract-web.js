// Browser-Version der Materialauswertung (pdf.js, mammoth, JSZip werden per CDN geladen).
const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const ext = (n) => (n.split('.').pop() || '').toLowerCase();
const toDataUrl = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
const decodeXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

async function pdfText(buf) {
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    let line = '', out = [], lastY = null;
    for (const it of c.items) {
      const y = it.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line); line = ''; }
      line += it.str; lastY = y;
      if (it.hasEOL) { out.push(line); line = ''; lastY = null; }
    }
    out.push(line);
    pages.push(out.join('\n'));
  }
  return pages.join('\n\n');
}

async function pptxContent(buf) {
  const zip = await window.JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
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
    const b64 = await zip.file(f).async('base64');
    if (b64.length > 30) images.push({ name: f.split('/').pop(), dataUrl: `data:${type};base64,${b64}` });
  }
  return { text: parts.join('\n\n'), images };
}

export async function extractFiles(files) {
  const out = [];
  for (const file of files) {
    const name = file.name, e = ext(name);
    try {
      if (IMAGE_TYPES[e]) out.push({ name, kind: 'image', text: '', images: [{ name, dataUrl: await toDataUrl(file) }] });
      else if (e === 'pdf') out.push({ name, kind: 'pdf', text: await pdfText(await file.arrayBuffer()), images: [] });
      else if (e === 'docx') out.push({ name, kind: 'docx', text: (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value, images: [] });
      else if (e === 'pptx') out.push({ name, kind: 'pptx', ...(await pptxContent(await file.arrayBuffer())) });
      else if (['txt', 'md', 'markdown', 'csv', 'html', 'htm', 'json'].includes(e)) {
        let text = await file.text();
        if (e === 'html' || e === 'htm') text = new DOMParser().parseFromString(text, 'text/html').body.innerText;
        out.push({ name, kind: 'text', text, images: [] });
      } else throw new Error(`Dateityp .${e} wird nicht unterstützt. Erlaubt: PDF, DOCX, PPTX, TXT, MD, HTML, Bilder.`);
    } catch (err) {
      out.push({ name, error: err.message || String(err) });
    }
  }
  return out;
}

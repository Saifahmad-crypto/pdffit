import './site';
import JSZip from 'jszip';

const fileEl = document.getElementById('ep-file') as HTMLInputElement;
const titleEl = document.getElementById('ep-title') as HTMLInputElement;
const statusEl = document.getElementById('ep-status') as HTMLElement;
const dlBtn = document.getElementById('ep-dl') as HTMLButtonElement;

let pdfFile: File | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  pdfFile = f;
  if (!titleEl.value.trim()) titleEl.value = f.name.replace(/\.pdf$/i, '');
  dlBtn.disabled = false;
  statusEl.textContent = `Ready to convert ${f.name}.`;
});

dlBtn.addEventListener('click', async () => {
  if (!pdfFile) return;
  dlBtn.disabled = true;
  statusEl.textContent = 'Extracting text & building EPUB...';

  const pdfjsLib = await import('pdfjs-dist');
  const { default: pdfjsWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

  const pdf = await pdfjsLib.getDocument({ data: await pdfFile.arrayBuffer() }).promise;
  let chaptersHtml = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const text = content.items.map((it) => ('str' in it ? it.str : '')).join(' ').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    chaptersHtml += `<section><h2>Page ${p}</h2><p>${text}</p></section>\n`;
  }

  const title = (titleEl.value.trim() || 'PDFFit E-Book').replace(/[<&>]/g, '');
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">pdffit-${Date.now()}</dc:identifier><dc:title>${title}</dc:title><dc:language>en</dc:language></metadata><manifest><item id="c1" href="book.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`);
  zip.file('OEBPS/book.xhtml', `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1>${chaptersHtml}</body></html>`);

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'book'}.epub`;
  a.click();
  URL.revokeObjectURL(a.href);

  statusEl.textContent = `Downloaded EPUB (${pdf.numPages} pages).`;
  dlBtn.disabled = false;
});

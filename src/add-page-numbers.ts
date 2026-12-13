import './site';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { parsePageRange } from './page-range';

const fileInput = document.getElementById('pn-file') as HTMLInputElement;
const posSelect = document.getElementById('pn-pos') as HTMLSelectElement;
const fmtSelect = document.getElementById('pn-fmt') as HTMLSelectElement;
const startInput = document.getElementById('pn-start') as HTMLInputElement;
const rangeInput = document.getElementById('pn-range') as HTMLInputElement;
const runBtn = document.getElementById('pn-btn') as HTMLButtonElement;
const statusEl = document.getElementById('pn-status') as HTMLElement;
const resultEl = document.getElementById('pn-result') as HTMLElement;
const dlBtn = document.getElementById('pn-dl') as HTMLButtonElement;
const printBtn = document.getElementById('pn-print') as HTMLButtonElement;
const waBtn = document.getElementById('pn-wa') as HTMLButtonElement;

let currentFile: File | null = null;
let outBytes: Uint8Array | null = null;

fileInput?.addEventListener('change', () => {
  currentFile = fileInput.files?.[0] ?? null;
  runBtn.disabled = !currentFile;
  resultEl.classList.add('hidden');
  statusEl.textContent = currentFile ? `${currentFile.name} ready` : '';
});

runBtn?.addEventListener('click', async () => {
  if (!currentFile) return;
  runBtn.disabled = true;
  statusEl.textContent = 'Adding page numbers…';
  try {
    const doc = await PDFDocument.load(await currentFile.arrayBuffer(), { ignoreEncryption: true });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const total = doc.getPageCount();
    const rawRange = rangeInput.value.trim();
    const pages = rawRange ? parsePageRange(rawRange, total) : Array.from({ length: total }, (_, i) => i + 1);
    if (!pages || !pages.length) {
      statusEl.textContent = 'Invalid page range.';
      return;
    }

    const startNum = Math.max(1, Number(startInput.value) || 1);
    const pos = posSelect.value;
    const fmt = fmtSelect.value;

    pages.forEach((pageNum, idx) => {
      const page = doc.getPage(pageNum - 1);
      const { width, height } = page.getSize();
      const n = startNum + idx;
      const text = fmt === 'page-of' ? `Page ${n} of ${total}` : fmt === 'slash' ? `${n} / ${total}` : `${n}`;
      const size = 10.5;
      const tw = font.widthOfTextAtSize(text, size);
      const margin = 28;
      const y = pos.startsWith('top') ? height - margin : margin - 6;
      const x = pos.endsWith('left') ? margin : pos.endsWith('right') ? width - tw - margin : (width - tw) / 2;
      page.drawText(text, { x, y, size, font, color: rgb(0.2, 0.2, 0.2) });
    });

    outBytes = new Uint8Array(await doc.save());
    statusEl.textContent = `Numbered ${pages.length} page(s).`;
    resultEl.classList.remove('hidden');
  } catch {
    statusEl.textContent = 'Could not process this PDF.';
  } finally {
    runBtn.disabled = false;
  }
});

dlBtn?.addEventListener('click', () => {
  if (!outBytes || !currentFile) return;
  const blob = new Blob([outBytes as BlobPart], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = currentFile.name.replace(/\.pdf$/i, '') + '-numbered.pdf';
  a.click();
});

printBtn?.addEventListener('click', () => {
  if (!outBytes) return;
  const url = URL.createObjectURL(new Blob([outBytes as BlobPart], { type: 'application/pdf' }));
  const w = window.open(url, '_blank');
  w?.addEventListener('load', () => w.print());
});

waBtn?.addEventListener('click', async () => {
  const text = 'Added page numbers privately in my browser with PDFFit — https://pdffit.vercel.app/add-page-numbers';
  if (navigator.share) {
    try {
      await navigator.share({ title: 'PDFFit — Add Page Numbers', text, url: 'https://pdffit.vercel.app/add-page-numbers' });
      return;
    } catch {}
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

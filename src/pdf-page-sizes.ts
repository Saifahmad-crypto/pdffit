import './site';

const fileEl = document.getElementById('ps-file') as HTMLInputElement;
const outEl = document.getElementById('ps-out') as HTMLElement;

function detectPaper(w: number, h: number): string {
  const min = Math.min(w, h);
  const max = Math.max(w, h);
  if (Math.abs(min - 595) <= 8 && Math.abs(max - 842) <= 8) return 'A4';
  if (Math.abs(min - 612) <= 8 && Math.abs(max - 792) <= 8) return 'Letter';
  if (Math.abs(min - 612) <= 8 && Math.abs(max - 1008) <= 8) return 'Legal';
  if (Math.abs(min - 842) <= 8 && Math.abs(max - 1191) <= 8) return 'A3';
  return 'Custom';
}

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.load(await f.arrayBuffer());
  const pages = doc.getPages();
  const lines = pages.map((p, i) => {
    const { width, height } = p.getSize();
    const w = Math.round(width);
    const h = Math.round(height);
    const orient = w > h ? 'Landscape' : 'Portrait';
    return `Page ${i + 1}: ${w} × ${h} pt · ${detectPaper(w, h)} (${orient})`;
  });
  outEl.textContent = lines.join('\n');
  outEl.classList.remove('hidden');
});

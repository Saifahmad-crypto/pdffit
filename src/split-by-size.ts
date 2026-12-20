import './site';
import JSZip from 'jszip';

const fileEl = document.getElementById('sbs-file') as HTMLInputElement;
const mbEl = document.getElementById('sbs-mb') as HTMLInputElement;
const statusEl = document.getElementById('sbs-status') as HTMLElement;
const dlBtn = document.getElementById('sbs-dl') as HTMLButtonElement;

let pdfFile: File | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  pdfFile = f;
  dlBtn.disabled = false;
  statusEl.textContent = `Loaded ${f.name} (${(f.size / (1024 * 1024)).toFixed(2)} MB).`;
});

dlBtn.addEventListener('click', async () => {
  if (!pdfFile) return;
  dlBtn.disabled = true;
  statusEl.textContent = 'Splitting PDF by size...';

  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const src = await PDFDocument.load(await pdfFile.arrayBuffer());
  const maxBytes = Math.max(256 * 1024, (Number(mbEl.value) || 2) * 1024 * 1024);
  const total = src.getPageCount();
  const zip = new JSZip();

  let partIdx = 1;
  let curDoc = await PDFDocument.create();
  for (let i = 0; i < total; i++) {
    const [copied] = await curDoc.copyPages(src, [i]);
    curDoc.addPage(copied);
    const bytes = await curDoc.save();
    if (bytes.length > maxBytes && curDoc.getPageCount() > 1) {
      curDoc.removePage(curDoc.getPageCount() - 1);
      const partBytes = await curDoc.save();
      zip.file(`part-${partIdx++}.pdf`, partBytes);
      curDoc = await PDFDocument.create();
      const [reCopied] = await curDoc.copyPages(src, [i]);
      curDoc.addPage(reCopied);
    }
  }
  if (curDoc.getPageCount() > 0) {
    zip.file(`part-${partIdx}.pdf`, await curDoc.save());
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${pdfFile.name.replace(/\.pdf$/i, '')}-split.zip`;
  a.click();
  URL.revokeObjectURL(a.href);

  statusEl.textContent = `Done! Split into ${partIdx} part(s) and downloaded ZIP.`;
  dlBtn.disabled = false;
});

import './site';

const fileEl = document.getElementById('pl-file') as HTMLInputElement;
const romanEl = document.getElementById('pl-roman') as HTMLInputElement;
const statusEl = document.getElementById('pl-status') as HTMLElement;
const dlBtn = document.getElementById('pl-dl') as HTMLButtonElement;

let pdfFile: File | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  pdfFile = f;
  dlBtn.disabled = false;
  statusEl.textContent = `Loaded ${f.name}.`;
});

dlBtn.addEventListener('click', async () => {
  if (!pdfFile) return;
  const { PDFDocument, PDFName, PDFNumber, PDFArray } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.load(await pdfFile.arrayBuffer());
  const ctx = doc.context;
  const romanCount = Math.max(0, Number(romanEl.value) || 0);
  const nums = PDFArray.withContext(ctx);

  if (romanCount > 0) {
    nums.push(PDFNumber.of(0));
    nums.push(ctx.obj({ S: PDFName.of('r') }));
    if (romanCount < doc.getPageCount()) {
      nums.push(PDFNumber.of(romanCount));
      nums.push(ctx.obj({ S: PDFName.of('D') }));
    }
  } else {
    nums.push(PDFNumber.of(0));
    nums.push(ctx.obj({ S: PDFName.of('D') }));
  }

  doc.catalog.set(PDFName.of('PageLabels'), ctx.obj({ Nums: nums }));
  const bytes = await doc.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }));
  a.download = `${pdfFile.name.replace(/\.pdf$/i, '')}-labeled.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);
  statusEl.textContent = 'Applied page labels and downloaded PDF.';
});

import './site';

const fileEl = document.getElementById('ac-file') as HTMLInputElement;
const keepEl = document.getElementById('ac-keep') as HTMLSelectElement;
const statusEl = document.getElementById('ac-status') as HTMLElement;
const dlBtn = document.getElementById('ac-dl') as HTMLButtonElement;

let fileBytes: ArrayBuffer | null = null;

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  fileBytes = await f.arrayBuffer();
  dlBtn.disabled = false;
  statusEl.textContent = `Loaded ${f.name}. Choose crop height and click Download.`;
});

dlBtn.addEventListener('click', async () => {
  if (!fileBytes) return;
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const src = await PDFDocument.load(fileBytes);
  const out = await PDFDocument.create();
  const [page] = await out.copyPages(src, [0]);
  const { width, height } = page.getSize();
  const ratio = Number(keepEl.value) || 0.5;
  const newH = height * ratio;
  page.setCropBox(0, height - newH, width, newH);
  page.setMediaBox(0, height - newH, width, newH);
  out.addPage(page);

  const bytes = await out.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }));
  a.download = 'admit-card-cropped.pdf';
  a.click();
  URL.revokeObjectURL(a.href);
  statusEl.textContent = 'Downloaded admit-card-cropped.pdf.';
});

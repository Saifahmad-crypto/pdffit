import './site';

const fileEl = document.getElementById('ac-file') as HTMLInputElement;
const keepEl = document.getElementById('ac-keep') as HTMLSelectElement;
const statusEl = document.getElementById('ac-status') as HTMLElement;
const dlBtn = document.getElementById('ac-dl') as HTMLButtonElement;

let fileBytes: ArrayBuffer | null = null;
const previewCanvas = document.getElementById('ac-preview') as HTMLCanvasElement | null;

async function renderPreview() {
  if (!fileBytes || !previewCanvas) return;
  const pdfjsLib = await import('pdfjs-dist');
  const { default: pdfjsWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
  const pdf = await pdfjsLib.getDocument({ data: fileBytes.slice(0) }).promise;
  const page = await pdf.getPage(1);
  const vp = page.getViewport({ scale: 0.6 });
  previewCanvas.width = vp.width;
  previewCanvas.height = vp.height;
  const ctx = previewCanvas.getContext('2d')!;
  await page.render({ canvasContext: ctx, viewport: vp, canvas: previewCanvas }).promise;
  const ratio = Number(keepEl.value) || 0.5;
  const cutY = vp.height * ratio;
  ctx.strokeStyle = '#e03e2d';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, cutY);
  ctx.lineTo(vp.width, cutY);
  ctx.stroke();
  previewCanvas.classList.remove('hidden');
}

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  fileBytes = await f.arrayBuffer();
  dlBtn.disabled = false;
  statusEl.textContent = `Loaded ${f.name}. Choose crop height and click Download.`;
  void renderPreview();
});

keepEl.addEventListener('change', () => void renderPreview());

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

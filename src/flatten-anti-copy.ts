import './site';

const fileEl = document.getElementById('fac-file') as HTMLInputElement;
const statusEl = document.getElementById('fac-status') as HTMLElement;
const dlBtn = document.getElementById('fac-dl') as HTMLButtonElement;

let pdfFile: File | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  pdfFile = f;
  dlBtn.disabled = false;
  statusEl.textContent = `Ready to flatten ${f.name}.`;
});

dlBtn.addEventListener('click', async () => {
  if (!pdfFile) return;
  dlBtn.disabled = true;
  statusEl.textContent = 'Flattening pages to non-selectable images...';

  const pdfjsLib = await import('pdfjs-dist');
  const { default: pdfjsWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
  const { PDFDocument } = await import('@cantoo/pdf-lib');

  const src = await pdfjsLib.getDocument({ data: await pdfFile.arrayBuffer() }).promise;
  const out = await PDFDocument.create();

  const progEl = document.getElementById('fac-prog') as HTMLProgressElement | null;
  if (progEl) { progEl.classList.remove('hidden'); progEl.value = 0; }

  for (let p = 1; p <= src.numPages; p++) {
    const pct = Math.round((p / src.numPages) * 100);
    if (progEl) progEl.value = pct;
    statusEl.textContent = `Rendering page ${p}/${src.numPages} (${pct}%)...`;
    const page = await src.getPage(p);
    const vp = page.getViewport({ scale: 1.8 });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp, canvas }).promise;

    const jpgBlob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.88));
    const jpgImg = await out.embedJpg(await jpgBlob.arrayBuffer());
    const outPage = out.addPage([vp.width, vp.height]);
    outPage.drawImage(jpgImg, { x: 0, y: 0, width: vp.width, height: vp.height });
  }

  const bytes = await out.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }));
  a.download = `${pdfFile.name.replace(/\.pdf$/i, '')}-anticopy.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);

  statusEl.textContent = `Done! Flattened ${src.numPages} page(s).`;
  dlBtn.disabled = false;
});

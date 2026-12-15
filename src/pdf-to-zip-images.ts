import './site';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const fileInput = document.getElementById('pzi-file') as HTMLInputElement;
const fmtSelect = document.getElementById('pzi-fmt') as HTMLSelectElement;
const statusEl = document.getElementById('pzi-status') as HTMLElement;
const resultEl = document.getElementById('pzi-result') as HTMLElement;
const gridEl = document.getElementById('pzi-grid') as HTMLElement;
const allBtn = document.getElementById('pzi-all') as HTMLButtonElement;
const noneBtn = document.getElementById('pzi-none') as HTMLButtonElement;
const dlBtn = document.getElementById('pzi-dl') as HTMLButtonElement;

interface RenderedPage {
  pageNum: number;
  canvas: HTMLCanvasElement;
  checkbox: HTMLInputElement;
}

let renderedPages: RenderedPage[] = [];
let baseName = 'pages';

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  baseName = file.name.replace(/\.pdf$/i, '') || 'pages';
  statusEl.textContent = 'Rendering PDF pages locally...';
  resultEl.classList.add('hidden');
  gridEl.innerHTML = '';
  renderedPages = [];

  try {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = vp.width;
      canvas.height = vp.height;
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

      const card = document.createElement('label');
      card.style.cssText = 'display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--line);border-radius:10px;background:var(--surface-soft);cursor:pointer;';

      const img = document.createElement('img');
      img.src = canvas.toDataURL('image/jpeg', 0.75);
      img.alt = `Page ${p}`;
      img.style.cssText = 'width:100%;height:auto;border-radius:6px;display:block;';

      const row = document.createElement('span');
      row.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      const lbl = document.createElement('span');
      lbl.textContent = `Page ${p}`;
      row.append(cb, lbl);

      card.append(img, row);
      gridEl.appendChild(card);
      renderedPages.push({ pageNum: p, canvas, checkbox: cb });
    }

    statusEl.textContent = `Rendered ${pdf.numPages} page(s). Select pages and download ZIP.`;
    resultEl.classList.remove('hidden');
  } catch {
    statusEl.textContent = 'Failed to render PDF. Ensure the file is a valid, unencrypted PDF.';
  }
});

allBtn.addEventListener('click', () => {
  renderedPages.forEach((p) => { p.checkbox.checked = true; });
});

noneBtn.addEventListener('click', () => {
  renderedPages.forEach((p) => { p.checkbox.checked = false; });
});

dlBtn.addEventListener('click', async () => {
  const selected = renderedPages.filter((p) => p.checkbox.checked);
  if (!selected.length) {
    statusEl.textContent = 'Select at least one page.';
    return;
  }

  const fmt = fmtSelect.value === 'jpeg' ? 'jpeg' : 'png';
  const ext = fmt === 'jpeg' ? 'jpg' : 'png';
  const mime = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';

  dlBtn.disabled = true;
  statusEl.textContent = `Packaging ${selected.length} ${ext.toUpperCase()} image(s) into ZIP...`;

  const zip = new JSZip();
  for (const item of selected) {
    const blob = await new Promise<Blob>((resolve) => {
      item.canvas.toBlob((b) => resolve(b!), mime, 0.92);
    });
    zip.file(`${baseName}-page-${item.pageNum}.${ext}`, await blob.arrayBuffer());
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zipBlob);
  a.download = `${baseName}-images.zip`;
  a.click();
  URL.revokeObjectURL(a.href);

  statusEl.textContent = `Downloaded ${baseName}-images.zip (${selected.length} image(s)).`;
  dlBtn.disabled = false;
});

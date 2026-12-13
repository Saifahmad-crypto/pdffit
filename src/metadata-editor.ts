import './site';
import { PDFDocument } from '@cantoo/pdf-lib';

const fileInput = document.getElementById('meta-file') as HTMLInputElement;
const fieldsBox = document.getElementById('meta-fields') as HTMLElement;
const titleInput = document.getElementById('meta-title') as HTMLInputElement;
const authorInput = document.getElementById('meta-author') as HTMLInputElement;
const subjectInput = document.getElementById('meta-subject') as HTMLInputElement;
const keywordsInput = document.getElementById('meta-keywords') as HTMLInputElement;
const saveBtn = document.getElementById('meta-save') as HTMLButtonElement;
const stripBtn = document.getElementById('meta-strip') as HTMLButtonElement;
const statusEl = document.getElementById('meta-status') as HTMLElement;
const resultEl = document.getElementById('meta-result') as HTMLElement;
const dlBtn = document.getElementById('meta-dl') as HTMLButtonElement;
const printBtn = document.getElementById('meta-print') as HTMLButtonElement;
const waBtn = document.getElementById('meta-wa') as HTMLButtonElement;

let currentFile: File | null = null;
let outBlob: Blob | null = null;
let outName = 'cleaned';

fileInput?.addEventListener('change', async () => {
  currentFile = fileInput.files?.[0] ?? null;
  resultEl.classList.add('hidden');
  if (!currentFile) return;

  const isPdf = currentFile.type === 'application/pdf' || /\.pdf$/i.test(currentFile.name);
  saveBtn.disabled = false;
  stripBtn.disabled = false;

  if (isPdf) {
    fieldsBox.classList.remove('hidden');
    const doc = await PDFDocument.load(await currentFile.arrayBuffer(), { ignoreEncryption: true });
    titleInput.value = doc.getTitle() ?? '';
    authorInput.value = doc.getAuthor() ?? '';
    subjectInput.value = doc.getSubject() ?? '';
    keywordsInput.value = doc.getKeywords() ?? '';
    statusEl.textContent = `Loaded PDF metadata (${doc.getPageCount()} pages).`;
  } else {
    fieldsBox.classList.add('hidden');
    statusEl.textContent = `Image loaded (${currentFile.name}). Click "Remove All Metadata" to strip EXIF/GPS tags.`;
  }
});

async function processFile(stripAll: boolean) {
  if (!currentFile) return;
  const isPdf = currentFile.type === 'application/pdf' || /\.pdf$/i.test(currentFile.name);
  if (isPdf) {
    const doc = await PDFDocument.load(await currentFile.arrayBuffer(), { ignoreEncryption: true });
    if (stripAll) {
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setCreator('');
      doc.setProducer('');
    } else {
      doc.setTitle(titleInput.value);
      doc.setAuthor(authorInput.value);
      doc.setSubject(subjectInput.value);
      doc.setKeywords(keywordsInput.value.split(',').map((s) => s.trim()).filter(Boolean));
    }
    const bytes = new Uint8Array(await doc.save());
    outBlob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
    outName = currentFile.name.replace(/\.pdf$/i, '') + (stripAll ? '-clean.pdf' : '-meta.pdf');
  } else {
    const bmp = await createImageBitmap(currentFile);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext('2d')?.drawImage(bmp, 0, 0);
    bmp.close();
    const mime = currentFile.type === 'image/png' ? 'image/png' : 'image/jpeg';
    outBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mime, 0.94));
    outName = currentFile.name.replace(/\.[^.]+$/, '') + (mime === 'image/png' ? '-clean.png' : '-clean.jpg');
  }
  statusEl.textContent = stripAll ? 'All metadata stripped.' : 'Metadata updated.';
  resultEl.classList.remove('hidden');
}

saveBtn?.addEventListener('click', () => void processFile(false));
stripBtn?.addEventListener('click', () => void processFile(true));

dlBtn?.addEventListener('click', () => {
  if (!outBlob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(outBlob);
  a.download = outName;
  a.click();
});

printBtn?.addEventListener('click', () => {
  if (!outBlob) return;
  const url = URL.createObjectURL(outBlob);
  const w = window.open(url, '_blank');
  w?.addEventListener('load', () => w.print());
});

waBtn?.addEventListener('click', async () => {
  const text = 'Viewed & cleaned file metadata locally with PDFFit — https://pdffit.vercel.app/metadata-editor';
  if (navigator.share) {
    try {
      await navigator.share({ title: 'PDFFit — Metadata Editor', text, url: 'https://pdffit.vercel.app/metadata-editor' });
      return;
    } catch {}
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

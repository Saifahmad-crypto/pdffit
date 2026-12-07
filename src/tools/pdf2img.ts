import { $, ICONS, iconButton, validatePdfFile, getPdfjs, pdfErrorKey, setupDrop, hideToolError, showToolError, setStatus, downloadBlob } from './shared';
import { t } from '../i18n';

export function setupPdfToImages() {
interface PdfImagePart {
  name: string;
  blob: Blob;
  url: string;
}

let pdfImageFile: File | null = null;
let pdfImageBytes: Uint8Array | null = null;
let pdfImagePageCount = 0;
let pdfImageParts: PdfImagePart[] = [];

const pdf2imgFileEl = $('pdf2img-file');
const pdf2imgFileName = $('pdf2img-file-name');
const pdf2imgFilePages = $('pdf2img-file-pages');
const pdf2imgBtn = $<HTMLButtonElement>('pdf2img-btn');
const pdf2imgResults = $('pdf2img-results');
const pdf2imgResultsInfo = $('pdf2img-results-info');
const pdf2imgList = $('pdf2img-list');
const pdf2imgFormat = $<HTMLSelectElement>('pdf2img-format');
const pdf2imgDpi = $<HTMLSelectElement>('pdf2img-dpi');

function clearPdfImageParts() {
  pdfImageParts.forEach((part) => URL.revokeObjectURL(part.url));
  pdfImageParts = [];
  pdf2imgList.replaceChildren();
  pdf2imgResults.classList.add('hidden');
  pdf2imgResultsInfo.textContent = '';
}

function clearPdfImageFile() {
  pdfImageFile = null;
  pdfImageBytes = null;
  pdfImagePageCount = 0;
  pdf2imgFileEl.classList.add('hidden');
  pdf2imgBtn.disabled = true;
  clearPdfImageParts();
  hideToolError('pdf2img-error');
}

async function loadPdfImageFile(file: File) {
  hideToolError('pdf2img-error');
  const invalid = validatePdfFile(file);
  if (invalid) {
    showToolError('pdf2img-error', invalid);
    return;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    pdfImagePageCount = doc.numPages;
  } catch (error) {
    showToolError('pdf2img-error', t(pdfErrorKey(error)));
    return;
  } finally {
    void task.destroy();
  }
  pdfImageFile = file;
  pdfImageBytes = bytes;
  pdf2imgFileName.textContent = file.name;
  pdf2imgFilePages.textContent = `${pdfImagePageCount} page${pdfImagePageCount === 1 ? '' : 's'}`;
  pdf2imgFileEl.classList.remove('hidden');
  pdf2imgBtn.disabled = false;
  clearPdfImageParts();
}

function renderPdfImageParts() {
  pdf2imgList.replaceChildren();
  for (const part of pdfImageParts) {
    const card = document.createElement('figure');
    card.className = 'image-card';
    const image = document.createElement('img');
    image.src = part.url;
    image.alt = part.name;
    image.loading = 'lazy';
    const caption = document.createElement('figcaption');
    const name = document.createElement('span');
    name.className = 'image-name';
    name.textContent = part.name;
    name.title = part.name;
    const download = iconButton(ICONS.download, 'Download');
    download.addEventListener('click', () => downloadBlob(part.blob, part.name));
    caption.append(name, download);
    card.append(image, caption);
    pdf2imgList.append(card);
  }
  pdf2imgResultsInfo.textContent = `${pdfImageParts.length} image${pdfImageParts.length === 1 ? '' : 's'} ready`;
  pdf2imgResults.classList.remove('hidden');
}

async function exportPdfImages() {
  if (!pdfImageBytes || !pdfImageFile) return;
  hideToolError('pdf2img-error');
  clearPdfImageParts();
  pdf2imgBtn.disabled = true;
  const dpi = Number(pdf2imgDpi.value) || 150;
  const isPng = pdf2imgFormat.value === 'png';
  const mime = isPng ? 'image/png' : 'image/jpeg';
  const extension = isPng ? 'png' : 'jpg';
  const base = pdfImageFile.name.replace(/\.pdf$/i, '');
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: pdfImageBytes.slice() });
  try {
    const doc = await task.promise;
    const total = doc.numPages;
    for (let index = 1; index <= total; index++) {
      setStatus('pdf2img-status', `Rendering ${index}/${total}…`);
      const page = await doc.getPage(index);
      const viewport = page.getViewport({ scale: dpi / 72 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Canvas is unavailable');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      page.cleanup();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, 0.92),
      );
      if (blob) {
        pdfImageParts.push({
          name: `${base}-page-${index}.${extension}`,
          blob,
          url: URL.createObjectURL(blob),
        });
        renderPdfImageParts();
      }
      canvas.width = 1;
      canvas.height = 1;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    setStatus('pdf2img-status', '');
  } catch {
    showToolError('pdf2img-error', 'Could not render this PDF. It may be encrypted or damaged.');
  } finally {
    void task.destroy();
    pdf2imgBtn.disabled = false;
  }
}

async function zipPdfImages() {
  if (!pdfImageParts.length || !pdfImageFile) return;
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  pdfImageParts.forEach((part) => zip.file(part.name, part.blob));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  downloadBlob(blob, `${pdfImageFile.name.replace(/\.pdf$/i, '')}-images.zip`);
}

setupDrop($('pdf2img-drop'), $<HTMLInputElement>('pdf2img-input'), (files) =>
  void loadPdfImageFile(files[0]),
);
$('pdf2img-clear').addEventListener('click', clearPdfImageFile);
pdf2imgBtn.addEventListener('click', () => void exportPdfImages());
$('pdf2img-zip').addEventListener('click', () => void zipPdfImages());
}

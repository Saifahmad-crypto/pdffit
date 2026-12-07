import { $, ICONS, iconButton, formatBytes, setupDrop, hideToolError, showToolError, setStatus, getPdfLib, downloadBlob, attachToolChain } from './shared';

export function setupImagesToPdf() {
interface ImageItem {
  id: number;
  file: File;
  url: string;
}

let imageItems: ImageItem[] = [];
let imageNextId = 1;
let imagePdfOriginal: Uint8Array | null = null;
let imagePdfBytes: Uint8Array | null = null;
let imageTargetBytes = 512000;

const imgpdfList = $('imgpdf-list');
const imgpdfBtn = $<HTMLButtonElement>('imgpdf-btn');
const imgpdfResult = $('imgpdf-result');
const imgpdfResultInfo = $('imgpdf-result-info');
const imgpdfCompress = $('imgpdf-compress');
const imgpdfCompressNote = $('imgpdf-compress-note');
const imgpdfPageSize = $<HTMLSelectElement>('imgpdf-page-size');
const imgpdfMargin = $<HTMLInputElement>('imgpdf-margin');

function resetImagePdfResult() {
  imagePdfOriginal = null;
  imagePdfBytes = null;
  imgpdfResult.classList.add('hidden');
  imgpdfCompress.classList.add('hidden');
  imgpdfCompressNote.textContent = '';
  imgpdfResultInfo.textContent = '';
}

function moveImage(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= imageItems.length) return;
  [imageItems[index], imageItems[target]] = [imageItems[target], imageItems[index]];
  resetImagePdfResult();
  renderImageList();
}

function renderImageList() {
  imgpdfList.replaceChildren();
  imageItems.forEach((item, index) => {
    const row = document.createElement('li');
    row.className = 'merge-item';
    row.draggable = true;
    row.dataset.index = String(index);

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.innerHTML = ICONS.drag;

    const thumb = document.createElement('img');
    thumb.className = 'image-thumb';
    thumb.src = item.url;
    thumb.alt = '';

    const name = document.createElement('span');
    name.className = 'merge-name';
    name.textContent = item.file.name;
    name.title = item.file.name;

    const size = document.createElement('span');
    size.className = 'merge-size';
    size.textContent = formatBytes(item.file.size);

    const up = iconButton(ICONS.up, 'Move up');
    up.disabled = index === 0;
    up.addEventListener('click', () => moveImage(index, -1));
    const down = iconButton(ICONS.down, 'Move down');
    down.disabled = index === imageItems.length - 1;
    down.addEventListener('click', () => moveImage(index, 1));
    const remove = iconButton(ICONS.remove, 'Remove');
    remove.addEventListener('click', () => {
      URL.revokeObjectURL(item.url);
      imageItems.splice(index, 1);
      resetImagePdfResult();
      renderImageList();
    });

    row.append(handle, thumb, name, size, up, down, remove);
    imgpdfList.append(row);
  });
  imgpdfBtn.disabled = imageItems.length === 0;
}

function addImages(files: File[]) {
  hideToolError('imgpdf-error');
  for (const file of files) {
    const isImage =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      /\.(jpe?g|png)$/i.test(file.name);
    if (!isImage || file.size === 0) {
      showToolError('imgpdf-error', `${file.name} is not a JPG or PNG image and was skipped.`);
      continue;
    }
    imageItems.push({ id: imageNextId++, file, url: URL.createObjectURL(file) });
  }
  resetImagePdfResult();
  renderImageList();
}

async function createImagePdf() {
  if (!imageItems.length) return;
  hideToolError('imgpdf-error');
  resetImagePdfResult();
  imgpdfBtn.disabled = true;
  setStatus('imgpdf-status', 'Building PDF…');
  try {
    const { PDFDocument } = await getPdfLib();
    const doc = await PDFDocument.create();
    const marginPt = Math.max(0, Number(imgpdfMargin.value) || 0) * (72 / 25.4);
    for (const item of imageItems) {
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      const isPng = item.file.type === 'image/png' || /\.png$/i.test(item.file.name);
      const image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      const imageWidth = image.width;
      const imageHeight = image.height;
      let pageWidth = imageWidth + marginPt * 2;
      let pageHeight = imageHeight + marginPt * 2;
      if (imgpdfPageSize.value === 'a4') {
        const landscape = imageWidth > imageHeight;
        pageWidth = landscape ? 841.89 : 595.28;
        pageHeight = landscape ? 595.28 : 841.89;
      }
      const page = doc.addPage([pageWidth, pageHeight]);
      const contentWidth = Math.max(1, pageWidth - marginPt * 2);
      const contentHeight = Math.max(1, pageHeight - marginPt * 2);
      const scale = Math.min(contentWidth / imageWidth, contentHeight / imageHeight);
      const drawWidth = imageWidth * scale;
      const drawHeight = imageHeight * scale;
      page.drawImage(image, {
        x: (pageWidth - drawWidth) / 2,
        y: (pageHeight - drawHeight) / 2,
        width: drawWidth,
        height: drawHeight,
      });
    }
    const bytes = await doc.save();
    imagePdfOriginal = bytes;
    imagePdfBytes = bytes;
    imgpdfResultInfo.textContent = `${formatBytes(bytes.length)} · ${imageItems.length} page${imageItems.length === 1 ? '' : 's'}`;
    imgpdfResult.classList.remove('hidden');
    imgpdfCompress.classList.remove('hidden');
    attachToolChain(
      imgpdfResult,
      [
        { id: 'compress', label: 'Compress PDF' },
        { id: 'pages', label: 'Page Manager' },
        { id: 'protect', label: 'Protect' },
      ],
      () => (imagePdfBytes ? { bytes: imagePdfBytes, name: 'pdffit-images.pdf' } : null),
    );
  } catch {
    showToolError('imgpdf-error', 'Could not build a PDF from these images. Use JPG or PNG files.');
  } finally {
    setStatus('imgpdf-status', '');
    imgpdfBtn.disabled = !imageItems.length;
  }
}

async function compressImagePdf() {
  if (!imagePdfOriginal || !imagePdfBytes) return;
  const button = $<HTMLButtonElement>('imgpdf-compress-btn');
  button.disabled = true;
  setStatus('imgpdf-compress-status', 'Compressing…');
  imgpdfCompressNote.textContent = '';
  try {
    const { compressPdf } = await import('../compressor');
    const result = await compressPdf({ bytes: imagePdfOriginal, targetBytes: imageTargetBytes });
    imagePdfBytes = result.bytes;
    const before = formatBytes(imagePdfOriginal.length);
    const after = formatBytes(result.bytes.length);
    imgpdfResultInfo.textContent = `${before} → ${after} · ${imageItems.length} pages`;
    let note = result.reachedTarget
      ? `Compressed to ${after}.`
      : `Could not reach ${formatBytes(imageTargetBytes)}. Smallest version: ${after}.`;
    if (result.mode === 'raster') {
      note += ` Pages were re-rendered at ${result.dpi} DPI; text is no longer selectable.`;
    } else if (result.mode === 'lossless') {
      note += ' Structure was optimized; text is preserved.';
    } else if (result.mode === 'none') {
      note = 'This PDF already fits the target.';
    }
    imgpdfCompressNote.textContent = note;
  } catch {
    showToolError('imgpdf-error', 'Compression failed for this PDF.');
  } finally {
    button.disabled = false;
    setStatus('imgpdf-compress-status', '');
  }
}

setupDrop($('imgpdf-drop'), $<HTMLInputElement>('imgpdf-input'), addImages);
imgpdfBtn.addEventListener('click', () => void createImagePdf());
$('imgpdf-compress-btn').addEventListener('click', () => void compressImagePdf());
$('imgpdf-download').addEventListener('click', () => {
  if (!imagePdfBytes) return;
  downloadBlob(new Blob([imagePdfBytes as BlobPart], { type: 'application/pdf' }), 'pdffit-images.pdf');
});
$('imgpdf-chips').addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip || chip.disabled) return;
  $('imgpdf-chips').querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
  chip.classList.add('active');
  imageTargetBytes = Number(chip.dataset.target);
});

// Drag to reorder the image list.
let imageDragIndex: number | null = null;
imgpdfList.addEventListener('dragstart', (event) => {
  const row = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
  if (!row) return;
  imageDragIndex = Number(row.dataset.index);
  row.classList.add('dragging');
  event.dataTransfer?.setData('text/plain', String(imageDragIndex));
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
});
imgpdfList.addEventListener('dragend', () => {
  imageDragIndex = null;
  imgpdfList
    .querySelectorAll('.dragging, .drag-over')
    .forEach((node) => node.classList.remove('dragging', 'drag-over'));
});
imgpdfList.addEventListener('dragover', (event) => {
  const row = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
  if (!row) return;
  event.preventDefault();
  if (imageDragIndex !== null && Number(row.dataset.index) !== imageDragIndex) {
    row.classList.add('drag-over');
  }
});
imgpdfList.addEventListener('dragleave', (event) => {
  (event.target as HTMLElement).closest<HTMLElement>('[data-index]')?.classList.remove('drag-over');
});
imgpdfList.addEventListener('drop', (event) => {
  event.preventDefault();
  const row = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
  if (!row || imageDragIndex === null) return;
  const target = Number(row.dataset.index);
  if (target === imageDragIndex) return;
  const [moved] = imageItems.splice(imageDragIndex, 1);
  imageItems.splice(target, 0, moved);
  imageDragIndex = null;
  resetImagePdfResult();
  renderImageList();
});
}

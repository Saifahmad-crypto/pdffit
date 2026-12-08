import { $, ICONS, iconButton, formatBytes, setupDrop, hideToolError, showToolError, setStatus, downloadBlob } from './shared';
import { onLanguageChange, t } from '../i18n';
import { IMAGE_EXAM_PRESETS, findImageExamPreset, type ImageExamPreset } from '../exam-presets';
import { takeHandoffFile } from '../handoff';

export function setupImageCompressor() {
interface ImageCompressItem {
  id: number;
  file: File;
  originalUrl: string;
  status: 'queued' | 'working' | 'done' | 'warn' | 'error';
  resultBlob: Blob | null;
  resultUrl: string | null;
  resultWidth: number;
  resultHeight: number;
  sourceWidth: number;
  sourceHeight: number;
  format: 'jpg' | 'webp' | 'png';
  hasTransparency: boolean;
  refs: {
    row: HTMLElement;
    thumb: HTMLImageElement;
    size: HTMLElement;
    status: HTMLElement;
    download: HTMLButtonElement;
  } | null;
}

interface ImageCompressResult {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
  reached: boolean;
}

let imageCompressItems: ImageCompressItem[] = [];
let imageCompressNextId = 1;
let imageCompressTarget = 102400;
let imageCompressSelected: number | null = null;
let activeExamPreset: ImageExamPreset | null = null;

const imgcList = $('imgc-list');
const imgcBtn = $<HTMLButtonElement>('imgc-btn');
const imgcResults = $('imgc-results');
const imgcResultsInfo = $('imgc-results-info');
const imgcChips = $('imgc-chips');
const imgcCustom = $('imgc-custom');
const imgcCustomSize = $<HTMLInputElement>('imgc-custom-size');
const imgcZip = $<HTMLButtonElement>('imgc-zip');
const imgcPreview = $('imgc-preview');
const imgcOriginal = $<HTMLImageElement>('imgc-original');
const imgcOriginalMeta = $('imgc-original-meta');
const imgcCompressed = $<HTMLImageElement>('imgc-compressed');
const imgcCompressedMeta = $('imgc-compressed-meta');
const imgcBa = document.getElementById('imgc-ba');
const imgcBaFrame = document.getElementById('imgc-ba-frame');
const imgcBaBefore = document.getElementById('imgc-ba-before') as HTMLImageElement | null;
const imgcBaAfterImg = document.getElementById('imgc-ba-after-img') as HTMLImageElement | null;
const imgcBaRange = document.getElementById('imgc-ba-range') as HTMLInputElement | null;
const imgcTransparencyNote = document.getElementById('imgc-transparency-note');
const imgcExamSelect = document.getElementById('imgc-exam-preset') as HTMLSelectElement | null;
const imgcExamNote = document.getElementById('imgc-exam-note');
const imgcWidthInput = document.getElementById('imgc-width') as HTMLInputElement | null;
const imgcHeightInput = document.getElementById('imgc-height') as HTMLInputElement | null;
const imgcStampEnable = document.getElementById('imgc-stamp-enable') as HTMLInputElement | null;
const imgcStampFields = document.getElementById('imgc-stamp-fields');
const imgcStampName = document.getElementById('imgc-stamp-name') as HTMLInputElement | null;
const imgcStampDate = document.getElementById('imgc-stamp-date') as HTMLInputElement | null;
const imgcCleanSign = document.getElementById('imgc-clean-sign') as HTMLInputElement | null;
const joinPhotoInput = document.getElementById('join-photo') as HTMLInputElement | null;
const joinSignInput = document.getElementById('join-sign') as HTMLInputElement | null;
const joinKbInput = document.getElementById('join-kb') as HTMLInputElement | null;
const joinBtn = document.getElementById('join-btn') as HTMLButtonElement | null;
const joinStatus = document.getElementById('join-status');

type ImageOutputFormat = 'jpg' | 'webp' | 'png';

function selectedImageFormat(): ImageOutputFormat {
  const checked = document.querySelector<HTMLInputElement>('input[name="imgc-format"]:checked')?.value;
  if (checked === 'webp' || checked === 'png') return checked;
  return 'jpg';
}

function updateTransparencyNote() {
  if (!imgcTransparencyNote) return;
  const format = selectedImageFormat();
  const hasAlphaCandidate = imageCompressItems.some(
    (item) => item.hasTransparency || /\.(png|webp)$/i.test(item.file.name) || item.file.type === 'image/png' || item.file.type === 'image/webp',
  );
  imgcTransparencyNote.classList.toggle('hidden', format !== 'jpg' || !hasAlphaCandidate);
}

function imageOutputName(name: string, format: ImageOutputFormat): string {
  return `${name.replace(/\.[^.]+$/, '')}-compressed.${format}`;
}

function canvasToImageBlob(
  canvas: HTMLCanvasElement,
  format: ImageOutputFormat,
  quality: number,
): Promise<Blob | null> {
  const mimeType = format === 'webp' ? 'image/webp' : format === 'png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve) =>
    format === 'png' ? canvas.toBlob(resolve, mimeType) : canvas.toBlob(resolve, mimeType, quality),
  );
}

interface StampOptions {
  name: string;
  date: string;
}

function activeStamp(): StampOptions | null {
  if (!imgcStampEnable?.checked) return null;
  const name = imgcStampName?.value.trim() ?? '';
  const date = imgcStampDate?.value.trim() ?? '';
  if (!name && !date) return null;
  return { name, date };
}

function applyCleanSignatureFilter(context: CanvasRenderingContext2D, width: number, height: number) {
  const imageData = context.getImageData(0, 0, width, height);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    if (lum > 168 && sat < 0.28) {
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
    } else if (lum < 145) {
      d[i] = Math.max(0, Math.round(r * 0.72));
      d[i + 1] = Math.max(0, Math.round(g * 0.72));
      d[i + 2] = Math.max(0, Math.round(b * 0.72));
    }
  }
  context.putImageData(imageData, 0, 0);
}

function drawBitmapWithOptionalStamp(
  context: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  width: number,
  height: number,
  stamp: StampOptions | null,
  cleanSign = false,
) {
  if (!stamp) {
    const fitScale = Math.min(width / bitmap.width, height / bitmap.height);
    const drawW = Math.round(bitmap.width * fitScale);
    const drawH = Math.round(bitmap.height * fitScale);
    const drawX = Math.round((width - drawW) / 2);
    const drawY = Math.round((height - drawH) / 2);
    context.drawImage(bitmap, drawX, drawY, drawW, drawH);
    if (cleanSign) applyCleanSignatureFilter(context, width, height);
    return;
  }
  const lines = [stamp.name, stamp.date].filter(Boolean);
  const stripH = Math.max(24, Math.round(height * (lines.length === 2 ? 0.2 : 0.14)));
  const photoH = Math.max(16, height - stripH);
  const fitScale = Math.min(width / bitmap.width, photoH / bitmap.height);
  const drawW = Math.round(bitmap.width * fitScale);
  const drawH = Math.round(bitmap.height * fitScale);
  const drawX = Math.round((width - drawW) / 2);
  const drawY = Math.round((photoH - drawH) / 2);
  context.drawImage(bitmap, drawX, drawY, drawW, drawH);
  if (cleanSign) applyCleanSignatureFilter(context, width, photoH);

  context.fillStyle = '#ffffff';
  context.fillRect(0, photoH, width, stripH);
  context.fillStyle = '#e5e7eb';
  context.fillRect(0, photoH, width, 1);

  context.fillStyle = '#111827';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  let fontSize = Math.max(9, Math.floor((stripH - 6) / (lines.length === 2 ? 2.15 : 1.3)));
  const maxTextW = Math.max(20, width - 10);
  while (fontSize > 8) {
    context.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;
    if (lines.every((line) => context.measureText(line).width <= maxTextW)) break;
    fontSize--;
  }
  context.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;
  if (lines.length === 2) {
    context.fillText(lines[0], width / 2, photoH + stripH * 0.34);
    context.fillText(lines[1], width / 2, photoH + stripH * 0.72);
  } else if (lines.length === 1) {
    context.fillText(lines[0], width / 2, photoH + stripH * 0.52);
  }
}

async function compressImage(
  bitmap: ImageBitmap,
  targetBytes: number,
  format: ImageOutputFormat,
  onProgress: (progress: number) => void,
  targetDimensions?: { width: number; height: number } | null,
  stamp?: StampOptions | null,
  cleanSign = false,
): Promise<ImageCompressResult> {
  if (targetDimensions) {
    const { width, height } = targetDimensions;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas is unavailable');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    drawBitmapWithOptionalStamp(context, bitmap, width, height, stamp ?? null, cleanSign);

    let low = 0.12;
    let high = 0.95;
    let smallest: ImageCompressResult | null = null;
    let best: ImageCompressResult | null = null;
    const steps = 6;
    for (let step = 1; step <= steps; step++) {
      const quality = Math.round(((low + high) / 2) * 100) / 100;
      const blob = await canvasToImageBlob(canvas, format, quality);
      onProgress(Math.min(0.98, step / steps));
      if (blob) {
        if (!smallest || blob.size < smallest.blob.size) {
          smallest = { blob, width, height, quality, reached: false };
        }
        if (blob.size <= targetBytes) {
          best = { blob, width, height, quality, reached: true };
          low = quality;
        } else {
          high = quality;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    onProgress(1);
    if (best) return best;
    if (smallest) return smallest;
    throw new Error('Could not encode image');
  }

  const maxEdge = 4096;
  let scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  let smallest: ImageCompressResult | null = null;
  const maxAttempts = 6;
  const stepsPerAttempt = format === 'png' ? 1 : 4;
  const opaque = format === 'jpg';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const width = Math.max(16, Math.round(bitmap.width * scale));
    const height = Math.max(16, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: !opaque });
    if (!context) throw new Error('Canvas is unavailable');
    if (opaque) {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    drawBitmapWithOptionalStamp(context, bitmap, width, height, stamp ?? null, cleanSign);

    let low = 0.35;
    let high = 0.92;
    let bestAtScale: ImageCompressResult | null = null;
    for (let step = 1; step <= stepsPerAttempt; step++) {
      const quality = format === 'png' ? 1 : Math.round(((low + high) / 2) * 100) / 100;
      const blob = await canvasToImageBlob(canvas, format, quality);
      onProgress(
        Math.min(
          0.98,
          ((attempt - 1) * stepsPerAttempt + step) / (maxAttempts * stepsPerAttempt),
        ),
      );
      if (blob) {
        if (!smallest || blob.size < smallest.blob.size) {
          smallest = { blob, width, height, quality, reached: false };
        }
        if (blob.size <= targetBytes) {
          bestAtScale = { blob, width, height, quality, reached: true };
          low = quality;
        } else {
          high = quality;
        }
      }
      // Let the interface paint between encodes.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (bestAtScale) return bestAtScale;
    if (Math.min(width, height) <= 32) break;
    scale *= 0.8;
  }

  onProgress(1);
  if (!smallest) throw new Error('Could not encode this image');
  return smallest;
}

function updateImageCompressInfo() {
  const done = imageCompressItems.filter((item) => item.resultBlob);
  const before = done.reduce((sum, item) => sum + item.file.size, 0);
  const after = done.reduce((sum, item) => sum + (item.resultBlob?.size ?? 0), 0);
  imgcResultsInfo.textContent = done.length
    ? `${done.length}/${imageCompressItems.length} · ${formatBytes(before)} → ${formatBytes(after)}`
    : `${imageCompressItems.length} image${imageCompressItems.length === 1 ? '' : 's'} queued`;
  imgcZip.disabled = done.length === 0;
}

function updateImageCompressRow(item: ImageCompressItem) {
  if (!item.refs) return;
  const { thumb, size, status, download } = item.refs;
  if (item.resultUrl) thumb.src = item.resultUrl;
  size.textContent = item.resultBlob
    ? `${formatBytes(item.file.size)} → ${formatBytes(item.resultBlob.size)}`
    : formatBytes(item.file.size);
  status.className = `batch-status ${item.status === 'queued' ? '' : item.status}`.trim();
  status.textContent =
    item.status === 'queued'
      ? t('batch.queued')
      : item.status === 'working'
        ? t('btn.compressing')
        : item.status === 'done'
          ? t('progress.done')
          : item.status === 'warn'
            ? t('result.targetMissed')
            : t('batch.failed');
  download.disabled = !item.resultBlob;
  download.setAttribute('aria-label', t('btn.download'));
}

function selectImageCompressItem(id: number) {
  const item = imageCompressItems.find((entry) => entry.id === id);
  if (!item?.resultUrl || !item.resultBlob) return;
  imageCompressSelected = id;
  imgcPreview.classList.remove('hidden');
  imgcOriginal.src = item.originalUrl;
  imgcCompressed.src = item.resultUrl;
  imgcOriginalMeta.textContent = `${formatBytes(item.file.size)} · ${item.sourceWidth}×${item.sourceHeight}`;
  imgcCompressedMeta.textContent = `${formatBytes(item.resultBlob.size)} · ${item.resultWidth}×${item.resultHeight}`;
  if (imgcBa && imgcBaBefore && imgcBaAfterImg && imgcBaFrame && imgcBaRange) {
    imgcBaBefore.src = item.originalUrl;
    imgcBaAfterImg.src = item.resultUrl;
    imgcBaFrame.style.setProperty('--split', `${imgcBaRange.value}%`);
    imgcBa.classList.remove('hidden');
  }
  imageCompressItems.forEach((entry) =>
    entry.refs?.row.classList.toggle('selected', entry.id === id),
  );
}

function removeImageCompressItem(item: ImageCompressItem) {
  if (item.status === 'working') return;
  URL.revokeObjectURL(item.originalUrl);
  if (item.resultUrl) URL.revokeObjectURL(item.resultUrl);
  imageCompressItems = imageCompressItems.filter((entry) => entry !== item);
  item.refs?.row.remove();
  if (imageCompressSelected === item.id) {
    imageCompressSelected = null;
    imgcPreview.classList.add('hidden');
  }
  updateImageCompressInfo();
  updateTransparencyNote();
  imgcBtn.disabled = !imageCompressItems.some((entry) => entry.status === 'queued');
  if (!imageCompressItems.length) imgcResults.classList.add('hidden');
}

function createImageCompressRow(item: ImageCompressItem): HTMLElement {
  const row = document.createElement('li');
  row.className = 'imgc-item';
  row.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('button')) return;
    if (item.resultUrl) selectImageCompressItem(item.id);
  });

  const thumb = document.createElement('img');
  thumb.className = 'image-thumb';
  thumb.src = item.originalUrl;
  thumb.alt = '';

  const info = document.createElement('div');
  info.className = 'imgc-info';
  const name = document.createElement('span');
  name.className = 'merge-name';
  name.textContent = item.file.name;
  name.title = item.file.name;
  const meta = document.createElement('span');
  meta.className = 'imgc-meta';
  const status = document.createElement('span');
  status.className = 'batch-status';
  const size = document.createElement('span');
  meta.append(status, size);
  info.append(name, meta);

  const download = iconButton(ICONS.download, 'Download');
  download.disabled = true;
  download.addEventListener('click', () => {
    if (item.resultBlob) downloadBlob(item.resultBlob, imageOutputName(item.file.name, item.format));
  });

  const remove = iconButton(ICONS.remove, 'Remove');
  remove.addEventListener('click', () => removeImageCompressItem(item));

  row.append(thumb, info, download, remove);
  item.refs = { row, thumb, size, status, download };
  updateImageCompressRow(item);
  return row;
}

function renderImageCompressList() {
  imgcList.replaceChildren(...imageCompressItems.map((item) => createImageCompressRow(item)));
}

function addCompressImages(files: File[]) {
  hideToolError('imgc-error');
  for (const file of files) {
    const ok =
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!ok || file.size === 0) {
      showToolError('imgc-error', `${file.name} is not a JPG, PNG or WebP image and was skipped.`);
      continue;
    }
    imageCompressItems.push({
      id: imageCompressNextId++,
      file,
      originalUrl: URL.createObjectURL(file),
      status: 'queued',
      resultBlob: null,
      resultUrl: null,
      resultWidth: 0,
      resultHeight: 0,
      sourceWidth: 0,
      sourceHeight: 0,
      format: 'jpg',
      hasTransparency: false,
      refs: null,
    });
  }
  renderImageCompressList();
  updateTransparencyNote();
  imgcResults.classList.remove('hidden');
  updateImageCompressInfo();
  imgcBtn.disabled = !imageCompressItems.some((item) => item.status === 'queued');
}

function readImageCustomTarget() {
  const kb = Number(imgcCustomSize.value);
  imageCompressTarget = Number.isFinite(kb) && kb > 0 ? Math.round(kb * 1024) : 0;
}

function resolveTargetDimensions(bitmap: ImageBitmap): { width: number; height: number } | null {
  if (activeExamPreset) {
    return { width: activeExamPreset.width, height: activeExamPreset.height };
  }
  const rawW = Number(imgcWidthInput?.value ?? '');
  const rawH = Number(imgcHeightInput?.value ?? '');
  const hasW = Number.isFinite(rawW) && rawW >= 16;
  const hasH = Number.isFinite(rawH) && rawH >= 16;
  if (!hasW && !hasH) return null;
  if (hasW && hasH) return { width: Math.round(rawW), height: Math.round(rawH) };
  if (hasW) {
    return {
      width: Math.round(rawW),
      height: Math.max(16, Math.round((bitmap.height / bitmap.width) * rawW)),
    };
  }
  return {
    width: Math.max(16, Math.round((bitmap.width / bitmap.height) * rawH)),
    height: Math.round(rawH),
  };
}

async function runImageCompression() {
  const queue = imageCompressItems.filter((item) => item.status === 'queued');
  if (!queue.length) return;
  if (imageCompressTarget <= 0) {
    showToolError('imgc-error', 'Enter a target size greater than 0.');
    return;
  }
  hideToolError('imgc-error');
  imgcBtn.disabled = true;
  const format = selectedImageFormat();
  for (const [index, item] of queue.entries()) {
    item.status = 'working';
    item.format = format;
    updateImageCompressRow(item);
    setStatus('imgc-status', `${index + 1}/${queue.length} · ${item.file.name}`);
    try {
      const bitmap = await createImageBitmap(item.file);
      item.sourceWidth = bitmap.width;
      item.sourceHeight = bitmap.height;
      const result = await compressImage(
        bitmap,
        imageCompressTarget,
        format,
        (progress) => {
          if (item.refs) {
            item.refs.size.textContent = `${formatBytes(item.file.size)} → ${Math.round(progress * 100)}%`;
          }
        },
        activeExamPreset
          ? { width: activeExamPreset.width, height: activeExamPreset.height }
          : resolveTargetDimensions(bitmap),
        activeStamp(),
        Boolean(imgcCleanSign?.checked),
      );
      bitmap.close();
      item.resultBlob = result.blob;
      item.resultUrl = URL.createObjectURL(result.blob);
      item.resultWidth = result.width;
      item.resultHeight = result.height;
      item.status = result.reached ? 'done' : 'warn';
      if (activeExamPreset && imgcExamNote) {
        imgcExamNote.textContent = `${activeExamPreset.exam}: ${activeExamPreset.rangeLabel}. `;
        const badge = document.createElement('span');
        badge.className = `exam-fit-badge ${result.reached ? 'pass' : 'warn'}`;
        badge.textContent = result.reached
          ? `✔ Fits ${activeExamPreset.exam} (${formatBytes(result.blob.size)} · ${result.width}×${result.height} px)`
          : `⚠ Above ${activeExamPreset.targetKb} KB (${formatBytes(result.blob.size)})`;
        imgcExamNote.append(badge);
        imgcExamNote.classList.remove('hidden');
      }
      if (imageCompressSelected === null) selectImageCompressItem(item.id);
    } catch {
      item.status = 'error';
    }
    updateImageCompressRow(item);
    updateImageCompressInfo();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  setStatus('imgc-status', '');
  imgcBtn.disabled = !imageCompressItems.some((item) => item.status === 'queued');
}

async function downloadCompressedImagesZip() {
  const done = imageCompressItems.filter((item) => item.resultBlob);
  if (!done.length) return;
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const used = new Set<string>();
  for (const item of done) {
    const base = imageOutputName(item.file.name, item.format);
    let name = base;
    let n = 2;
    while (used.has(name.toLowerCase())) {
      name = base.replace(/(\.[^.]+)$/i, ` (${n})$1`);
      n++;
    }
    used.add(name.toLowerCase());
    zip.file(name, item.resultBlob!);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  downloadBlob(blob, 'pdffit-compressed-images.zip');
}

function clearImageExamPreset(clearDims = false) {
  activeExamPreset = null;
  if (imgcExamSelect) imgcExamSelect.value = '';
  if (imgcExamNote) {
    imgcExamNote.textContent = '';
    imgcExamNote.classList.add('hidden');
  }
  if (clearDims) {
    if (imgcWidthInput) imgcWidthInput.value = '';
    if (imgcHeightInput) imgcHeightInput.value = '';
  }
}

function populateImageExamPresets() {
  if (!imgcExamSelect) return;
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const preset of IMAGE_EXAM_PRESETS) {
    let group = groups.get(preset.exam);
    if (!group) {
      group = document.createElement('optgroup');
      group.label = preset.exam;
      groups.set(preset.exam, group);
      imgcExamSelect.append(group);
    }
    const option = document.createElement('option');
    option.value = preset.id;
    option.textContent = preset.label;
    group.append(option);
  }
  const applyPreset = (id: string) => {
    const preset = findImageExamPreset(id);
    if (!preset) {
      clearImageExamPreset(true);
      return;
    }
    imgcExamSelect.value = preset.id;
    activeExamPreset = preset;
    if (imgcWidthInput) imgcWidthInput.value = String(preset.width);
    if (imgcHeightInput) imgcHeightInput.value = String(preset.height);
    const formatRadio = document.querySelector<HTMLInputElement>(
      `input[name="imgc-format"][value="${preset.format}"]`,
    );
    if (formatRadio) formatRadio.checked = true;
    updateTransparencyNote();
    imgcChips.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
    const customChip = imgcChips.querySelector<HTMLButtonElement>('.chip[data-target="custom"]');
    customChip?.classList.add('active');
    imgcCustom.classList.remove('hidden');
    imgcCustomSize.value = String(preset.targetKb);
    readImageCustomTarget();
    if (imgcExamNote) {
      imgcExamNote.textContent = `${preset.exam}: ${preset.rangeLabel}. Verify latest official notification before upload.`;
      imgcExamNote.classList.remove('hidden');
    }
  };
  imgcExamSelect.addEventListener('change', () => applyPreset(imgcExamSelect.value));
  const initialPreset = new URLSearchParams(location.search).get('preset');
  if (initialPreset && findImageExamPreset(initialPreset)) {
    applyPreset(initialPreset);
  }
  if (new URLSearchParams(location.search).get('handoff') === '1') {
    void takeHandoffFile().then((file) => {
      if (file && !file.type.includes('pdf')) {
        addCompressImages([file]);
      }
    });
  }
}

populateImageExamPresets();
setupDrop($('imgc-drop'), $<HTMLInputElement>('imgc-input'), addCompressImages);
document.querySelectorAll<HTMLInputElement>('input[name="imgc-format"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    if (activeExamPreset && selectedImageFormat() !== activeExamPreset.format) {
      clearImageExamPreset();
    }
    updateTransparencyNote();
  });
});
imgcBtn.addEventListener('click', () => void runImageCompression());
imgcBaRange?.addEventListener('input', () => {
  imgcBaFrame?.style.setProperty('--split', `${imgcBaRange.value}%`);
});
imgcZip.addEventListener('click', () => void downloadCompressedImagesZip());
imgcCustomSize.addEventListener('input', () => {
  clearImageExamPreset();
  readImageCustomTarget();
});
imgcWidthInput?.addEventListener('input', () => clearImageExamPreset(false));
imgcHeightInput?.addEventListener('input', () => clearImageExamPreset(false));
imgcStampEnable?.addEventListener('change', () => {
  imgcStampFields?.classList.toggle('hidden', !imgcStampEnable.checked);
});

const joinPhotoDrop = document.getElementById('join-photo-drop');
const joinSignDrop = document.getElementById('join-sign-drop');
const joinPhotoName = document.getElementById('join-photo-name');
const joinSignName = document.getElementById('join-sign-name');
let joinPhotoFile: File | null = null;
let joinSignFile: File | null = null;

const updateJoinButton = () => {
  if (!joinBtn) return;
  joinBtn.disabled = !(joinPhotoFile && joinSignFile);
};
if (joinPhotoDrop && joinPhotoInput) {
  setupDrop(joinPhotoDrop, joinPhotoInput, (files) => {
    joinPhotoFile = files[0];
    if (joinPhotoName) joinPhotoName.textContent = `${joinPhotoFile.name} (${formatBytes(joinPhotoFile.size)})`;
    updateJoinButton();
  });
}
if (joinSignDrop && joinSignInput) {
  setupDrop(joinSignDrop, joinSignInput, (files) => {
    joinSignFile = files[0];
    if (joinSignName) joinSignName.textContent = `${joinSignFile.name} (${formatBytes(joinSignFile.size)})`;
    updateJoinButton();
  });
}
joinBtn?.addEventListener('click', async () => {
  const photoFile = joinPhotoFile;
  const signFile = joinSignFile;
  if (!photoFile || !signFile) return;
  joinBtn.disabled = true;
  if (joinStatus) {
    joinStatus.textContent = 'Combining photo and signature...';
    joinStatus.classList.remove('hidden');
  }
  try {
    const [photoBmp, signBmp] = await Promise.all([
      createImageBitmap(photoFile),
      createImageBitmap(signFile),
    ]);
    const outW = 400;
    const photoH = Math.max(80, Math.round((photoBmp.height / photoBmp.width) * outW));
    const signH = Math.max(40, Math.round((signBmp.height / signBmp.width) * outW));
    const gap = 12;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = photoH + gap + signH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photoBmp, 0, 0, outW, photoH);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, photoH + Math.floor(gap / 2), outW, 1);
    ctx.drawImage(signBmp, 0, photoH + gap, outW, signH);
    photoBmp.close();
    signBmp.close();

    const targetKb = Math.max(10, Number(joinKbInput?.value) || 50);
    const combinedBmp = await createImageBitmap(canvas);
    const result = await compressImage(combinedBmp, targetKb * 1024, 'jpg', () => {});
    combinedBmp.close();
    downloadBlob(result.blob, 'pdffit-photo-signature.jpg');
    if (joinStatus) {
      joinStatus.textContent = `Ready: ${formatBytes(result.blob.size)} · ${result.width}×${result.height} px`;
    }
  } catch {
    if (joinStatus) joinStatus.textContent = 'Could not combine these images. Use JPG, PNG, or WebP.';
  } finally {
    updateJoinButton();
  }
});
imgcChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip || chip.disabled) return;
  clearImageExamPreset();
  imgcChips.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
  chip.classList.add('active');
  const isCustom = chip.dataset.target === 'custom';
  imgcCustom.classList.toggle('hidden', !isCustom);
  if (isCustom) {
    readImageCustomTarget();
  } else if (chip.dataset.target) {
    imageCompressTarget = Number(chip.dataset.target);
  }
});

onLanguageChange(() => {
  imageCompressItems.forEach(updateImageCompressRow);
});
}

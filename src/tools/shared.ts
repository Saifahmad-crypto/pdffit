import { t } from '../i18n';
import { saveHandoffFile } from '../handoff';

type PdfLib = typeof import('@cantoo/pdf-lib');
let pdfLibReady: Promise<PdfLib> | null = null;

// pdf-lib is only needed once a tool reads or writes a PDF. Loading it on
// demand keeps the tools page shell light.
export function getPdfLib(): Promise<PdfLib> {
  pdfLibReady ??= import('@cantoo/pdf-lib');
  return pdfLibReady;
}

let pdfjsReady: Promise<typeof import('pdfjs-dist')> | null = null;

// Load pdf.js and its worker only when a tool actually needs to read a PDF.
export function getPdfjs(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfjsReady) {
    pdfjsReady = import('pdfjs-dist').then(async (pdfjs) => {
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    });
  }
  return pdfjsReady;
}

export const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
};

export const MAX_FILE_BYTES = 100 * 1024 * 1024;

export const isPdf = (file: File) =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

export function validatePdfFile(file: File): string | null {
  if (!isPdf(file)) return t('error.notPdf');
  if (file.size === 0) return t('error.empty');
  if (file.size > MAX_FILE_BYTES) return t('error.tooLarge', { size: formatBytes(file.size) });
  return null;
}

export function pdfErrorKey(error: unknown): string {
  const name = (error as { name?: string })?.name;
  if (name === 'PasswordException') return 'error.password';
  if (name === 'InvalidPDFException') return 'error.invalidPdf';
  return 'error.unreadable';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSizeDelta(beforeBytes: number, afterBytes: number): string {
  if (beforeBytes <= 0) return formatBytes(afterBytes);
  const diffPct = Math.round(((afterBytes - beforeBytes) / beforeBytes) * 100);
  const sign = diffPct > 0 ? '+' : '';
  return `${formatBytes(beforeBytes)} → ${formatBytes(afterBytes)} (${sign}${diffPct}%)`;
}

let toastTimer: number | null = null;

export function showToast(message: string) {
  let toast = document.getElementById('pdffit-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'pdffit-toast';
    toast.className = 'pdffit-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast?.classList.remove('visible');
  }, 2200);
}

export function downloadBlob(blob: Blob, name: string) {
  let finalName = name;
  const customInput = document.querySelector<HTMLInputElement>(
    '.tool-panel:not(.hidden) .tool-result:not(.hidden) .tool-filename-input',
  );
  const customRaw = customInput?.value.trim();
  if (customRaw) {
    const clean = customRaw.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim();
    if (clean) {
      const extMatch = name.match(/\.[^.]+$/);
      finalName = extMatch && !clean.toLowerCase().endsWith(extMatch[0].toLowerCase())
        ? `${clean}${extMatch[0]}`
        : clean;
    }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = finalName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Large files can take a while to start downloading (especially Safari), so
  // keep the object URL alive long enough for the browser to finish reading it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  showToast(`Downloaded ${finalName}`);
}

export function showToolError(id: string, message: string) {
  const element = $(id);
  element.textContent = message;
  element.classList.remove('hidden');
}

export function hideToolError(id: string) {
  const element = $(id);
  element.textContent = '';
  element.classList.add('hidden');
}

export function setStatus(id: string, message: string) {
  const el = $(id);
  el.textContent = message;
  const parent = el.parentElement;
  if (!parent) return;
  let bar = parent.querySelector<HTMLElement>('.tool-progress');
  const match = message.match(/(\d+)\s*\/\s*(\d+)/);
  if (match && Number(match[2]) > 0) {
    const pct = Math.min(100, Math.max(0, Math.round((Number(match[1]) / Number(match[2])) * 100)));
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'tool-progress';
      bar.innerHTML = '<div class="tool-progress-fill"></div>';
      parent.append(bar);
    }
    bar.classList.remove('hidden');
    const fill = bar.querySelector<HTMLElement>('.tool-progress-fill');
    if (fill) fill.style.width = `${pct}%`;
  } else if (bar) {
    bar.classList.add('hidden');
  }
}

export function iconButton(svg: string, label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = svg;
  return button;
}

export const ICONS = {
  drag: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="6" cy="4" r="1" fill="currentColor"/><circle cx="10" cy="4" r="1" fill="currentColor"/><circle cx="6" cy="8" r="1" fill="currentColor"/><circle cx="10" cy="8" r="1" fill="currentColor"/><circle cx="6" cy="12" r="1" fill="currentColor"/><circle cx="10" cy="12" r="1" fill="currentColor"/></svg>',
  up: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 12V4m0 0L4.5 7.5M8 4l3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 4v8m0 0 3.5-3.5M8 12 4.5 8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  remove: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  rotate: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5V5h-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  download: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8m0 0 3-3m-3 3L5 7M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function setupDrop(
  drop: HTMLElement,
  input: HTMLInputElement,
  onFiles: (files: File[]) => void,
) {
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    if (files.length) onFiles(files);
    input.value = '';
  });
  for (const eventName of ['dragenter', 'dragover']) {
    drop.addEventListener(eventName, (event) => {
      event.preventDefault();
      drop.classList.add('dragging');
    });
  }
  for (const eventName of ['dragleave', 'dragend']) {
    drop.addEventListener(eventName, () => drop.classList.remove('dragging'));
  }
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('dragging');
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) onFiles(files);
  });
}

export function parseRanges(input: string, total: number): Array<[number, number]> | null {
  const ranges: Array<[number, number]> = [];
  for (const part of input.split(',')) {
    const chunk = part.trim();
    if (!chunk) continue;
    const match = chunk.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) return null;
    const from = Number(match[1]);
    const to = match[2] ? Number(match[2]) : from;
    if (from < 1 || to > total || from > to) return null;
    ranges.push([from, to]);
  }
  return ranges.length ? ranges : null;
}

export const MM_TO_PT = 72 / 25.4;

export interface SinglePdfState {
  file: File | null;
  files: File[];
  bytes: Uint8Array | null;
  pages: number;
}

export async function createZipBlob(
  entries: Array<{ name: string; bytes: Uint8Array }>,
): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.name, entry.bytes);
  }
  return zip.generateAsync({ type: 'blob' });
}

export async function getPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    return doc.numPages;
  } finally {
    void task.destroy();
  }
}

export function expandRanges(ranges: Array<[number, number]>): number[] {
  const indices: number[] = [];
  for (const [from, to] of ranges) {
    for (let page = from; page <= to; page++) indices.push(page - 1);
  }
  return indices;
}

export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'document';
}

export async function renderPdfPageCanvas(
  bytes: Uint8Array,
  pageNum: number,
  canvas: HTMLCanvasElement,
  maxWidth: number,
): Promise<number> {
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(Math.min(Math.max(1, pageNum), doc.numPages));
    const baseViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (maxWidth / Math.max(1, baseViewport.width)) * dpr;
    const viewport = page.getViewport({ scale });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
    canvas.style.height = `${Math.round(viewport.height / dpr)}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    }
    return doc.numPages;
  } finally {
    void task.destroy();
  }
}

export function resetToolResult(prefix: string) {
  const resultEl = document.getElementById(`${prefix}-result`);
  resultEl?.classList.add('hidden');
  const info = document.getElementById(`${prefix}-result-info`);
  if (info) info.textContent = '';
  resultEl?.querySelector('.tool-preview-box')?.classList.add('hidden');
}

export function setupSinglePdf(
  prefix: string,
  options: { onLoad?: (state: SinglePdfState) => void } = {},
): SinglePdfState {
  const state: SinglePdfState = { file: null, files: [], bytes: null, pages: 0 };
  const drop = document.getElementById(`${prefix}-drop`);
  const input = document.getElementById(`${prefix}-input`) as HTMLInputElement | null;
  const fileRow = document.getElementById(`${prefix}-file`);
  const nameEl = document.getElementById(`${prefix}-file-name`);
  const pagesEl = document.getElementById(`${prefix}-file-pages`);
  const clearBtn = document.getElementById(`${prefix}-clear`);
  const button = document.getElementById(`${prefix}-btn`) as HTMLButtonElement | null;
  if (!drop || !input || !fileRow || !nameEl || !pagesEl || !clearBtn || !button) return state;

  const fileIcon = fileRow.querySelector<HTMLElement>('.file-icon');
  let thumbCanvas = fileRow.querySelector<HTMLCanvasElement>('.input-thumb');
  if (!thumbCanvas) {
    thumbCanvas = document.createElement('canvas');
    thumbCanvas.className = 'input-thumb hidden';
    fileRow.insertBefore(thumbCanvas, fileRow.firstChild);
  }

  async function load(filesList: File[]) {
    const valid = filesList.filter((f) => !validatePdfFile(f));
    if (!valid.length) {
      showToolError(`${prefix}-error`, validatePdfFile(filesList[0]) ?? t('error.notPdf'));
      return;
    }
    const file = valid[0];
    hideToolError(`${prefix}-error`);
    resetToolResult(prefix);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pages = await getPageCount(bytes);
      state.file = file;
      state.files = valid;
      state.bytes = bytes;
      state.pages = pages;
      if (valid.length > 1) {
        nameEl!.textContent = `${valid.length} PDFs (${file.name}, …)`;
        pagesEl!.textContent = 'Batch ZIP';
      } else {
        nameEl!.textContent = file.name;
        pagesEl!.textContent = `${pages} page${pages === 1 ? '' : 's'}`;
      }
      fileRow!.classList.remove('hidden');
      button!.disabled = false;
      options.onLoad?.(state);
      void renderPdfPageCanvas(bytes, 1, thumbCanvas!, 44)
        .then(() => {
          if (state.bytes === bytes) {
            thumbCanvas!.classList.remove('hidden');
            fileIcon?.classList.add('hidden');
          }
        })
        .catch(() => {
          // Keep the fallback PDF badge if thumbnail rendering fails.
        });
    } catch (error) {
      showToolError(`${prefix}-error`, t(pdfErrorKey(error)));
    }
  }

  function clear() {
    state.file = null;
    state.files = [];
    state.bytes = null;
    state.pages = 0;
    fileRow!.classList.add('hidden');
    thumbCanvas!.classList.add('hidden');
    fileIcon?.classList.remove('hidden');
    button!.disabled = true;
    hideToolError(`${prefix}-error`);
    resetToolResult(prefix);
  }

  setupDrop(drop, input, (files) => void load(files));
  clearBtn.addEventListener('click', clear);

  if (!drop.querySelector('.sample-pdf-btn')) {
    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'sample-pdf-btn';
    sampleBtn.textContent = 'Try sample PDF';
    sampleBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      void (async () => {
        const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
        const doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const bodyFont = await doc.embedFont(StandardFonts.Helvetica);
        for (let p = 1; p <= 2; p++) {
          const page = doc.addPage([595, 842]);
          page.drawText(`PDFFit Sample Document — Page ${p}`, {
            x: 56,
            y: 760,
            size: 20,
            font,
            color: rgb(0.08, 0.12, 0.2),
          });
          page.drawText(
            'This sample PDF was generated locally in your browser so you can test tools right away.',
            { x: 56, y: 720, size: 12, font: bodyFont, color: rgb(0.3, 0.35, 0.42) },
          );
          page.drawRectangle({
            x: 56,
            y: 560,
            width: 483,
            height: 120,
            borderColor: rgb(0.75, 0.8, 0.88),
            borderWidth: 1,
          });
        }
        const bytes = new Uint8Array(await doc.save());
        const file = new File([bytes as BlobPart], 'sample-document.pdf', { type: 'application/pdf' });
        await load([file]);
      })();
    });
    drop.append(sampleBtn);
  }
  return state;
}

export async function loadPdf(bytes: Uint8Array) {
  const { PDFDocument } = await getPdfLib();
  return PDFDocument.load(bytes, { ignoreEncryption: true });
}

export function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard!');
  } catch {
    // Clipboard can be blocked; the textarea still lets the user copy manually.
  }
}

export function downloadText(text: string, name: string) {
  downloadBlob(new Blob([text], { type: 'text/plain' }), name);
}

export async function chainToTool(toolId: string, bytes: Uint8Array, fileName: string) {
  if (toolId === 'compress') {
    await saveHandoffFile(fileName, bytes);
    (window.top ?? window).location.href = './?handoff=1';
    return;
  }
  const panel = document.getElementById(`tool-${toolId}`);
  const input = panel?.querySelector<HTMLInputElement>('input[type="file"]');
  if (!panel || !input) return;
  window.location.hash = `#${toolId}`;
  const transfer = new DataTransfer();
  transfer.items.add(new File([bytes as BlobPart], fileName, { type: 'application/pdf' }));
  input.files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

type RefreshPreviewFn = () => void;
const previewRefreshers = new WeakMap<HTMLElement, RefreshPreviewFn>();

export function attachPdfPreview(
  resultEl: HTMLElement,
  getOutput: () => { bytes: Uint8Array; name: string } | null,
  getBefore?: () => Uint8Array | null,
) {
  const existing = previewRefreshers.get(resultEl);
  if (existing) {
    existing();
    return;
  }

  const box = document.createElement('div');
  box.className = 'tool-preview-box hidden';

  const head = document.createElement('div');
  head.className = 'tool-preview-head';

  const title = document.createElement('span');
  title.className = 'tool-preview-title';
  title.textContent = 'Output Preview';

  const nav = document.createElement('div');
  nav.className = 'tool-preview-nav';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn ghost small';
  prevBtn.textContent = '‹';
  prevBtn.setAttribute('aria-label', 'Previous preview page');

  const pageLabel = document.createElement('span');
  pageLabel.className = 'tool-preview-page';
  pageLabel.textContent = '1 / 1';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn ghost small';
  nextBtn.textContent = '›';
  nextBtn.setAttribute('aria-label', 'Next preview page');

  const zoomBtn = document.createElement('button');
  zoomBtn.type = 'button';
  zoomBtn.className = 'btn ghost small';
  zoomBtn.textContent = 'Larger';

  const compareBtn = document.createElement('button');
  compareBtn.type = 'button';
  compareBtn.className = `btn ghost small${getBefore ? '' : ' hidden'}`;
  compareBtn.textContent = 'Split Compare';

  nav.append(prevBtn, pageLabel, nextBtn, zoomBtn, compareBtn);
  head.append(title, nav);

  const splitRow = document.createElement('div');
  splitRow.className = 'tool-preview-split hidden';
  const splitLabel = document.createElement('span');
  splitLabel.textContent = 'Before / After:';
  const splitSlider = document.createElement('input');
  splitSlider.type = 'range';
  splitSlider.min = '0';
  splitSlider.max = '100';
  splitSlider.value = '50';
  splitSlider.setAttribute('aria-label', 'Before and after split position');
  splitRow.append(splitLabel, splitSlider);

  const stage = document.createElement('div');
  stage.className = 'tool-preview-stage';
  const canvas = document.createElement('canvas');
  canvas.className = 'tool-preview-canvas';
  stage.append(canvas);

  box.append(head, splitRow, stage);
  resultEl.append(box);

  let currentPage = 1;
  let totalPages = 1;
  let expanded = false;
  let compareMode = false;
  let renderSeq = 0;

  const draw = async () => {
    const output = getOutput();
    if (!output) {
      box.classList.add('hidden');
      return;
    }
    const seq = ++renderSeq;
    box.classList.remove('hidden');
    const maxW = expanded ? 420 : 180;
    try {
      const beforeBytes = compareMode ? getBefore?.() ?? null : null;
      if (compareMode && beforeBytes) {
        const beforeCanvas = document.createElement('canvas');
        const afterCanvas = document.createElement('canvas');
        const [, count] = await Promise.all([
          renderPdfPageCanvas(beforeBytes, currentPage, beforeCanvas, maxW),
          renderPdfPageCanvas(output.bytes, currentPage, afterCanvas, maxW),
        ]);
        if (seq !== renderSeq) return;
        totalPages = count;
        currentPage = Math.min(currentPage, totalPages);
        pageLabel.textContent = `${currentPage} / ${totalPages}`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;

        canvas.width = afterCanvas.width;
        canvas.height = afterCanvas.height;
        canvas.style.width = afterCanvas.style.width;
        canvas.style.height = afterCanvas.style.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const pct = Math.max(0, Math.min(1, Number(splitSlider.value) / 100));
          const splitX = Math.round(canvas.width * pct);
          ctx.drawImage(afterCanvas, 0, 0);
          if (splitX > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, splitX, canvas.height);
            ctx.clip();
            ctx.drawImage(beforeCanvas, 0, 0, canvas.width, canvas.height);
            ctx.restore();
          }
          ctx.fillStyle = '#10b981';
          ctx.fillRect(Math.max(0, splitX - 1), 0, 2, canvas.height);
        }
      } else {
        const count = await renderPdfPageCanvas(output.bytes, currentPage, canvas, maxW);
        if (seq !== renderSeq) return;
        totalPages = count;
        currentPage = Math.min(currentPage, totalPages);
        pageLabel.textContent = `${currentPage} / ${totalPages}`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
      }
    } catch {
      if (seq === renderSeq) box.classList.add('hidden');
    }
  };

  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      void draw();
    }
  });
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      void draw();
    }
  });
  zoomBtn.addEventListener('click', () => {
    expanded = !expanded;
    zoomBtn.textContent = expanded ? 'Compact' : 'Larger';
    void draw();
  });
  compareBtn.addEventListener('click', () => {
    compareMode = !compareMode;
    compareBtn.classList.toggle('active', compareMode);
    splitRow.classList.toggle('hidden', !compareMode);
    if (compareMode && !expanded) {
      expanded = true;
      zoomBtn.textContent = 'Compact';
    }
    void draw();
  });
  splitSlider.addEventListener('input', () => {
    if (compareMode) void draw();
  });

  const refresh = () => {
    currentPage = 1;
    void draw();
  };
  previewRefreshers.set(resultEl, refresh);
  refresh();
}

export function attachToolChain(
  resultEl: HTMLElement,
  targets: Array<{ id: string; label: string }>,
  getOutput: () => { bytes: Uint8Array; name: string } | null,
  getBefore?: () => Uint8Array | null,
) {
  let nameInput = resultEl.querySelector<HTMLInputElement>('.tool-filename-input');
  if (!nameInput) {
    const nameRow = document.createElement('div');
    nameRow.className = 'tool-filename-row';
    const nameLabel = document.createElement('span');
    nameLabel.textContent = 'Filename:';
    nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'tool-input tool-filename-input';
    nameInput.setAttribute('aria-label', 'Output filename');
    nameRow.append(nameLabel, nameInput);
    resultEl.append(nameRow);
  }
  const out = getOutput();
  if (out) nameInput.value = out.name;

  if (!resultEl.querySelector('.tool-chain')) {
    const bar = document.createElement('div');
    bar.className = 'tool-chain';
    const label = document.createElement('span');
    label.className = 'tool-chain-label';
    label.dataset.i18n = 'tools.continueWith';
    label.textContent = t('tools.continueWith');
    bar.append(label);
    for (const target of targets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost small';
      btn.textContent = target.label;
      btn.addEventListener('click', () => {
        const output = getOutput();
        if (output) void chainToTool(target.id, output.bytes, nameInput?.value.trim() || output.name);
      });
      bar.append(btn);
    }

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'btn ghost small';
    printBtn.textContent = 'Print';
    printBtn.addEventListener('click', () => {
      const outData = getOutput();
      if (outData) {
        const url = URL.createObjectURL(pdfBlob(outData.bytes));
        const w = window.open(url, '_blank');
        w?.addEventListener('load', () => w.print());
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      } else {
        window.print();
      }
    });

    const waBtn = document.createElement('button');
    waBtn.type = 'button';
    waBtn.className = 'btn ghost small';
    waBtn.textContent = 'WhatsApp';
    waBtn.addEventListener('click', async () => {
      const text = 'Processed privately in my browser with PDFFit — https://pdffit.vercel.app/';
      if (navigator.share) {
        try {
          await navigator.share({ title: 'PDFFit', text, url: 'https://pdffit.vercel.app/' });
          return;
        } catch {
          // Fall through to wa.me
        }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });

    bar.append(printBtn, waBtn);
    resultEl.append(bar);
  }
  attachPdfPreview(resultEl, getOutput, getBefore);
}

export interface PagePickerController {
  load: (bytes: Uint8Array, totalPages: number) => void;
  clear: () => void;
}

function formatPagesToRanges(selected: Set<number>): string {
  const sorted = Array.from(selected).sort((a, b) => a - b);
  if (!sorted.length) return '';
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? String(start) : `${start}-${prev}`);
    start = cur;
    prev = cur;
  }
  return parts.join(', ');
}

export function setupPagePicker(
  rangeInput: HTMLInputElement,
  hostAfterEl: HTMLElement,
): PagePickerController {
  const wrap = document.createElement('div');
  wrap.className = 'page-picker-wrap hidden';
  const hint = document.createElement('p');
  hint.className = 'tool-status';
  hint.style.margin = '0 0 6px';
  hint.textContent = 'Or click pages to select/deselect:';
  const grid = document.createElement('div');
  grid.className = 'page-picker-grid';
  wrap.append(hint, grid);
  hostAfterEl.insertAdjacentElement('afterend', wrap);

  const selected = new Set<number>();
  let total = 0;
  let loadSeq = 0;

  const syncGridSelection = () => {
    grid.querySelectorAll<HTMLButtonElement>('.page-picker-item').forEach((item) => {
      const p = Number(item.dataset.page);
      item.classList.toggle('selected', selected.has(p));
    });
  };

  rangeInput.addEventListener('input', () => {
    if (!total) return;
    selected.clear();
    const parsed = parseRanges(rangeInput.value, total);
    if (parsed) {
      for (const [a, b] of parsed) {
        for (let p = a; p <= b; p++) selected.add(p);
      }
    }
    syncGridSelection();
  });

  return {
    load: (bytes: Uint8Array, totalPages: number) => {
      const seq = ++loadSeq;
      total = totalPages;
      selected.clear();
      grid.innerHTML = '';
      wrap.classList.remove('hidden');
      const cap = Math.min(totalPages, 24);
      for (let p = 1; p <= cap; p++) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'page-picker-item';
        item.dataset.page = String(p);
        const cvs = document.createElement('canvas');
        const num = document.createElement('span');
        num.textContent = String(p);
        item.append(cvs, num);
        item.addEventListener('click', () => {
          if (selected.has(p)) selected.delete(p);
          else selected.add(p);
          item.classList.toggle('selected', selected.has(p));
          rangeInput.value = formatPagesToRanges(selected);
          rangeInput.dispatchEvent(new Event('change', { bubbles: true }));
        });
        grid.append(item);
      }
      if (totalPages > cap) {
        hint.textContent = `Click pages (showing 1–${cap} of ${totalPages}) or type ranges:`;
      } else {
        hint.textContent = 'Click pages to select/deselect:';
      }
      void (async () => {
        const pdfjs = await getPdfjs();
        const task = pdfjs.getDocument({ data: bytes.slice() });
        try {
          const doc = await task.promise;
          const canvases = grid.querySelectorAll<HTMLCanvasElement>('canvas');
          for (let p = 1; p <= cap; p++) {
            if (seq !== loadSeq) return;
            const page = await doc.getPage(p);
            const base = page.getViewport({ scale: 1 });
            const scale = 56 / Math.max(1, base.width);
            const vp = page.getViewport({ scale });
            const c = canvases[p - 1];
            if (!c) continue;
            c.width = Math.max(1, Math.round(vp.width));
            c.height = Math.max(1, Math.round(vp.height));
            const ctx = c.getContext('2d');
            if (ctx) await page.render({ canvas: c, canvasContext: ctx, viewport: vp }).promise;
            page.cleanup();
          }
        } catch {
          // Ignore thumbnail errors; page numbers still work.
        } finally {
          void task.destroy();
        }
      })();
    },
    clear: () => {
      loadSeq++;
      total = 0;
      selected.clear();
      grid.innerHTML = '';
      wrap.classList.add('hidden');
    },
  };
}

export async function runBusy(btnId: string, task: () => Promise<void>): Promise<void> {
  const btn = document.getElementById(btnId) as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = true;
    btn.classList.add('is-busy');
  }
  try {
    await task();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-busy');
    }
  }
}

export interface TapPlacement {
  getPosition: () => { nx: number; ny: number } | null;
  loadPage: (bytes: Uint8Array, pageNum?: number) => void;
  clear: () => void;
}

export function setupTapToPlace(prefix: string): TapPlacement {
  const box = document.getElementById(`${prefix}-tap-box`);
  const canvas = document.getElementById(`${prefix}-tap-canvas`) as HTMLCanvasElement | null;
  const resetBtn = document.getElementById(`${prefix}-tap-reset`);
  const statusEl = document.getElementById(`${prefix}-tap-status`);
  if (!box || !canvas) {
    return { getPosition: () => null, loadPage: () => {}, clear: () => {} };
  }

  let baseCanvas: HTMLCanvasElement | null = null;
  let customPos: { nx: number; ny: number } | null = null;

  const redraw = () => {
    if (!baseCanvas) return;
    canvas.width = baseCanvas.width;
    canvas.height = baseCanvas.height;
    canvas.style.width = baseCanvas.style.width;
    canvas.style.height = baseCanvas.style.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseCanvas, 0, 0);
    if (customPos) {
      const px = customPos.nx * canvas.width;
      const py = customPos.ny * canvas.height;
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 16, py);
      ctx.lineTo(px + 16, py);
      ctx.moveTo(px, py - 16);
      ctx.lineTo(px, py + 16);
      ctx.stroke();
      ctx.restore();
      if (statusEl) {
        statusEl.textContent = `Custom (${Math.round(customPos.nx * 100)}%, ${Math.round(customPos.ny * 100)}%)`;
      }
    } else if (statusEl) {
      statusEl.textContent = 'Using preset dropdown';
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!baseCanvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height));
    customPos = { nx, ny };
    redraw();
  });

  resetBtn?.addEventListener('click', () => {
    customPos = null;
    redraw();
  });

  document.getElementById(`${prefix}-clear`)?.addEventListener('click', () => {
    customPos = null;
    baseCanvas = null;
    box.classList.add('hidden');
  });

  return {
    getPosition: () => customPos,
    loadPage: (bytes: Uint8Array, pageNum = 1) => {
      customPos = null;
      const offscreen = document.createElement('canvas');
      void renderPdfPageCanvas(bytes, pageNum, offscreen, 260)
        .then(() => {
          baseCanvas = offscreen;
          box.classList.remove('hidden');
          redraw();
        })
        .catch(() => {
          box.classList.add('hidden');
        });
    },
    clear: () => {
      customPos = null;
      baseCanvas = null;
      box.classList.add('hidden');
    },
  };
}

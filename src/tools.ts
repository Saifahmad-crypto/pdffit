import './site';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { LevelId } from './compressor';
import { onLanguageChange, t } from './i18n';

type PdfLib = typeof import('@cantoo/pdf-lib');
let pdfLibReady: Promise<PdfLib> | null = null;

// pdf-lib is only needed once a tool reads or writes a PDF. Loading it on
// demand keeps the tools page shell light.
function getPdfLib(): Promise<PdfLib> {
  pdfLibReady ??= import('@cantoo/pdf-lib');
  return pdfLibReady;
}

let pdfjsReady: Promise<typeof import('pdfjs-dist')> | null = null;

// Load pdf.js and its worker only when a tool actually needs to read a PDF.
function getPdfjs(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfjsReady) {
    pdfjsReady = import('pdfjs-dist').then(async (pdfjs) => {
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    });
  }
  return pdfjsReady;
}

const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
};

const MAX_FILE_BYTES = 100 * 1024 * 1024;

const isPdf = (file: File) =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

function validatePdfFile(file: File): string | null {
  if (!isPdf(file)) return t('error.notPdf');
  if (file.size === 0) return t('error.empty');
  if (file.size > MAX_FILE_BYTES) return t('error.tooLarge', { size: formatBytes(file.size) });
  return null;
}

function pdfErrorKey(error: unknown): string {
  const name = (error as { name?: string })?.name;
  if (name === 'PasswordException') return 'error.password';
  if (name === 'InvalidPDFException') return 'error.invalidPdf';
  return 'error.unreadable';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showToolError(id: string, message: string) {
  const element = $(id);
  element.textContent = message;
  element.classList.remove('hidden');
}

function hideToolError(id: string) {
  const element = $(id);
  element.textContent = '';
  element.classList.add('hidden');
}

function setStatus(id: string, message: string) {
  $(id).textContent = message;
}

function iconButton(svg: string, label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = svg;
  return button;
}

const ICONS = {
  drag: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="6" cy="4" r="1" fill="currentColor"/><circle cx="10" cy="4" r="1" fill="currentColor"/><circle cx="6" cy="8" r="1" fill="currentColor"/><circle cx="10" cy="8" r="1" fill="currentColor"/><circle cx="6" cy="12" r="1" fill="currentColor"/><circle cx="10" cy="12" r="1" fill="currentColor"/></svg>',
  up: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 12V4m0 0L4.5 7.5M8 4l3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 4v8m0 0 3.5-3.5M8 12 4.5 8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  remove: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  rotate: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5V5h-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  download: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8m0 0 3-3m-3 3L5 7M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

function setupDrop(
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

document.addEventListener('dragover', (event) => event.preventDefault());
document.addEventListener('drop', (event) => event.preventDefault());

// Tabs
type Tool =
  | 'compress'
  | 'merge'
  | 'split'
  | 'pages'
  | 'img2pdf'
  | 'pdf2img'
  | 'imgcompress'
  | 'rotate'
  | 'extract'
  | 'headerfooter'
  | 'crop'
  | 'nup'
  | 'pdf2text'
  | 'pdf2long'
  | 'ocr'
  | 'protect';
const TOOL_IDS: Tool[] = [
  'compress',
  'merge',
  'split',
  'pages',
  'img2pdf',
  'pdf2img',
  'imgcompress',
  'rotate',
  'extract',
  'headerfooter',
  'crop',
  'nup',
  'pdf2text',
  'pdf2long',
  'ocr',
  'protect',
];
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.tool-tab'));
const panels: Record<Tool, HTMLElement> = {
  compress: $('tool-compress'),
  merge: $('tool-merge'),
  split: $('tool-split'),
  pages: $('tool-pages'),
  img2pdf: $('tool-img2pdf'),
  pdf2img: $('tool-pdf2img'),
  imgcompress: $('tool-imgcompress'),
  rotate: $('tool-rotate'),
  extract: $('tool-extract'),
  headerfooter: $('tool-headerfooter'),
  crop: $('tool-crop'),
  nup: $('tool-nup'),
  pdf2text: $('tool-pdf2text'),
  pdf2long: $('tool-pdf2long'),
  ocr: $('tool-ocr'),
  protect: $('tool-protect'),
};

function selectTool(tool: Tool, updateHash = true) {
  for (const tab of tabs) {
    const active = tab.dataset.tool === tool;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const key of Object.keys(panels) as Tool[]) {
    panels[key].classList.toggle('hidden', key !== tool);
  }
  if (updateHash) history.replaceState(null, '', `#${tool}`);
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => selectTool(tab.dataset.tool as Tool));
  tab.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(tab);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = tabs.length - 1;
    }
    if (next < 0) return;
    event.preventDefault();
    const target = tabs[next];
    selectTool(target.dataset.tool as Tool);
    target.focus();
  });
});
const applyHashTool = () => {
  const hashTool = location.hash.slice(1) as Tool;
  if (TOOL_IDS.includes(hashTool)) selectTool(hashTool, false);
};
applyHashTool();
// Ensure exactly one tab is in the tab order, even when there is no hash.
const initialTab = tabs.find((tab) => tab.classList.contains('active')) ?? tabs[0];
if (initialTab) selectTool(initialTab.dataset.tool as Tool, false);
window.addEventListener('hashchange', applyHashTool);

// ---------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------
interface MergeFile {
  id: number;
  file: File;
}

let mergeFiles: MergeFile[] = [];
let mergeNextId = 1;
let mergeOutput: Uint8Array | null = null;

const mergeList = $('merge-list');
const mergeBtn = $<HTMLButtonElement>('merge-btn');
const mergeResult = $('merge-result');
const mergeResultInfo = $('merge-result-info');
const mergeDownload = $<HTMLButtonElement>('merge-download');

function resetMergeResult() {
  mergeOutput = null;
  mergeResult.classList.add('hidden');
  mergeResultInfo.textContent = '';
}

function renderMergeList() {
  mergeList.replaceChildren();
  mergeFiles.forEach((item, index) => {
    const row = document.createElement('li');
    row.className = 'merge-item';
    row.draggable = true;
    row.dataset.index = String(index);

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.innerHTML = ICONS.drag;

    const name = document.createElement('span');
    name.className = 'merge-name';
    name.textContent = item.file.name;
    name.title = item.file.name;

    const size = document.createElement('span');
    size.className = 'merge-size';
    size.textContent = formatBytes(item.file.size);

    const up = iconButton(ICONS.up, 'Move up');
    up.disabled = index === 0;
    up.addEventListener('click', () => moveMerge(index, -1));
    const down = iconButton(ICONS.down, 'Move down');
    down.disabled = index === mergeFiles.length - 1;
    down.addEventListener('click', () => moveMerge(index, 1));
    const remove = iconButton(ICONS.remove, 'Remove');
    remove.addEventListener('click', () => {
      mergeFiles.splice(index, 1);
      resetMergeResult();
      renderMergeList();
    });

    row.append(handle, name, size, up, down, remove);
    attachRowDrag(row, () => index);
    mergeList.append(row);
  });
  mergeBtn.disabled = mergeFiles.length < 2;
}

function moveMerge(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= mergeFiles.length) return;
  [mergeFiles[index], mergeFiles[target]] = [mergeFiles[target], mergeFiles[index]];
  resetMergeResult();
  renderMergeList();
}

let mergeDragIndex: number | null = null;

function attachRowDrag(row: HTMLElement, getIndex: () => number) {
  row.addEventListener('dragstart', (event) => {
    mergeDragIndex = getIndex();
    row.classList.add('dragging');
    event.dataTransfer?.setData('text/plain', String(mergeDragIndex));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  });
  row.addEventListener('dragend', () => {
    mergeDragIndex = null;
    row.classList.remove('dragging');
    mergeList.querySelectorAll('.drag-over').forEach((node) => node.classList.remove('drag-over'));
  });
  row.addEventListener('dragover', (event) => {
    event.preventDefault();
    if (mergeDragIndex !== null && mergeDragIndex !== getIndex()) row.classList.add('drag-over');
  });
  row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
  row.addEventListener('drop', (event) => {
    event.preventDefault();
    row.classList.remove('drag-over');
    if (mergeDragIndex === null) return;
    const target = getIndex();
    if (target === mergeDragIndex) return;
    const [moved] = mergeFiles.splice(mergeDragIndex, 1);
    mergeFiles.splice(target, 0, moved);
    mergeDragIndex = null;
    resetMergeResult();
    renderMergeList();
  });
}

function addMergeFiles(files: File[]) {
  hideToolError('merge-error');
  for (const file of files) {
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('merge-error', `${file.name}: ${invalid}`);
      continue;
    }
    mergeFiles.push({ id: mergeNextId++, file });
  }
  resetMergeResult();
  renderMergeList();
}

async function mergePdfs() {
  if (mergeFiles.length < 2) return;
  hideToolError('merge-error');
  resetMergeResult();
  mergeBtn.disabled = true;
  setStatus('merge-status', 'Merging…');
  try {
    const { PDFDocument } = await getPdfLib();
    const output = await PDFDocument.create();
    let pageCount = 0;
    for (const { file } of mergeFiles) {
      const source = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
      const pages = await output.copyPages(source, source.getPageIndices());
      pages.forEach((page) => output.addPage(page));
      pageCount += pages.length;
    }
    const bytes = await output.save();
    mergeOutput = bytes;
    mergeResultInfo.textContent = `${formatBytes(bytes.length)} · ${pageCount} pages`;
    mergeResult.classList.remove('hidden');
  } catch {
    showToolError(
      'merge-error',
      'Could not merge these PDFs. One of them may be encrypted, damaged or unsupported.',
    );
  } finally {
    setStatus('merge-status', '');
    mergeBtn.disabled = mergeFiles.length < 2;
  }
}

setupDrop($('merge-drop'), $<HTMLInputElement>('merge-input'), addMergeFiles);
mergeBtn.addEventListener('click', () => void mergePdfs());
mergeDownload.addEventListener('click', () => {
  if (!mergeOutput) return;
  downloadBlob(new Blob([mergeOutput as BlobPart], { type: 'application/pdf' }), 'pdffit-merged.pdf');
});

// ---------------------------------------------------------------------------
// Split
// ---------------------------------------------------------------------------
interface SplitPart {
  name: string;
  bytes: Uint8Array;
}

let splitFile: File | null = null;
let splitBytes: Uint8Array | null = null;
let splitPageCount = 0;
let splitParts: SplitPart[] = [];

const splitFileEl = $('split-file');
const splitFileName = $('split-file-name');
const splitFilePages = $('split-file-pages');
const splitBtn = $<HTMLButtonElement>('split-btn');
const splitResults = $('split-results');
const splitResultsInfo = $('split-results-info');
const splitList = $('split-list');
const splitRanges = $<HTMLInputElement>('split-ranges');
const splitEvery = $<HTMLInputElement>('split-every');

function clearSplitResults() {
  splitParts = [];
  splitResults.classList.add('hidden');
  splitList.replaceChildren();
  splitResultsInfo.textContent = '';
}

function clearSplitFile() {
  splitFile = null;
  splitBytes = null;
  splitPageCount = 0;
  splitFileEl.classList.add('hidden');
  splitBtn.disabled = true;
  clearSplitResults();
  hideToolError('split-error');
}

async function loadSplitFile(file: File) {
  hideToolError('split-error');
  const invalid = validatePdfFile(file);
  if (invalid) {
    showToolError('split-error', invalid);
    return;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    splitPageCount = doc.numPages;
  } catch (error) {
    showToolError('split-error', t(pdfErrorKey(error)));
    return;
  } finally {
    void task.destroy();
  }
  splitFile = file;
  splitBytes = bytes;
  splitFileName.textContent = file.name;
  splitFilePages.textContent = `${splitPageCount} page${splitPageCount === 1 ? '' : 's'}`;
  splitFileEl.classList.remove('hidden');
  splitBtn.disabled = false;
  splitRanges.placeholder = `1-${Math.min(3, splitPageCount)}, 5…`;
  clearSplitResults();
}

function parseRanges(input: string, total: number): Array<[number, number]> | null {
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

function renderSplitParts() {
  splitList.replaceChildren();
  splitParts.forEach((part) => {
    const row = document.createElement('li');
    row.className = 'merge-item';
    const name = document.createElement('span');
    name.className = 'merge-name';
    name.textContent = part.name;
    const size = document.createElement('span');
    size.className = 'merge-size';
    size.textContent = formatBytes(part.bytes.length);
    const download = iconButton(ICONS.download, 'Download');
    download.addEventListener('click', () =>
      downloadBlob(new Blob([part.bytes as BlobPart], { type: 'application/pdf' }), part.name),
    );
    row.append(name, size, download);
    splitList.append(row);
  });
  splitResultsInfo.textContent = `${splitParts.length} file${splitParts.length === 1 ? '' : 's'} ready`;
  splitResults.classList.remove('hidden');
}

async function splitPdf() {
  if (!splitBytes || !splitFile) return;
  hideToolError('split-error');
  const mode = document.querySelector<HTMLInputElement>('input[name="split-mode"]:checked')?.value;
  let ranges: Array<[number, number]>;
  if (mode === 'every') {
    const every = Math.max(1, Math.floor(Number(splitEvery.value) || 1));
    ranges = [];
    for (let start = 1; start <= splitPageCount; start += every) {
      ranges.push([start, Math.min(splitPageCount, start + every - 1)]);
    }
  } else {
    const parsed = parseRanges(splitRanges.value, splitPageCount);
    if (!parsed) {
      showToolError(
        'split-error',
        `Use page numbers between 1 and ${splitPageCount}, like 1-3, 5, 8-10.`,
      );
      return;
    }
    ranges = parsed;
  }

  splitBtn.disabled = true;
  setStatus('split-status', 'Splitting…');
  try {
    const { PDFDocument } = await getPdfLib();
    const source = await PDFDocument.load(splitBytes);
    const base = splitFile.name.replace(/\.pdf$/i, '');
    const parts: SplitPart[] = [];
    for (const [from, to] of ranges) {
      const output = await PDFDocument.create();
      const indices: number[] = [];
      for (let page = from; page <= to; page++) indices.push(page - 1);
      const copied = await output.copyPages(source, indices);
      copied.forEach((page) => output.addPage(page));
      parts.push({ name: `${base}-${from}-${to}.pdf`, bytes: await output.save() });
    }
    splitParts = parts;
    renderSplitParts();
  } catch {
    showToolError(
      'split-error',
      'Could not split this PDF. It may be encrypted, damaged or unsupported.',
    );
  } finally {
    setStatus('split-status', '');
    splitBtn.disabled = false;
  }
}

async function downloadSplitZip() {
  if (!splitParts.length) return;
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  splitParts.forEach((part) => zip.file(part.name, part.bytes));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  downloadBlob(blob, 'pdffit-split.zip');
}

setupDrop($('split-drop'), $<HTMLInputElement>('split-input'), (files) => void loadSplitFile(files[0]));
$('split-clear').addEventListener('click', clearSplitFile);
splitBtn.addEventListener('click', () => void splitPdf());
$('split-zip').addEventListener('click', () => void downloadSplitZip());

// ---------------------------------------------------------------------------
// Page manager
// ---------------------------------------------------------------------------
interface PageEntry {
  id: number;
  sourceIndex: number;
  rotation: number;
  level: LevelId | null;
  selected: boolean;
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  badge: HTMLElement;
}

let pagesBytes: Uint8Array | null = null;
let pagesFile: File | null = null;
let pagesTask: PDFDocumentLoadingTask | null = null;
let pagesDoc: PDFDocumentProxy | null = null;
let pageEntries: PageEntry[] = [];
let pagesNextId = 1;
let pagesOutput: Uint8Array | null = null;

interface PageSnapshotItem {
  id: number;
  rotation: number;
  level: LevelId | null;
}

const pageEntryById = new Map<number, PageEntry>();
let pageHistory: PageSnapshotItem[][] = [];
let pageHistoryIndex = -1;
const pagesUndo = $<HTMLButtonElement>('pages-undo');
const pagesRedo = $<HTMLButtonElement>('pages-redo');

function pageSnapshot(): PageSnapshotItem[] {
  return pageEntries.map((entry) => ({
    id: entry.id,
    rotation: entry.rotation,
    level: entry.level,
  }));
}

function updateHistoryButtons() {
  pagesUndo.disabled = pageHistoryIndex <= 0;
  pagesRedo.disabled = pageHistoryIndex >= pageHistory.length - 1;
}

function pushPageHistory() {
  pageHistory = pageHistory.slice(0, pageHistoryIndex + 1);
  pageHistory.push(pageSnapshot());
  pageHistoryIndex = pageHistory.length - 1;
  updateHistoryButtons();
}

function applyPageSnapshot(snapshot: PageSnapshotItem[]) {
  cancelEstimate();
  const next: PageEntry[] = [];
  for (const item of snapshot) {
    const entry = pageEntryById.get(item.id);
    if (!entry) continue;
    entry.rotation = item.rotation;
    entry.level = item.level;
    entry.selected = false;
    entry.el.classList.remove('selected');
    entry.canvas.style.transform = `rotate(${entry.rotation}deg)`;
    next.push(entry);
  }
  pageEntries = next;
  pageEntries.forEach((entry) => pageGrid.append(entry.el));
  refreshPageNumbers();
  updatePageBadges();
  updateSelectionInfo();
  pagesInfo.textContent = `${pageEntries.length} page${pageEntries.length === 1 ? '' : 's'}`;
  resetPagesResult();
  scheduleEstimate();
  updateHistoryButtons();
}

pagesUndo.addEventListener('click', () => {
  if (pageHistoryIndex <= 0) return;
  pageHistoryIndex--;
  applyPageSnapshot(pageHistory[pageHistoryIndex]);
});

pagesRedo.addEventListener('click', () => {
  if (pageHistoryIndex >= pageHistory.length - 1) return;
  pageHistoryIndex++;
  applyPageSnapshot(pageHistory[pageHistoryIndex]);
});

const pageGrid = $('page-grid');
const pagesToolbar = $('pages-toolbar');
const pagesInfo = $('pages-info');
const pagesSave = $<HTMLButtonElement>('pages-save');
const pagesResult = $('pages-result');
const pagesResultInfo = $('pages-result-info');
const advancedToggle = $<HTMLInputElement>('pages-advanced-toggle');
const advancedBar = $('pages-advanced');
const defaultLevelSelect = $<HTMLSelectElement>('pages-default-level');
const pagesEstimate = $('pages-estimate');
const pagesSelectedInfo = $('pages-selected-info');
const pagesLevelChips = $('pages-level-chips');

function resetPagesResult() {
  pagesOutput = null;
  pagesResult.classList.add('hidden');
  pagesResultInfo.textContent = '';
}

function resetPages() {
  cancelEstimate();
  void pagesTask?.destroy();
  pagesTask = null;
  pagesDoc = null;
  pagesBytes = null;
  pagesFile = null;
  pageEntries = [];
  pageEntryById.clear();
  pageHistory = [];
  pageHistoryIndex = -1;
  updateHistoryButtons();
  pageGrid.replaceChildren();
  pagesToolbar.classList.add('hidden');
  pagesSave.disabled = false;
  pagesEstimate.textContent = 'Estimated size: —';
  pagesSelectedInfo.textContent = '0 selected';
  pagesLevelChips.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.disabled = true;
  });
  resetPagesResult();
  hideToolError('pages-error');
}

function refreshPageNumbers() {
  pageEntries.forEach((entry, index) => {
    const label = entry.el.querySelector('.page-num');
    if (label) label.textContent = String(index + 1);
    entry.el.dataset.index = String(index);
  });
}

async function renderThumb(page: Awaited<ReturnType<PDFDocumentProxy['getPage']>>, canvas: HTMLCanvasElement) {
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: (150 / base.width) * dpr });
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  page.cleanup();
}

function createPageCard(entry: PageEntry, pageNumber: number): HTMLElement {
  const card = document.createElement('div');
  card.className = 'page-card';
  card.draggable = true;
  card.dataset.index = String(pageNumber - 1);
  card.addEventListener('click', (event) => {
    if (!advancedToggle.checked) return;
    if ((event.target as HTMLElement).closest('button')) return;
    entry.selected = !entry.selected;
    card.classList.toggle('selected', entry.selected);
    updateSelectionInfo();
  });

  const badge = document.createElement('span');
  badge.className = 'page-level-badge inherited';
  badge.textContent = 'L';
  entry.badge = badge;

  const thumb = document.createElement('div');
  thumb.className = 'page-thumb';
  const canvas = document.createElement('canvas');
  thumb.append(canvas);

  const bar = document.createElement('div');
  bar.className = 'page-bar';
  const number = document.createElement('span');
  number.className = 'page-num';
  number.textContent = String(pageNumber);
  const up = iconButton(ICONS.up, 'Move back');
  up.addEventListener('click', () => movePage(entry, -1));
  const down = iconButton(ICONS.down, 'Move forward');
  down.addEventListener('click', () => movePage(entry, 1));
  const rotate = iconButton(ICONS.rotate, 'Rotate 90°');
  rotate.addEventListener('click', () => {
    entry.rotation = (entry.rotation + 90) % 360;
    canvas.style.transform = `rotate(${entry.rotation}deg)`;
    resetPagesResult();
    scheduleEstimate();
    pushPageHistory();
  });
  const remove = iconButton(ICONS.remove, 'Delete page');
  remove.addEventListener('click', () => deletePage(entry));
  bar.append(number, up, down, rotate, remove);

  card.append(badge, thumb, bar);
  entry.el = card;
  entry.canvas = canvas;
  return card;
}

function movePage(entry: PageEntry, delta: number) {
  const index = pageEntries.indexOf(entry);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= pageEntries.length) return;
  [pageEntries[index], pageEntries[target]] = [pageEntries[target], pageEntries[index]];
  pageEntries.forEach((item) => pageGrid.append(item.el));
  refreshPageNumbers();
  resetPagesResult();
  pushPageHistory();
}

function deletePage(entry: PageEntry) {
  pageEntries = pageEntries.filter((item) => item !== entry);
  entry.el.remove();
  refreshPageNumbers();
  pagesInfo.textContent = `${pageEntries.length} page${pageEntries.length === 1 ? '' : 's'}`;
  resetPagesResult();
  updateSelectionInfo();
  scheduleEstimate();
  pushPageHistory();
}

let pagesDragIndex: number | null = null;

function attachPageDrag() {
  for (const card of Array.from(pageGrid.querySelectorAll<HTMLElement>('.page-card'))) {
    card.addEventListener('dragstart', (event) => {
      pagesDragIndex = Number(card.dataset.index);
      card.classList.add('dragging');
      event.dataTransfer?.setData('text/plain', String(pagesDragIndex));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      pagesDragIndex = null;
      card.classList.remove('dragging');
      pageGrid.querySelectorAll('.drag-over').forEach((node) => node.classList.remove('drag-over'));
    });
    card.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (pagesDragIndex !== null && Number(card.dataset.index) !== pagesDragIndex) {
        card.classList.add('drag-over');
      }
    });
    card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
    card.addEventListener('drop', (event) => {
      event.preventDefault();
      card.classList.remove('drag-over');
      if (pagesDragIndex === null) return;
      const target = Number(card.dataset.index);
      if (target === pagesDragIndex) return;
      const [moved] = pageEntries.splice(pagesDragIndex, 1);
      pageEntries.splice(target, 0, moved);
      pagesDragIndex = null;
      pageEntries.forEach((entry) => pageGrid.append(entry.el));
      refreshPageNumbers();
      resetPagesResult();
      pushPageHistory();
    });
  }
}

function currentDefaultLevel(): LevelId {
  return defaultLevelSelect.value as LevelId;
}

function levelShortName(level: LevelId): string {
  return level === 'light' ? 'L' : level === 'balanced' ? 'B' : level === 'strong' ? 'S' : 'E';
}

function updatePageBadges() {
  const fallback = currentDefaultLevel();
  for (const entry of pageEntries) {
    const effective = entry.level ?? fallback;
    entry.badge.textContent = levelShortName(effective);
    entry.badge.classList.toggle('inherited', entry.level === null);
    entry.badge.title = entry.level
      ? `${t(`level.${effective}.name`)} (assigned)`
      : `${t(`level.${effective}.name`)} (default)`;
  }
}

function updateSelectionInfo() {
  const count = pageEntries.filter((entry) => entry.selected).length;
  pagesSelectedInfo.textContent = `${count} selected`;
  pagesLevelChips.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.disabled = count === 0;
  });
}

let estimateTimer: number | undefined;
let estimateToken = 0;

function cancelEstimate() {
  estimateToken++;
  window.clearTimeout(estimateTimer);
}

function scheduleEstimate() {
  cancelEstimate();
  if (!advancedToggle.checked || !pagesDoc || !pageEntries.length) {
    pagesEstimate.textContent = 'Estimated size: —';
    return;
  }
  estimateTimer = window.setTimeout(() => void runEstimate(), 400);
}

async function renderPageJpeg(
  doc: PDFDocumentProxy,
  pageNumber: number,
  dpi: number,
  quality: number,
  extraRotation = 0,
): Promise<{ jpeg: Uint8Array; widthPt: number; heightPt: number }> {
  const page = await doc.getPage(pageNumber);
  try {
    const rotation = (page.rotate + extraRotation) % 360;
    const base = page.getViewport({ scale: 1, rotation });
    const viewport = page.getViewport({ scale: dpi / 72, rotation });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas is unavailable');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) throw new Error('Could not encode page');
    return {
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      widthPt: base.width,
      heightPt: base.height,
    };
  } finally {
    page.cleanup();
  }
}

async function runEstimate() {
  const doc = pagesDoc;
  if (!doc || !pagesBytes) return;
  const token = ++estimateToken;
  const fallback = currentDefaultLevel();
  const baseline = pagesBytes.length / Math.max(1, pageEntries.length);
  let total = 0;
  for (const [index, entry] of pageEntries.entries()) {
    if (token !== estimateToken) return;
    const level = entry.level ?? fallback;
    if (level === 'light') {
      total += baseline;
    } else {
      pagesEstimate.textContent = `Estimating ${index + 1}/${pageEntries.length}…`;
      const { LEVELS } = await import('./compressor');
      const settings = LEVELS[level];
      const rendered = await renderPageJpeg(
        doc,
        entry.sourceIndex + 1,
        settings.dpi,
        settings.quality,
        entry.rotation,
      );
      // JPEG data plus a small allowance for the page object.
      total += rendered.jpeg.length + 900;
    }
  }
  if (token !== estimateToken) return;
  pagesEstimate.textContent = `Estimated size: ~${formatBytes(total)}`;
}

async function loadPagesFile(file: File) {
  hideToolError('pages-error');
  const invalid = validatePdfFile(file);
  if (invalid) {
    showToolError('pages-error', invalid);
    return;
  }
  resetPages();
  const bytes = new Uint8Array(await file.arrayBuffer());
  pagesBytes = bytes;
  pagesFile = file;
  const pdfjs = await getPdfjs();
  pagesTask = pdfjs.getDocument({ data: bytes.slice() });
  try {
    pagesDoc = await pagesTask.promise;
  } catch (error) {
    pagesTask = null;
    pagesBytes = null;
    pagesFile = null;
    showToolError('pages-error', t(pdfErrorKey(error)));
    return;
  }

  const total = pagesDoc.numPages;
  pagesToolbar.classList.remove('hidden');
  pagesSave.disabled = true;
  pagesInfo.textContent = `Rendering 0/${total}…`;

  for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
    const entry: PageEntry = {
      id: pagesNextId++,
      sourceIndex: pageNumber - 1,
      rotation: 0,
      level: null,
      selected: false,
      el: document.createElement('div'),
      canvas: document.createElement('canvas'),
      badge: document.createElement('span'),
    };
    const card = createPageCard(entry, pageNumber);
    pageEntries.push(entry);
    pageEntryById.set(entry.id, entry);
    pageGrid.append(card);
    pagesInfo.textContent = `Rendering ${pageNumber}/${total}…`;
    const page = await pagesDoc.getPage(pageNumber);
    await renderThumb(page, entry.canvas);
    if (pageNumber % 3 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }

  pagesInfo.textContent = `${total} page${total === 1 ? '' : 's'}`;
  pagesSave.disabled = false;
  attachPageDrag();
  updateSelectionInfo();
  updatePageBadges();
  scheduleEstimate();
  pageHistory = [pageSnapshot()];
  pageHistoryIndex = 0;
  updateHistoryButtons();
}

async function savePages() {
  if (!pagesBytes || !pageEntries.length) return;
  hideToolError('pages-error');
  resetPagesResult();
  cancelEstimate();
  pagesSave.disabled = true;
  pagesInfo.textContent = 'Saving…';
  const useLevels = advancedToggle.checked;
  const fallback = currentDefaultLevel();
  try {
    const { PDFDocument, degrees } = await getPdfLib();
    const source = await PDFDocument.load(pagesBytes);
    const output = await PDFDocument.create();
    for (const [index, entry] of pageEntries.entries()) {
      const level = useLevels ? (entry.level ?? fallback) : 'light';
      pagesInfo.textContent = `Saving ${index + 1}/${pageEntries.length}…`;
      if (level === 'light') {
        const [copied] = await output.copyPages(source, [entry.sourceIndex]);
        const extra = entry.rotation;
        if (extra) copied.setRotation(degrees((copied.getRotation().angle + extra) % 360));
        output.addPage(copied);
      } else {
        const doc = pagesDoc;
        if (!doc) throw new Error('PDF is no longer loaded');
        const { LEVELS } = await import('./compressor');
        const settings = LEVELS[level];
        const rendered = await renderPageJpeg(
          doc,
          entry.sourceIndex + 1,
          settings.dpi,
          settings.quality,
          entry.rotation,
        );
        const image = await output.embedJpg(rendered.jpeg);
        const page = output.addPage([rendered.widthPt, rendered.heightPt]);
        page.drawImage(image, {
          x: 0,
          y: 0,
          width: rendered.widthPt,
          height: rendered.heightPt,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const bytes = await output.save();
    pagesOutput = bytes;
    pagesResultInfo.textContent = `${formatBytes(bytes.length)} · ${pageEntries.length} pages`;
    pagesResult.classList.remove('hidden');
  } catch {
    showToolError('pages-error', 'Could not save this PDF. It may be encrypted or damaged.');
  } finally {
    pagesSave.disabled = false;
    pagesInfo.textContent = `${pageEntries.length} page${pageEntries.length === 1 ? '' : 's'}`;
    scheduleEstimate();
  }
}

setupDrop($('pages-drop'), $<HTMLInputElement>('pages-input'), (files) => void loadPagesFile(files[0]));
$('pages-reset').addEventListener('click', resetPages);

advancedToggle.addEventListener('change', () => {
  advancedBar.classList.toggle('hidden', !advancedToggle.checked);
  pageGrid.classList.toggle('advanced', advancedToggle.checked);
  if (!advancedToggle.checked) {
    for (const entry of pageEntries) {
      entry.selected = false;
      entry.el.classList.remove('selected');
    }
    updateSelectionInfo();
  }
  updatePageBadges();
  scheduleEstimate();
});

defaultLevelSelect.addEventListener('change', () => {
  updatePageBadges();
  scheduleEstimate();
});

pagesLevelChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip || chip.disabled) return;
  const value = chip.dataset.level;
  for (const entry of pageEntries) {
    if (!entry.selected) continue;
    entry.level = value === 'default' ? null : (value as LevelId);
    entry.selected = false;
    entry.el.classList.remove('selected');
  }
  updatePageBadges();
  updateSelectionInfo();
  scheduleEstimate();
  resetPagesResult();
  pushPageHistory();
});

$('pages-select-all').addEventListener('click', () => {
  for (const entry of pageEntries) {
    entry.selected = true;
    entry.el.classList.add('selected');
  }
  updateSelectionInfo();
});

$('pages-clear-selection').addEventListener('click', () => {
  for (const entry of pageEntries) {
    entry.selected = false;
    entry.el.classList.remove('selected');
  }
  updateSelectionInfo();
});
pagesSave.addEventListener('click', () => void savePages());
$('pages-download').addEventListener('click', () => {
  if (!pagesOutput || !pagesFile) return;
  const name = `${pagesFile.name.replace(/\.pdf$/i, '')}-edited.pdf`;
  downloadBlob(new Blob([pagesOutput as BlobPart], { type: 'application/pdf' }), name);
});

// ---------------------------------------------------------------------------
// Images to PDF
// ---------------------------------------------------------------------------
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
    const { compressPdf } = await import('./compressor');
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

// ---------------------------------------------------------------------------
// PDF to images
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Image compressor
// ---------------------------------------------------------------------------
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
const imgcTransparencyNote = document.getElementById('imgc-transparency-note');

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

async function compressImage(
  bitmap: ImageBitmap,
  targetBytes: number,
  format: ImageOutputFormat,
  onProgress: (progress: number) => void,
): Promise<ImageCompressResult> {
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
    context.drawImage(bitmap, 0, 0, width, height);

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
      const result = await compressImage(bitmap, imageCompressTarget, format, (progress) => {
        if (item.refs) {
          item.refs.size.textContent = `${formatBytes(item.file.size)} → ${Math.round(progress * 100)}%`;
        }
      });
      bitmap.close();
      item.resultBlob = result.blob;
      item.resultUrl = URL.createObjectURL(result.blob);
      item.resultWidth = result.width;
      item.resultHeight = result.height;
      item.status = result.reached ? 'done' : 'warn';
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

setupDrop($('imgc-drop'), $<HTMLInputElement>('imgc-input'), addCompressImages);
document.querySelectorAll<HTMLInputElement>('input[name="imgc-format"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    updateTransparencyNote();
  });
});
imgcBtn.addEventListener('click', () => void runImageCompression());
imgcZip.addEventListener('click', () => void downloadCompressedImagesZip());
imgcCustomSize.addEventListener('input', readImageCustomTarget);
imgcChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip || chip.disabled) return;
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

// ---------------------------------------------------------------------------
// Shared helpers for the extra PDF tools
// ---------------------------------------------------------------------------
const MM_TO_PT = 72 / 25.4;

interface SinglePdfState {
  file: File | null;
  bytes: Uint8Array | null;
  pages: number;
}

async function getPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  try {
    const doc = await task.promise;
    return doc.numPages;
  } finally {
    void task.destroy();
  }
}

function expandRanges(ranges: Array<[number, number]>): number[] {
  const indices: number[] = [];
  for (const [from, to] of ranges) {
    for (let page = from; page <= to; page++) indices.push(page - 1);
  }
  return indices;
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'document';
}

function resetToolResult(prefix: string) {
  document.getElementById(`${prefix}-result`)?.classList.add('hidden');
  const info = document.getElementById(`${prefix}-result-info`);
  if (info) info.textContent = '';
}

function setupSinglePdf(
  prefix: string,
  options: { onLoad?: (state: SinglePdfState) => void } = {},
): SinglePdfState {
  const state: SinglePdfState = { file: null, bytes: null, pages: 0 };
  const drop = document.getElementById(`${prefix}-drop`);
  const input = document.getElementById(`${prefix}-input`) as HTMLInputElement | null;
  const fileRow = document.getElementById(`${prefix}-file`);
  const nameEl = document.getElementById(`${prefix}-file-name`);
  const pagesEl = document.getElementById(`${prefix}-file-pages`);
  const clearBtn = document.getElementById(`${prefix}-clear`);
  const button = document.getElementById(`${prefix}-btn`) as HTMLButtonElement | null;
  if (!drop || !input || !fileRow || !nameEl || !pagesEl || !clearBtn || !button) return state;

  async function load(file: File) {
    hideToolError(`${prefix}-error`);
    resetToolResult(prefix);
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError(`${prefix}-error`, invalid);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pages = await getPageCount(bytes);
      state.file = file;
      state.bytes = bytes;
      state.pages = pages;
      nameEl!.textContent = file.name;
      pagesEl!.textContent = `${pages} page${pages === 1 ? '' : 's'}`;
      fileRow!.classList.remove('hidden');
      button!.disabled = false;
      options.onLoad?.(state);
    } catch (error) {
      showToolError(`${prefix}-error`, t(pdfErrorKey(error)));
    }
  }

  function clear() {
    state.file = null;
    state.bytes = null;
    state.pages = 0;
    fileRow!.classList.add('hidden');
    button!.disabled = true;
    hideToolError(`${prefix}-error`);
    resetToolResult(prefix);
  }

  setupDrop(drop, input, (files) => void load(files[0]));
  clearBtn.addEventListener('click', clear);
  return state;
}

async function loadPdf(bytes: Uint8Array) {
  const { PDFDocument } = await getPdfLib();
  return PDFDocument.load(bytes, { ignoreEncryption: true });
}

function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

// ---------------------------------------------------------------------------
// Rotate PDF
// ---------------------------------------------------------------------------
const rotateState = setupSinglePdf('rotate');
{
  const angle = $<HTMLSelectElement>('rotate-angle');
  const scope = $<HTMLSelectElement>('rotate-scope');
  const rangeWrap = $('rotate-range-wrap');
  const range = $<HTMLInputElement>('rotate-range');
  let output: Uint8Array | null = null;
  scope.addEventListener('change', () => {
    rangeWrap.classList.toggle('hidden', scope.value !== 'range');
  });
  $('rotate-btn').addEventListener('click', () => {
    void (async () => {
      if (!rotateState.bytes) return;
      hideToolError('rotate-error');
      resetToolResult('rotate');
      setStatus('rotate-status', 'Rotating…');
      try {
        const doc = await loadPdf(rotateState.bytes);
        const { degrees } = await getPdfLib();
        let indices: number[] | null;
        if (scope.value === 'range') {
          const parsed = parseRanges(range.value, rotateState.pages);
          indices = parsed ? expandRanges(parsed) : null;
        } else {
          indices = doc.getPageIndices();
        }
        if (!indices) {
          showToolError('rotate-error', 'Enter a valid page range, for example 1-3, 5.');
          return;
        }
        const value = Number(angle.value);
        for (const index of indices) {
          const page = doc.getPage(index);
          page.setRotation(degrees((page.getRotation().angle + value) % 360));
        }
        output = await doc.save();
        $('rotate-result-info').textContent = `${formatBytes(output.length)} · ${indices.length} pages`;
        $('rotate-result').classList.remove('hidden');
      } catch {
        showToolError('rotate-error', 'Could not rotate this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('rotate-status', '');
      }
    })();
  });
  $('rotate-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(rotateState.file?.name ?? 'document')}-rotated.pdf`);
  });
}

// ---------------------------------------------------------------------------
// Extract pages
// ---------------------------------------------------------------------------
const extractState = setupSinglePdf('extract');
{
  const range = $<HTMLInputElement>('extract-range');
  let output: Uint8Array | null = null;
  $('extract-btn').addEventListener('click', () => {
    void (async () => {
      if (!extractState.bytes) return;
      hideToolError('extract-error');
      resetToolResult('extract');
      const parsed = parseRanges(range.value, extractState.pages);
      if (!parsed) {
        showToolError('extract-error', 'Enter a valid page range, for example 1-3, 5.');
        return;
      }
      setStatus('extract-status', 'Extracting…');
      try {
        const source = await loadPdf(extractState.bytes);
        const { PDFDocument } = await getPdfLib();
        const outputDoc = await PDFDocument.create();
        const indices = expandRanges(parsed).filter((index) => index >= 0 && index < source.getPageCount());
        const copied = await outputDoc.copyPages(source, indices);
        copied.forEach((page) => outputDoc.addPage(page));
        output = await outputDoc.save();
        $('extract-result-info').textContent = `${formatBytes(output.length)} · ${indices.length} pages`;
        $('extract-result').classList.remove('hidden');
      } catch {
        showToolError('extract-error', 'Could not extract these pages. Check the range and try again.');
      } finally {
        setStatus('extract-status', '');
      }
    })();
  });
  $('extract-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(extractState.file?.name ?? 'document')}-pages.pdf`);
  });
}

// ---------------------------------------------------------------------------
// Header & footer
// ---------------------------------------------------------------------------
const headerFooterState = setupSinglePdf('headerfooter');
{
  let output: Uint8Array | null = null;
  $('headerfooter-btn').addEventListener('click', () => {
    void (async () => {
      if (!headerFooterState.bytes) return;
      hideToolError('headerfooter-error');
      resetToolResult('headerfooter');
      const header = $<HTMLInputElement>('headerfooter-header').value.trim();
      const footer = $<HTMLInputElement>('headerfooter-footer').value.trim();
      if (!header && !footer) {
        showToolError('headerfooter-error', 'Add a header or footer text first.');
        return;
      }
      const size = Math.min(36, Math.max(6, Number($<HTMLInputElement>('headerfooter-size').value) || 10));
      const margin = Math.min(40, Math.max(5, Number($<HTMLInputElement>('headerfooter-margin').value) || 15)) * MM_TO_PT;
      setStatus('headerfooter-status', 'Drawing…');
      try {
        const doc = await loadPdf(headerFooterState.bytes);
        const { StandardFonts, rgb } = await getPdfLib();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const total = doc.getPageCount();
        doc.getPages().forEach((page, index) => {
          const { width, height } = page.getSize();
          const replace = (text: string) =>
            text.replace(/\{page\}/gi, String(index + 1)).replace(/\{total\}/gi, String(total));
          if (header) {
            const text = replace(header);
            const textWidth = font.widthOfTextAtSize(text, size);
            page.drawText(text, {
              x: Math.max(margin, (width - textWidth) / 2),
              y: height - margin - size,
              size,
              font,
              color: rgb(0.25, 0.25, 0.25),
            });
          }
          if (footer) {
            const text = replace(footer);
            const textWidth = font.widthOfTextAtSize(text, size);
            page.drawText(text, {
              x: Math.max(margin, (width - textWidth) / 2),
              y: margin,
              size,
              font,
              color: rgb(0.25, 0.25, 0.25),
            });
          }
        });
        output = await doc.save();
        $('headerfooter-result-info').textContent = `${formatBytes(output.length)} · ${total} pages`;
        $('headerfooter-result').classList.remove('hidden');
      } catch {
        showToolError('headerfooter-error', 'Could not add the header or footer to this PDF.');
      } finally {
        setStatus('headerfooter-status', '');
      }
    })();
  });
  $('headerfooter-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(headerFooterState.file?.name ?? 'document')}-header-footer.pdf`);
    }
  });
}

// ---------------------------------------------------------------------------
// Crop & resize
// ---------------------------------------------------------------------------
const cropState = setupSinglePdf('crop');
{
  const mode = $<HTMLSelectElement>('crop-mode');
  const margins = $('crop-margins');
  const sizeBox = $('crop-size');
  const syncMode = () => {
    margins.classList.toggle('hidden', mode.value !== 'crop');
    sizeBox.classList.toggle('hidden', mode.value !== 'resize');
  };
  mode.addEventListener('change', syncMode);
  syncMode();
  let output: Uint8Array | null = null;
  $('crop-btn').addEventListener('click', () => {
    void (async () => {
      if (!cropState.bytes) return;
      hideToolError('crop-error');
      resetToolResult('crop');
      setStatus('crop-status', 'Applying…');
      try {
        const doc = await loadPdf(cropState.bytes);
        if (mode.value === 'crop') {
          const top = Number($<HTMLInputElement>('crop-top').value) || 0;
          const right = Number($<HTMLInputElement>('crop-right').value) || 0;
          const bottom = Number($<HTMLInputElement>('crop-bottom').value) || 0;
          const left = Number($<HTMLInputElement>('crop-left').value) || 0;
          for (const page of doc.getPages()) {
            const box = page.getMediaBox();
            const width = Math.max(10, box.width - (left + right) * MM_TO_PT);
            const height = Math.max(10, box.height - (top + bottom) * MM_TO_PT);
            page.setCropBox(
              box.x + left * MM_TO_PT,
              box.y + bottom * MM_TO_PT,
              width,
              height,
            );
          }
        } else {
          const targetW = Math.max(20, Number($<HTMLInputElement>('crop-width').value) || 210) * MM_TO_PT;
          const targetH = Math.max(20, Number($<HTMLInputElement>('crop-height').value) || 297) * MM_TO_PT;
          for (const page of doc.getPages()) {
            const width = page.getWidth();
            const height = page.getHeight();
            page.scaleContent(targetW / width, targetH / height);
            page.setSize(targetW, targetH);
          }
        }
        output = await doc.save();
        $('crop-result-info').textContent = `${formatBytes(output.length)} · ${doc.getPageCount()} pages`;
        $('crop-result').classList.remove('hidden');
      } catch {
        showToolError('crop-error', 'Could not crop or resize this PDF. Check the values and try again.');
      } finally {
        setStatus('crop-status', '');
      }
    })();
  });
  $('crop-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(cropState.file?.name ?? 'document')}-cropped.pdf`);
  });
}

// ---------------------------------------------------------------------------
// N-up sheets
// ---------------------------------------------------------------------------
const nupState = setupSinglePdf('nup');
{
  const per = $<HTMLSelectElement>('nup-per');
  const orientation = $<HTMLSelectElement>('nup-orientation');
  let output: Uint8Array | null = null;
  $('nup-btn').addEventListener('click', () => {
    void (async () => {
      if (!nupState.bytes) return;
      hideToolError('nup-error');
      resetToolResult('nup');
      setStatus('nup-status', 'Building sheets…');
      try {
        const source = await loadPdf(nupState.bytes);
        const { PDFDocument } = await getPdfLib();
        const pages = source.getPages();
        const outputDoc = await PDFDocument.create();
        const count = Number(per.value);
        const landscape = orientation.value === 'landscape';
        const sheetW = landscape ? 842 : 595;
        const sheetH = landscape ? 595 : 842;
        const cols = count === 2 ? 2 : 2;
        const rows = count === 2 ? 1 : 2;
        const cellW = sheetW / cols;
        const cellH = sheetH / rows;
        for (let index = 0; index < pages.length; index += count) {
          const sheet = outputDoc.addPage([sheetW, sheetH]);
          for (let slot = 0; slot < count; slot++) {
            const pageIndex = index + slot;
            if (pageIndex >= pages.length) break;
            const embedded = await outputDoc.embedPage(pages[pageIndex]);
            const scale = Math.min(cellW / embedded.width, cellH / embedded.height) * 0.94;
            const width = embedded.width * scale;
            const height = embedded.height * scale;
            const col = slot % cols;
            const row = Math.floor(slot / cols);
            sheet.drawPage(embedded, {
              x: col * cellW + (cellW - width) / 2,
              y: sheetH - (row + 1) * cellH + (cellH - height) / 2,
              width,
              height,
            });
          }
          setStatus('nup-status', `Building sheet ${Math.floor(index / count) + 1}…`);
        }
        output = await outputDoc.save();
        $('nup-result-info').textContent = `${formatBytes(output.length)} · ${outputDoc.getPageCount()} sheets`;
        $('nup-result').classList.remove('hidden');
      } catch {
        showToolError('nup-error', 'Could not build the sheets from this PDF.');
      } finally {
        setStatus('nup-status', '');
      }
    })();
  });
  $('nup-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(nupState.file?.name ?? 'document')}-nup.pdf`);
  });
}

// ---------------------------------------------------------------------------
// PDF to text
// ---------------------------------------------------------------------------
const pdfToTextState = setupSinglePdf('pdf2text');
{
  const outputEl = $<HTMLTextAreaElement>('pdf2text-output');
  const actions = $('pdf2text-actions');
  let text = '';
  $('pdf2text-btn').addEventListener('click', () => {
    void (async () => {
      if (!pdfToTextState.bytes) return;
      hideToolError('pdf2text-error');
      outputEl.classList.add('hidden');
      actions.classList.add('hidden');
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: pdfToTextState.bytes.slice() });
      try {
        const doc = await task.promise;
        const lines: string[] = [];
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          setStatus('pdf2text-status', `Reading ${pageNumber}/${doc.numPages}…`);
          const page = await doc.getPage(pageNumber);
          const content = await page.getTextContent();
          let line = '';
          for (const item of content.items) {
            if (!('str' in item)) continue;
            line += item.str;
            if (item.hasEOL) {
              lines.push(line);
              line = '';
            } else {
              line += ' ';
            }
          }
          if (line.trim()) lines.push(line);
          lines.push('');
          page.cleanup();
        }
        text = lines.join('\n').trim();
        outputEl.value = text || 'No selectable text found. Try the OCR tool for scanned pages.';
        outputEl.classList.remove('hidden');
        actions.classList.remove('hidden');
        setStatus('pdf2text-status', `${text.length.toLocaleString()} characters`);
      } catch (error) {
        showToolError('pdf2text-error', t(pdfErrorKey(error)));
      } finally {
        void task.destroy();
        if (!text) setStatus('pdf2text-status', '');
      }
    })();
  });
  $('pdf2text-copy').addEventListener('click', () => void copyText(text));
  $('pdf2text-download').addEventListener('click', () =>
    downloadText(text, `${baseName(pdfToTextState.file?.name ?? 'document')}.txt`),
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked; the textarea still lets the user copy manually.
  }
}

function downloadText(text: string, name: string) {
  downloadBlob(new Blob([text], { type: 'text/plain' }), name);
}

// ---------------------------------------------------------------------------
// PDF to one long image
// ---------------------------------------------------------------------------
const pdfToLongState = setupSinglePdf('pdf2long');
{
  const format = $<HTMLSelectElement>('pdf2long-format');
  const dpi = $<HTMLSelectElement>('pdf2long-dpi');
  const preview = $<HTMLImageElement>('pdf2long-preview');
  let blob: Blob | null = null;
  let name = 'pdffit-long.png';
  $('pdf2long-btn').addEventListener('click', () => {
    void (async () => {
      if (!pdfToLongState.bytes) return;
      hideToolError('pdf2long-error');
      resetToolResult('pdf2long');
      preview.classList.add('hidden');
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: pdfToLongState.bytes.slice() });
      try {
        const doc = await task.promise;
        // Measure first so the stacked image never exceeds browser canvas limits.
        let totalHeight = 0;
        let maxWidth = 0;
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          totalHeight += base.height;
          maxWidth = Math.max(maxWidth, base.width);
          page.cleanup();
        }
        const requested = Number(dpi.value) / 72;
        const scale = Math.min(requested, 30000 / Math.max(1, totalHeight), 8000 / Math.max(1, maxWidth));
        const canvases: HTMLCanvasElement[] = [];
        let width = 0;
        let height = 0;
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          setStatus('pdf2long-status', `Rendering ${pageNumber}/${doc.numPages}…`);
          const page = await doc.getPage(pageNumber);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const context = canvas.getContext('2d', { alpha: false });
          if (!context) throw new Error('Canvas is unavailable');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvas, canvasContext: context, viewport }).promise;
          canvases.push(canvas);
          width = Math.max(width, canvas.width);
          height += canvas.height;
          page.cleanup();
        }
        setStatus('pdf2long-status', 'Composing…');
        const output = document.createElement('canvas');
        output.width = Math.max(1, width);
        output.height = Math.max(1, height);
        const context = output.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas is unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, output.width, output.height);
        let y = 0;
        for (const canvas of canvases) {
          context.drawImage(canvas, 0, y);
          y += canvas.height;
        }
        const type = format.value === 'png' ? 'image/png' : 'image/jpeg';
        blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, type, 0.9));
        if (!blob) throw new Error('Could not encode the image');
        name = `${baseName(pdfToLongState.file?.name ?? 'document')}.${format.value === 'png' ? 'png' : 'jpg'}`;
        preview.src = URL.createObjectURL(blob);
        preview.classList.remove('hidden');
        $('pdf2long-result-info').textContent = `${formatBytes(blob.size)} · ${output.width}×${output.height}`;
        $('pdf2long-result').classList.remove('hidden');
      } catch {
        showToolError('pdf2long-error', 'Could not build a long image from this PDF.');
      } finally {
        void task.destroy();
        setStatus('pdf2long-status', '');
      }
    })();
  });
  $('pdf2long-download').addEventListener('click', () => {
    if (blob) downloadBlob(blob, name);
  });
}

// ---------------------------------------------------------------------------
// OCR
// ---------------------------------------------------------------------------
{
  const drop = $('ocr-drop');
  const input = $<HTMLInputElement>('ocr-input');
  const fileRow = $('ocr-file');
  const nameEl = $('ocr-file-name');
  const pagesEl = $('ocr-file-pages');
  const button = $<HTMLButtonElement>('ocr-btn');
  const outputEl = $<HTMLTextAreaElement>('ocr-output');
  const actions = $('ocr-actions');
  let file: File | null = null;
  let isPdfFile = false;
  let text = '';

  async function loadOcrFile(next: File) {
    hideToolError('ocr-error');
    outputEl.classList.add('hidden');
    actions.classList.add('hidden');
    const looksPdf = isPdf(next);
    const looksImage = next.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(next.name);
    if (!looksPdf && !looksImage) {
      showToolError('ocr-error', 'Choose a PDF or an image.');
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      showToolError('ocr-error', `That file is ${formatBytes(next.size)}. The limit is 100 MB.`);
      return;
    }
    file = next;
    isPdfFile = looksPdf;
    nameEl.textContent = next.name;
    if (looksPdf) {
      try {
        pagesEl.textContent = `${await getPageCount(new Uint8Array(await next.arrayBuffer()))} pages`;
      } catch (error) {
        showToolError('ocr-error', t(pdfErrorKey(error)));
        return;
      }
    } else {
      pagesEl.textContent = 'Image';
    }
    fileRow.classList.remove('hidden');
    button.disabled = false;
  }

  setupDrop(drop, input, (files) => void loadOcrFile(files[0]));
  $('ocr-clear').addEventListener('click', () => {
    file = null;
    isPdfFile = false;
    fileRow.classList.add('hidden');
    button.disabled = true;
    hideToolError('ocr-error');
    outputEl.classList.add('hidden');
    actions.classList.add('hidden');
  });

  $('ocr-btn').addEventListener('click', () => {
    void (async () => {
      if (!file) return;
      hideToolError('ocr-error');
      outputEl.classList.add('hidden');
      actions.classList.add('hidden');
      button.disabled = true;
      text = '';
      let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | null = null;
      try {
        const language = $<HTMLSelectElement>('ocr-language').value;
        setStatus('ocr-status', 'Loading OCR engine…');
        const { createWorker } = await import('tesseract.js');
        worker = await createWorker(language, 1, {
          logger: (message: { status?: string; progress?: number }) => {
            if (!message.status) return;
            const percent = message.progress ? ` ${Math.round(message.progress * 100)}%` : '';
            setStatus('ocr-status', `${message.status}${percent}`);
          },
        });
        const parts: string[] = [];
        if (isPdfFile) {
          const pdfjs = await getPdfjs();
          const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
          try {
            const doc = await task.promise;
            for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
              setStatus('ocr-status', `Reading page ${pageNumber}/${doc.numPages}…`);
              const page = await doc.getPage(pageNumber);
              const viewport = page.getViewport({ scale: 2 });
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(viewport.width));
              canvas.height = Math.max(1, Math.round(viewport.height));
              const context = canvas.getContext('2d', { alpha: false });
              if (!context) throw new Error('Canvas is unavailable');
              context.fillStyle = '#ffffff';
              context.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvas, canvasContext: context, viewport }).promise;
              const result = await worker!.recognize(canvas);
              parts.push(result.data.text);
              page.cleanup();
            }
          } finally {
            void task.destroy();
          }
        } else {
          const result = await worker.recognize(file);
          parts.push(result.data.text);
        }
        text = parts.join('\n\n').trim();
        outputEl.value = text || 'No text was detected.';
        outputEl.classList.remove('hidden');
        actions.classList.remove('hidden');
        setStatus('ocr-status', `${text.length.toLocaleString()} characters`);
      } catch {
        showToolError('ocr-error', 'OCR failed. Check your connection for the first run and try again.');
      } finally {
        if (worker) await worker.terminate();
        button.disabled = false;
      }
    })();
  });
  $('ocr-copy').addEventListener('click', () => void copyText(text));
  $('ocr-download').addEventListener('click', () =>
    downloadText(text, `${baseName(file?.name ?? 'document')}-ocr.txt`),
  );
}

// ---------------------------------------------------------------------------
// Password-protect PDF
// ---------------------------------------------------------------------------
const protectState = setupSinglePdf('protect');
{
  let output: Uint8Array | null = null;
  $('protect-btn').addEventListener('click', () => {
    void (async () => {
      if (!protectState.bytes) return;
      hideToolError('protect-error');
      resetToolResult('protect');
      const password = $<HTMLInputElement>('protect-password').value;
      const owner = $<HTMLInputElement>('protect-owner').value;
      if (!password) {
        showToolError('protect-error', 'Enter a password first.');
        return;
      }
      setStatus('protect-status', 'Encrypting…');
      try {
        const { PDFDocument: SecurePDFDocument } = await getPdfLib();
        const doc = await SecurePDFDocument.load(protectState.bytes);
        doc.encrypt({
          userPassword: password,
          ownerPassword: owner || password,
          algorithm: 'AES-256',
        });
        output = await doc.save();
        $('protect-result-info').textContent = `${formatBytes(output.length)} · AES-256`;
        $('protect-result').classList.remove('hidden');
      } catch {
        showToolError('protect-error', 'Could not encrypt this PDF. It may already be protected.');
      } finally {
        setStatus('protect-status', '');
      }
    })();
  });
  $('protect-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(protectState.file?.name ?? 'document')}-protected.pdf`);
  });
}

// ---------------------------------------------------------------------------
// Paste from the clipboard into the active tool
// ---------------------------------------------------------------------------
document.addEventListener('paste', (event) => {
  const target = event.target as HTMLElement;
  if (target.matches('input, textarea') || target.isContentEditable) return;
  const files: File[] = [];
  for (const item of Array.from(event.clipboardData?.items ?? [])) {
    if (item.kind !== 'file') continue;
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  if (!files.length) return;
  const panel = document.querySelector<HTMLElement>('.tool-panel:not(.hidden)');
  const fileInput = panel?.querySelector<HTMLInputElement>('input[type="file"]');
  if (!fileInput) return;
  event.preventDefault();
  const transfer = new DataTransfer();
  (fileInput.multiple ? files : files.slice(0, 1)).forEach((file) => transfer.items.add(file));
  fileInput.files = transfer.files;
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
});

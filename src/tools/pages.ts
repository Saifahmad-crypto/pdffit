import { $, ICONS, iconButton, formatBytes, validatePdfFile, getPdfjs, pdfErrorKey, setupDrop, hideToolError, showToolError, downloadBlob, getPdfLib, attachToolChain } from './shared';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { LevelId } from '../compressor';
import { t } from '../i18n';

export function setupPages() {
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
    const back = entry.el.querySelector<HTMLButtonElement>('[data-move="back"]');
    const forward = entry.el.querySelector<HTMLButtonElement>('[data-move="forward"]');
    if (back) back.disabled = index === 0;
    if (forward) forward.disabled = index === pageEntries.length - 1;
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
  up.dataset.move = 'back';
  up.addEventListener('click', () => movePage(entry, -1));
  const down = iconButton(ICONS.down, 'Move forward');
  down.dataset.move = 'forward';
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
      const { LEVELS } = await import('../compressor');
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
  refreshPageNumbers();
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
        const { LEVELS } = await import('../compressor');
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
    attachToolChain(
      pagesResult,
      [
        { id: 'compress', label: 'Compress PDF' },
        { id: 'split', label: 'Split' },
        { id: 'protect', label: 'Protect' },
      ],
      () =>
        pagesOutput && pagesFile
          ? { bytes: pagesOutput, name: `${pagesFile.name.replace(/\.pdf$/i, '')}-edited.pdf` }
          : null,
    );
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
}

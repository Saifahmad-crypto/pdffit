import './site';
import type { ColorMode, CompressionResult, LevelId, ProgressUpdate } from './compressor';
import { createFocusTrap } from './focus-trap';
import { runCompression as runCompressionJob } from './compress-client';
import type { CompressionJob } from './compress-client';
import { getLang, onLanguageChange, setLang, t } from './i18n';import { PDF_EXAM_PRESETS, findPdfExamPreset } from './exam-presets';
import { saveHandoffFile, takeHandoffFile } from './handoff';
import {
  askPassword,
  isIncorrectPassword,
  isPasswordDialogOpen,
  isPasswordError,
} from './password';
import { Previewer, renderPdfPage, warmPdfjs } from './preview';
import type { PreviewView } from './preview';
import { formatPageRange, parsePageRange } from './page-range';
import { addHistory, clearHistory, listHistory, type HistoryEntry } from './history';

const MAX_FILE_BYTES = 100 * 1024 * 1024;

const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
};

const hero = $('hero');
const features = $('features');
const dropzone = $('dropzone');
const fileInput = $<HTMLInputElement>('file-input');
const heroError = $('hero-error');
const workspace = $('workspace');
const backBtn = $<HTMLButtonElement>('back-btn');
const removeFileBtn = $<HTMLButtonElement>('remove-file');
const fileName = $('file-name');
const fileSub = $('file-sub');
const fileBreakdown = $('file-breakdown');
const fileWarning = $('file-warning');
const targetChips = $('target-chips');
const customTarget = $('custom-target');
const customSize = $<HTMLInputElement>('custom-size');
const customUnit = $<HTMLSelectElement>('custom-unit');
const pageRangeInput = $<HTMLInputElement>('page-range');
const settingsUndo = $<HTMLButtonElement>('settings-undo');
const levelInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="level"]'));
const modeNote = $('mode-note');
const compressBtn = $<HTMLButtonElement>('compress-btn');
const compressLabel = compressBtn.querySelector('.btn-label') as HTMLElement;
const spinner = compressBtn.querySelector('.spinner') as HTMLElement;
const progress = $('progress');
const progressLabel = $('progress-label');
const progressPct = $('progress-pct');
const cancelBtn = $<HTMLButtonElement>('cancel-btn');
const errorBox = $('error');
const resultBox = $('result');
const qualityPill = $('quality-pill');
const resultMiss = $('result-miss');
const smallestSize = $('smallest-size');
const smallestSettings = $('smallest-settings');
const smallestSuggestions = $('smallest-suggestions');
const colorChips = $('color-chips');
const thresholdRow = $('threshold-row');
const bwThreshold = $<HTMLInputElement>('bw-threshold');
const thresholdValue = $('threshold-value');
const beforeSize = $('before-size');
const afterSize = $('after-size');
const savingsFill = $('savings-fill');
const savingsLabel = $('savings-label');
const qualityNoteEl = $('quality-note');
const downloadBtn = $<HTMLButtonElement>('download-btn');
const downloadLabel = downloadBtn.querySelector('span') as HTMLElement;
const againBtn = $('again-btn');
const tabOriginal = $<HTMLButtonElement>('tab-original');
const tabCompressed = $<HTMLButtonElement>('tab-compressed');
const tabCompare = $<HTMLButtonElement>('tab-compare');
const compareSplit = $('compare-split');
const compareCanvas = $<HTMLCanvasElement>('compare-canvas');
const compareRange = $<HTMLInputElement>('compare-range');
const pageDropOverlay = $('page-drop-overlay');
const sampleBtn = document.getElementById('sample-btn') as HTMLButtonElement | null;
const heroLangToggle = document.getElementById('hero-lang-toggle') as HTMLButtonElement | null;
const localStats = document.getElementById('local-stats');

const historySection = document.getElementById('history') as HTMLElement | null;
const historyList = document.getElementById('history-list') as HTMLElement | null;
const historyClear = document.getElementById('history-clear') as HTMLButtonElement | null;

function historyItem(entry: HistoryEntry): HTMLElement {
  const row = document.createElement('article');
  row.className = 'history-item';
  row.setAttribute('role', 'listitem');

  const info = document.createElement('div');
  info.className = 'history-info';
  const name = document.createElement('div');
  name.className = 'history-name';
  name.textContent = entry.name;
  const meta = document.createElement('div');
  meta.className = 'history-meta';
  const saved = entry.originalBytes > 0
    ? Math.max(0, Math.round((1 - entry.resultBytes / entry.originalBytes) * 100))
    : 0;
  meta.textContent =
    `${formatBytes(entry.originalBytes)} → ${formatBytes(entry.resultBytes)} · ${saved}% smaller` +
    (entry.settings ? ` · ${entry.settings}` : '');
  info.append(name, meta);

  const actions = document.createElement('div');
  actions.className = 'history-actions';

  const download = document.createElement('button');
  download.type = 'button';
  download.className = 'btn ghost small';
  download.textContent = t('history.download');
  download.addEventListener('click', () => downloadBlob(entry.blob, entry.name));

  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'btn ghost small';
  again.textContent = t('history.reopen');
  again.addEventListener('click', () => {
    void handleFile(new File([entry.blob], entry.name, { type: 'application/pdf' }));
  });

  actions.append(download, again);
  row.append(info, actions);
  return row;
}

async function renderHistory() {
  if (!historySection || !historyList) return;
  const entries = await listHistory();
  historySection.classList.toggle('hidden', entries.length === 0);
  historyList.replaceChildren(...entries.map(historyItem));
}

function rememberResult(result: CompressionResult) {
  if (!state.file) return;
  void addHistory({
    name: compressedName(state.file.name, result.targetBytes),
    originalBytes: result.originalBytes,
    resultBytes: result.bytes.length,
    settings: reportSettings(result),
    blob: result.blob,
  }).then(renderHistory);
}

historyClear?.addEventListener('click', () => {
  void clearHistory().then(renderHistory);
});
void renderHistory();

function renderHeroLangToggle() {
  if (!heroLangToggle) return;
  const hindi = getLang() === 'hi';
  heroLangToggle.textContent = hindi ? 'Read in English' : 'हिंदी में पढ़ें';
  heroLangToggle.setAttribute('aria-pressed', String(hindi));
}

heroLangToggle?.addEventListener('click', () => {
  setLang(getLang() === 'hi' ? 'en' : 'hi');
});
onLanguageChange(renderHeroLangToggle);
renderHeroLangToggle();

function renderLocalStats() {
  if (!localStats) return;
  try {
    const count = Number(localStorage.getItem('pdffit-count') || '0');
    if (count > 0) {
      localStats.textContent = t('footer.stats', { count });
    }
  } catch {
    // Storage unavailable.
  }
}

function bumpLocalStats() {
  try {
    const count = Number(localStorage.getItem('pdffit-count') || '0') + 1;
    localStorage.setItem('pdffit-count', String(count));
    renderLocalStats();
  } catch {
    // Storage unavailable.
  }
}
const shortcutBtn = $<HTMLButtonElement>('shortcut-btn');
const shortcutBackdrop = $('shortcut-backdrop');
const shortcutClose = $<HTMLButtonElement>('shortcut-close');
const previewStage = $('preview-stage');
const previewCanvas = $<HTMLCanvasElement>('preview-canvas');
const previewLoading = $('preview-loading');
const pageIndicator = $('page-indicator');
const prevPage = $<HTMLButtonElement>('prev-page');
const nextPage = $<HTMLButtonElement>('next-page');
const fileRow = $('file-row');
const previewPanel = $('preview-panel');
const batchPanel = $('batch');
const batchList = $('batch-list');
const batchTitle = $('batch-title');
const batchRangeNote = $('batch-range-note');
const batchAddMore = $<HTMLButtonElement>('batch-add-more');
const zipBtn = $<HTMLButtonElement>('zip-btn');
const baCompare = $('ba-compare');
const baFrame = $('ba-frame');
const baRange = $<HTMLInputElement>('ba-range');
const baBefore = $<HTMLCanvasElement>('ba-before');
const baAfter = $<HTMLCanvasElement>('ba-after');

const previewer = new Previewer(
  {
    canvas: previewCanvas,
    compareCanvas,
    compareSplit,
    stage: previewStage,
    loading: previewLoading,
    pageIndicator,
    prev: prevPage,
    next: nextPage,
  },
  { rendering: t('preview.rendering'), failed: t('preview.failed') },
);

type Mode = 'target' | 'level';

type Message = { key: string; vars?: Record<string, string | number> };

type BatchStatus = 'queued' | 'working' | 'done' | 'error';

interface BatchItem {
  id: number;
  file: File;
  status: BatchStatus;
  progress: number;
  result: CompressionResult | null;
  errorKey: string | null;
  refs: {
    row: HTMLElement;
    size: HTMLElement;
    status: HTMLElement;
    error: HTMLElement;
    bar: HTMLElement;
    barFill: HTMLElement;
    download: HTMLButtonElement;
    action: HTMLButtonElement;
  } | null;
}

const ICON_X =
  '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>';
const ICON_RETRY =
  '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>';

const state = {
  file: null as File | null,
  bytes: null as Uint8Array | null,
  password: null as string | null,
  pages: 0,
  mode: 'target' as Mode,
  targetBytes: 200 * 1024,
  level: 'balanced' as LevelId,
  result: null as CompressionResult | null,

  busy: false,
  view: 'original' as PreviewView,
  colorMode: 'color' as ColorMode,
  batch: [] as BatchItem[],
  batchMode: false,
};

let lastProgress: ProgressUpdate | null = null;
let lastBatchProgress: { index: number; total: number; update: ProgressUpdate } | null = null;
let activeJob: CompressionJob | null = null;
let cancelCurrentId: number | null = null;
let cancelled = false;
let lastError: Message | null = null;
let lastHeroError: Message | null = null;

// The worker takes ownership of the request buffer (transferable), so the
// original bytes can be detached after a run. Re-read the file when needed.
async function sourceBytes(): Promise<Uint8Array | null> {
  if (state.bytes && state.bytes.byteLength > 0) return state.bytes;
  if (!state.file) return null;
  state.bytes = new Uint8Array(await state.file.arrayBuffer());
  return state.bytes;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Rough per-device ceiling for a single file. The browser exposes RAM only as
// a capped estimate, so treat it as a nudge rather than a hard limit.
function memoryWarningBytes(): number {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const gigabytes = typeof memory === 'number' && memory > 0 ? memory : 4;
  const share = gigabytes * 1024 * 1024 * 1024 * 0.02;
  return Math.min(90 * 1024 * 1024, Math.max(40 * 1024 * 1024, share));
}

function updateMemoryWarning(file: File | null) {
  const show = Boolean(file && file.size > memoryWarningBytes());
  fileWarning.textContent = show ? t('warning.memory') : '';
  fileWarning.classList.toggle('hidden', !show);
}

function safeBaseName(name: string): string {
  const base = name.replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ');
  const cleaned = base
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 90)
    .trim();
  return cleaned || 'document';
}

function targetLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)}MB`;
  }
  if (bytes >= 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${bytes}B`;
}

function compressedName(fileName: string, targetBytes?: number): string {
  const suffix = targetBytes ? targetLabel(targetBytes) : 'compressed';
  return `${safeBaseName(fileName)}-${suffix}.pdf`;
}

function pluralPages(count: number): string {
  return count === 1 ? t('pages.one') : t('pages.other', { count });
}

function showHeroError(message: Message) {
  lastHeroError = message;
  heroError.textContent = t(message.key, message.vars);
  heroError.classList.remove('hidden');
}

function clearHeroError() {
  lastHeroError = null;
  heroError.textContent = '';
  heroError.classList.add('hidden');
}

function showError(message: Message) {
  lastError = message;
  errorBox.textContent = t(message.key, message.vars);
  errorBox.classList.remove('hidden');
}

function clearError() {
  lastError = null;
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function renderFileSub() {
  if (!state.file) {
    fileSub.textContent = t('file.defaultSub');
    return;
  }
  const size = formatBytes(state.file.size);
  fileSub.textContent =
    state.pages > 0 ? t('file.sub', { size, pages: pluralPages(state.pages) }) : t('file.reading', { size });
}

function activeTarget(): number {
  if (state.mode === 'target') return state.targetBytes;
  return 0;
}

/**
 * Pages the user asked to compress. `null` means the whole document. An
 * invalid value is reported separately so the caller can show a friendly error.
 */
function selectedPages(): number[] | null | 'invalid' {
  const raw = pageRangeInput.value.trim();
  if (!raw) return null;
  if (!state.pages) return null;
  return parsePageRange(raw, state.pages) ?? 'invalid';
}

interface StoredSettings {
  mode: Mode;
  targetBytes: number;
  level: LevelId;
  colorMode: ColorMode;
  threshold: number;
  range: string;
}

const SETTINGS_KEY = 'pdffit-settings';
let lastUsedSettings: StoredSettings | null = null;

function currentSettings(): StoredSettings {
  return {
    mode: state.mode,
    targetBytes: state.targetBytes,
    level: state.level,
    colorMode: state.colorMode,
    threshold: Number(bwThreshold.value),
    range: pageRangeInput.value.trim(),
  };
}

function saveSettings(): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings()));
  } catch {
    // Storage unavailable.
  }
}

function applySettings(settings: Partial<StoredSettings>): void {
  if (settings.mode) state.mode = settings.mode;
  if (typeof settings.targetBytes === 'number' && settings.targetBytes > 0) {
    state.targetBytes = settings.targetBytes;
  }
  if (typeof settings.level === 'string') {
    state.level = settings.level;
    levelInputs.forEach((input) => {
      input.checked = input.value === settings.level;
    });
  }
  if (settings.colorMode) {
    state.colorMode = settings.colorMode;
    colorChips.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.mode === settings.colorMode);
    });
    thresholdRow.classList.toggle('hidden', state.colorMode !== 'bw');
  }
  if (typeof settings.threshold === 'number') {
    bwThreshold.value = String(settings.threshold);
    thresholdValue.textContent = bwThreshold.value;
  }
  if (typeof settings.range === 'string') {
    pageRangeInput.value = settings.range;
  }

  targetChips.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.target === String(state.targetBytes));
  });
  const matching = Array.from(targetChips.querySelectorAll<HTMLButtonElement>('.chip')).some(
    (chip) => chip.dataset.target === String(state.targetBytes),
  );
  customTarget.classList.toggle('hidden', matching || state.mode === 'level');
  if (!matching && state.mode === 'target') {
    const custom = targetChips.querySelector<HTMLButtonElement>('[data-target="custom"]');
    custom?.classList.add('active');
    customSize.value = String(Math.max(10, Math.round(state.targetBytes / 1024)));
  }
  updateModeNote();
}

function loadSettings(): void {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    applySettings(JSON.parse(raw) as Partial<StoredSettings>);
  } catch {
    // Ignore malformed or unavailable storage.
  }
}

function noteLastUsedSettings(): void {
  lastUsedSettings = currentSettings();
  settingsUndo.classList.add('hidden');
}

function showUndoIfDifferent(): void {
  if (!lastUsedSettings) return;
  const changed = JSON.stringify(lastUsedSettings) !== JSON.stringify(currentSettings());
  settingsUndo.classList.toggle('hidden', !changed);
}

settingsUndo.addEventListener('click', () => {
  if (!lastUsedSettings) return;
  applySettings(lastUsedSettings);
  saveSettings();
  settingsUndo.classList.add('hidden');
});

function updateModeNote() {
  if (state.mode === 'target') {
    modeNote.textContent =
      state.targetBytes > 0
        ? t('note.target', { size: formatBytes(state.targetBytes) })
        : t('note.invalidTarget');
  } else {
    modeNote.textContent = t(`note.${state.level}`);
  }
}

function selectTarget(chip: HTMLButtonElement | null) {
  state.mode = 'target';
  targetChips.querySelectorAll('.chip').forEach((element) => element.classList.remove('active'));
  chip?.classList.add('active');
  levelInputs.forEach((input) => {
    input.checked = false;
  });
  const isCustom = chip?.dataset.target === 'custom';
  customTarget.classList.toggle('hidden', !isCustom);
  if (isCustom) readCustomTarget();
  else if (chip?.dataset.target) state.targetBytes = Number(chip.dataset.target);
  updateModeNote();
}

function readCustomTarget() {
  const value = Number(customSize.value);
  const unit = Number(customUnit.value);
  state.targetBytes =
    Number.isFinite(value) && value > 0 ? Math.max(10 * 1024, Math.round(value * unit)) : 0;
  updateModeNote();
}

function setBusy(busy: boolean) {
  state.busy = busy;
  compressBtn.disabled = busy;
  compressLabel.textContent = busy ? t('btn.compressing') : t('btn.compress');
  spinner.classList.toggle('hidden', !busy);
  targetChips.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.disabled = busy;
  });
  levelInputs.forEach((input) => {
    input.disabled = busy;
  });
  customSize.disabled = busy;
  customUnit.disabled = busy;
  removeFileBtn.disabled = busy;
  backBtn.disabled = busy;
  cancelBtn.classList.toggle('hidden', !busy);
  updateZipButton();
}

function progressMessage(update: ProgressUpdate): string {
  switch (update.kind) {
    case 'trying':
      return t('progress.trying', {
        dpi: update.dpi,
        quality: Math.round(update.quality * 100),
      });
    case 'rendering':
      return t('progress.rendering', { page: update.page, total: update.total });
    case 'level':
      return t('progress.level', { level: t(`level.${update.level}.name`), dpi: update.dpi });
    case 'targetReached':
    case 'done':
      return t('progress.final');
    default:
      return t(`progress.${update.kind}`);
  }
}

function renderProgress() {
  if (!lastProgress || progress.classList.contains('hidden')) return;
  progressLabel.textContent = progressMessage(lastProgress);
  const pct = Math.round(Math.min(1, Math.max(0, lastProgress.percent)) * 100);
  progressPct.textContent = `${pct}%`;
}

function setProgress(update: ProgressUpdate) {
  lastProgress = update;
  progress.classList.remove('hidden');
  renderProgress();
}

function setView(view: PreviewView) {
  state.view = view;
  const isOriginal = view === 'original';
  const isCompressed = view === 'compressed';
  const isCompare = view === 'compare';
  tabOriginal.classList.toggle('active', isOriginal);
  tabCompressed.classList.toggle('active', isCompressed);
  tabCompare.classList.toggle('active', isCompare);
  tabOriginal.setAttribute('aria-selected', String(isOriginal));
  tabCompressed.setAttribute('aria-selected', String(isCompressed));
  tabCompare.setAttribute('aria-selected', String(isCompare));
  void previewer.setView(view);
}

let compareToken = 0;

function setComparePosition(value: number) {
  baFrame.style.setProperty('--pos', `${Math.min(100, Math.max(0, value))}%`);
}

async function renderCompare(result: CompressionResult) {
  const token = ++compareToken;
  const original = await sourceBytes();
  if (!original) {
    baCompare.classList.add('hidden');
    return;
  }
  try {
    const [beforeOk, afterOk] = await Promise.all([
      renderPdfPage(original, baBefore, { width: 900, password: state.password ?? undefined }),
      renderPdfPage(result.bytes, baAfter, { width: 900 }),
    ]);
    if (token !== compareToken) return;
    if (!beforeOk || !afterOk) {
      baCompare.classList.add('hidden');
      return;
    }
    setComparePosition(Number(baRange.value) || 50);
    baCompare.classList.remove('hidden');
  } catch {
    if (token === compareToken) baCompare.classList.add('hidden');
  }
}

function resetResult() {
  state.result = null;
  compareToken++;
  baCompare.classList.add('hidden');
  resultBox.classList.add('hidden');
  progress.classList.add('hidden');
  tabCompressed.disabled = true;
  tabCompare.disabled = true;
  setView('original');
}

function resetAll() {
  if (state.busy) return;
  exitBatchMode();
  previewer.destroy();
  resetResult();
  state.file = null;
  state.bytes = null;
  state.password = null;
  state.pages = 0;
  fileInput.value = '';
  updateMemoryWarning(null);
  fileBreakdown.replaceChildren();
  fileBreakdown.classList.add('hidden');
  renderFileSub();
  workspace.classList.add('hidden');
  hero.classList.remove('hidden');
  features.classList.remove('hidden');
  hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function validateFile(file: File): Message | null {
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) return { key: 'error.notPdf' };
  if (file.size === 0) return { key: 'error.empty' };
  if (file.size > MAX_FILE_BYTES) {
    return { key: 'error.tooLarge', vars: { size: formatBytes(file.size) } };
  }
  return null;
}

async function handleFile(file: File) {
  clearHeroError();
  clearError();
  exitBatchMode();
  const looksLikeImage =
    file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
  const invalid = validateFile(file);
  if (invalid) {
    if (invalid.key === 'error.notPdf' && looksLikeImage && file.size > 0) {
      await saveHandoffFile(file.name, new Uint8Array(await file.arrayBuffer()), file.type || 'image/jpeg');
      lastHeroError = null;
      heroError.textContent = '';
      const msg = document.createElement('span');
      msg.className = 'handoff-title';
      msg.textContent = `Image detected (${file.name}) · `;
      const actions = document.createElement('span');
      actions.className = 'handoff-actions';
      const compressLink = document.createElement('a');
      compressLink.className = 'handoff-link';
      compressLink.href = './tools.html?handoff=1#imgcompress';
      compressLink.textContent = 'Compress Image (KB) →';
      const examLink = document.createElement('a');
      examLink.className = 'handoff-link-alt';
      examLink.href = './exam-presets';
      examLink.textContent = 'Exam Presets →';
      actions.append(compressLink, examLink);
      heroError.append(msg, actions);
      heroError.classList.remove('hidden');
      return;
    }
    showHeroError(invalid);
    return;
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  // Show the workspace right away with a skeleton preview while pdf.js reads the file.
  state.file = file;
  state.bytes = buffer;
  state.pages = 0;
  fileName.textContent = file.name;
  renderFileSub();
  updateMemoryWarning(file);

  hero.classList.add('hidden');
  features.classList.add('hidden');
  workspace.classList.remove('hidden');
  resetResult();
  updateModeNote();
  compressBtn.disabled = true;
  previewStage.classList.add('is-loading');
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });

  function revertWorkspace() {
    previewStage.classList.remove('is-loading');
    compressBtn.disabled = false;
    state.file = null;
    state.bytes = null;
    state.password = null;
    state.pages = 0;
    updateMemoryWarning(null);
    previewer.destroy();
    workspace.classList.add('hidden');
    hero.classList.remove('hidden');
    features.classList.remove('hidden');
  }

  let pages = 0;
  let password: string | undefined;
  for (;;) {
    try {
      pages = await previewer.load('original', buffer, password);
      state.password = password ?? null;
      break;
    } catch (error) {
      if (isPasswordError(error)) {
        const wrong = password !== undefined && isIncorrectPassword(error);
        const entered = await askPassword(file.name, wrong);
        if (entered === null) {
          revertWorkspace();
          showHeroError({ key: 'error.password' });
          return;
        }
        password = entered;
        continue;
      }
      revertWorkspace();
      const name = (error as { name?: string })?.name;
      showHeroError({
        key: name === 'InvalidPDFException' ? 'error.invalidPdf' : 'error.unreadable',
      });
      return;
    }
  }

  state.pages = pages;
  renderFileSub();
  compressBtn.disabled = false;
  void renderBreakdown();
}

async function renderBreakdown() {
  fileBreakdown.replaceChildren();
  fileBreakdown.classList.add('hidden');
  try {
    const info = await previewer.inspectContent();
    if (!info || !state.file) return;
    const pills: string[] = [];
    if (info.images > 0) {
      const baseText = t('breakdown.images', { count: info.images });
      pills.push(state.pages > info.sampledPages ? `${baseText}+` : baseText);
    } else {
      pills.push(t('breakdown.noImages'));
    }
    pills.push(t(info.hasText ? 'breakdown.text' : 'breakdown.scanned'));
    for (const text of pills) {
      const pill = document.createElement('span');
      pill.className = 'breakdown-pill';
      pill.textContent = text;
      fileBreakdown.append(pill);
    }
    fileBreakdown.classList.remove('hidden');
  } catch {
    // Breakdown is informational only.
  }
}

// Batch compression
function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Large downloads can take a while to start, especially in Safari. Keep the
  // object URL alive long enough for the browser to finish reading it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function updateBatchSummary() {
  const total = state.batch.reduce((sum, item) => sum + item.file.size, 0);
  batchTitle.textContent = t('batch.summary', {
    count: state.batch.length,
    size: formatBytes(total),
  });
}

function updateZipButton() {
  zipBtn.disabled = state.busy || !state.batch.some((item) => item.result);
}

function updateBatchRow(item: BatchItem) {
  if (!item.refs) return;
  const { row, size, status, error, bar, barFill, download, action } = item.refs;
  row.classList.toggle('error', item.status === 'error');
  size.textContent = item.result
    ? `${formatBytes(item.file.size)} → ${formatBytes(item.result.bytes.length)}`
    : formatBytes(item.file.size);
  status.className = `batch-status ${item.status === 'queued' ? '' : item.status}`.trim();
  status.textContent =
    item.status === 'queued'
      ? t('batch.queued')
      : item.status === 'working'
        ? t('btn.compressing')
        : item.status === 'done'
          ? t('progress.done')
          : t('batch.failed');
  error.textContent = item.errorKey ? t(item.errorKey) : '';
  error.classList.toggle('hidden', !item.errorKey);
  bar.classList.toggle('hidden', item.status !== 'working');
  barFill.style.width = `${Math.round(item.progress * 100)}%`;
  download.disabled = !item.result;
  download.setAttribute('aria-label', t('btn.download'));

  const working = item.status === 'working';
  const retryable = item.status === 'error';
  action.classList.toggle('hidden', !working && !retryable);
  // A hidden control should not stay in the tab order, and keeping it disabled
  // also prevents the stale row action from being clicked by mistake.
  action.disabled = !working && !retryable;
  action.innerHTML = working ? ICON_X : ICON_RETRY;
  action.setAttribute('aria-label', working ? t('batch.cancel') : t('batch.retry'));
  action.title = working ? t('batch.cancel') : t('batch.retry');
}

function createBatchRow(item: BatchItem): HTMLElement {
  const row = document.createElement('div');
  row.className = 'batch-item';
  row.setAttribute('role', 'listitem');

  const icon = document.createElement('div');
  icon.className = 'batch-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'PDF';

  const info = document.createElement('div');
  info.className = 'batch-info';
  const name = document.createElement('div');
  name.className = 'batch-name';
  name.textContent = item.file.name;
  name.title = item.file.name;
  const meta = document.createElement('div');
  meta.className = 'batch-meta';
  const status = document.createElement('span');
  status.className = 'batch-status';
  const size = document.createElement('span');
  meta.append(status, size);
  const error = document.createElement('div');
  error.className = 'batch-error hidden';
  const bar = document.createElement('div');
  bar.className = 'batch-bar hidden';
  const barFill = document.createElement('span');
  bar.append(barFill);
  info.append(name, meta, error, bar);

  const download = document.createElement('button');
  download.type = 'button';
  download.className = 'icon-btn';
  download.innerHTML =
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8m0 0 3-3m-3 3L5 7M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>';
  download.disabled = true;
  download.addEventListener('click', () => {
    if (item.result) {
      downloadBlob(item.result.blob, compressedName(item.file.name, item.result.targetBytes));
    }
  });

  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'icon-btn hidden';
  action.addEventListener('click', () => {
    if (item.status === 'working') {
      cancelCurrentId = item.id;
      activeJob?.cancel();
      return;
    }
    if (item.status === 'error') {
      item.status = 'queued';
      item.errorKey = null;
      item.progress = 0;
      updateBatchRow(item);
      if (!state.busy) void runBatch();
    }
  });

  row.append(icon, info, action, download);
  item.refs = { row, size, status, error, bar, barFill, download, action };
  updateBatchRow(item);
  return row;
}

function renderBatchList() {
  batchList.replaceChildren(...state.batch.map((item) => createBatchRow(item)));
}

function renderBatchProgress() {
  if (!lastBatchProgress || progress.classList.contains('hidden')) return;
  const { index, total, update } = lastBatchProgress;
  progressLabel.textContent = `${index}/${total} · ${progressMessage(update)}`;
  const overall = (index - 1 + Math.min(1, Math.max(0, update.percent))) / total;
  const pct = Math.round(overall * 100);
  progressPct.textContent = `${pct}%`;
}

function exitBatchMode() {
  state.batchMode = false;
  state.batch = [];
  lastBatchProgress = null;
  batchPanel.classList.add('hidden');
  batchRangeNote.classList.add('hidden');
  previewPanel.classList.remove('hidden');
  fileRow.classList.remove('hidden');
  batchList.replaceChildren();
  zipBtn.disabled = true;
}

/** Append more PDFs to the current batch without leaving batch mode. */
function addFilesToBatch(files: File[]) {
  if (!files.length || state.busy) return;
  const nextId = state.batch.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const additions = files.map((file, index) => {
    const item: BatchItem = {
      id: nextId + index,
      file,
      status: 'queued',
      progress: 0,
      result: null,
      errorKey: null,
      refs: null,
    };
    const invalid = validateFile(file);
    if (invalid) {
      item.status = 'error';
      item.errorKey = invalid.key;
    }
    return item;
  });
  state.batch.push(...additions);
  renderBatchList();
  updateBatchSummary();
  updateZipButton();
  fileInput.value = '';
  if (!state.busy && state.batch.some((item) => item.status === 'queued')) {
    void runBatch();
  }
}

async function handleFiles(files: File[]) {
  if (!files.length || state.busy) return;
  if (files.length === 1) {
    await handleFile(files[0]);
    return;
  }
  clearHeroError();
  clearError();
  previewer.destroy();
  resetResult();
  state.file = null;
  state.bytes = null;
  state.pages = 0;
  state.batchMode = true;
  state.batch = files.map((file, index) => ({
    id: index + 1,
    file,
    status: 'queued' as BatchStatus,
    progress: 0,
    result: null,
    errorKey: null,
    refs: null,
  }));
  for (const item of state.batch) {
    const invalid = validateFile(item.file);
    if (invalid) {
      item.status = 'error';
      item.errorKey = invalid.key;
    }
  }
  lastBatchProgress = null;
  renderBatchList();
  updateBatchSummary();
  updateZipButton();
  fileRow.classList.add('hidden');
  previewPanel.classList.add('hidden');
  batchPanel.classList.remove('hidden');
  batchRangeNote.classList.toggle('hidden', !pageRangeInput.value.trim());
  progress.classList.add('hidden');
  hero.classList.add('hidden');
  features.classList.add('hidden');
  workspace.classList.remove('hidden');
  fileInput.value = '';
  updateModeNote();
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function runBatch() {
  if (state.busy) return;
  if (state.mode === 'target' && state.targetBytes <= 0) {
    showError({ key: 'note.invalidTarget' });
    return;
  }
  const queue = state.batch.filter((item) => item.status === 'queued');
  if (!queue.length) return;
  clearError();
  cancelled = false;
  cancelCurrentId = null;
  setBusy(true);
  progress.classList.remove('hidden');
  progressLabel.textContent = t('progress.preparing');
  progressPct.textContent = '0%';

  for (const [index, item] of queue.entries()) {
    if (cancelled) break;
    item.status = 'working';
    item.progress = 0;
    updateBatchRow(item);
    const job = runCompressionJob(
      {
        bytes: new Uint8Array(await item.file.arrayBuffer()),
        targetBytes: state.mode === 'target' ? activeTarget() : undefined,
        level: state.mode === 'level' ? state.level : undefined,
        colorMode: state.colorMode,
        threshold: Number(bwThreshold.value),
      },
      (update) => {
        item.progress = update.percent;
        lastBatchProgress = { index: index + 1, total: queue.length, update };
        renderBatchProgress();
        updateBatchRow(item);
      },
    );
    activeJob = job;
    try {
      const result = await job.promise;
      item.result = result;
      item.status = 'done';
      void addHistory({
        name: compressedName(item.file.name, result.targetBytes),
        originalBytes: result.originalBytes,
        resultBytes: result.bytes.length,
        settings: reportSettings(result),
        blob: result.blob,
      }).then(renderHistory);
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') {
        const cancelledRow = cancelCurrentId === item.id;
        cancelCurrentId = null;
        item.status = 'error';
        item.errorKey = 'batch.cancelled';
        updateBatchRow(item);
        // A row-level cancel stops just that file and continues the queue. The
        // global Cancel button stops the whole batch and leaves the remaining
        // files queued so the user can resume deliberately.
        if (!cancelledRow) break;
      } else {
        const code = (error as { code?: string })?.code;
        const known = ['password', 'unreadable', 'canvas', 'encode', 'lossless'];
        item.status = 'error';
        item.errorKey = code && known.includes(code) ? `error.${code}` : 'error.unknown';
      }
    } finally {
      activeJob = null;
    }
    updateBatchRow(item);
    updateZipButton();
    // Yield to the event loop between files so the interface stays responsive.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  setBusy(false);
  progress.classList.add('hidden');
  lastBatchProgress = null;
  updateZipButton();
  // The global Cancel button stops the queue but keeps the batch and any
  // completed results on screen. Remaining files stay queued for a later run.
  const stoppedByUser = cancelled;
  cancelled = false;
  if (!stoppedByUser && state.batch.some((item) => item.status === 'queued')) {
    void runBatch();
  }
}

async function downloadZip() {
  const done = state.batch.filter((item) => item.result);
  if (!done.length) {
    showError({ key: 'batch.zipEmpty' });
    return;
  }
  zipBtn.disabled = true;
  try {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const used = new Set<string>();
    for (const item of done) {
      const base = compressedName(item.file.name, item.result!.targetBytes);
      let name = base;
      let n = 2;
      while (used.has(name.toLowerCase())) {
        name = base.replace(/\.pdf$/i, ` (${n}).pdf`);
        n++;
      }
      used.add(name.toLowerCase());
      zip.file(name, item.result!.bytes);
    }
    // The PDFs are already compressed, so storing them avoids recompression work.
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    downloadBlob(blob, 'pdffit-batch.zip');
  } finally {
    updateZipButton();
  }
}

async function runCompression() {
  if (!state.file || state.busy) return;
  if (state.mode === 'target' && state.targetBytes <= 0) {
    showError({ key: 'note.invalidTarget' });
    return;
  }
  const pages = selectedPages();
  if (pages === 'invalid') {
    showError({ key: 'range.invalid' });
    return;
  }
  const bytes = await sourceBytes();
  if (!bytes) return;
  clearError();
  resetResult();
  noteLastUsedSettings();
  saveSettings();
  cancelled = false;
  setBusy(true);
  setProgress({ kind: 'preparing', percent: 0 });

  const t0 = performance.now();
  const job = runCompressionJob(
    {
      bytes,
      targetBytes: state.mode === 'target' ? activeTarget() : undefined,
      level: state.mode === 'level' ? state.level : undefined,
      colorMode: state.colorMode,
      threshold: Number(bwThreshold.value),
      password: state.password ?? undefined,
      pages: pages ?? undefined,
    },
    (update) => setProgress(update),
  );
  activeJob = job;

  try {
    const result = await job.promise;
    const elapsedSec = ((performance.now() - t0) / 1000).toFixed(1);

    state.result = result;
    const timingEl = document.getElementById('result-timing');
    if (timingEl) timingEl.textContent = `· Done in ${elapsedSec}s`;
    renderResult(result);
    rememberResult(result);

    tabCompressed.disabled = false;
    tabCompare.disabled = false;
    try {
      await previewer.load('compressed', result.bytes);
      setView('compressed');
    } catch {
      setView('original');
      tabCompressed.disabled = true;
      tabCompare.disabled = true;
    }
    void renderCompare(result);
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') return;
    const code = (error as { code?: string })?.code;
    const known = ['password', 'unreadable', 'canvas', 'encode', 'lossless'];
    showError({ key: code && known.includes(code) ? `error.${code}` : 'error.unknown' });
  } finally {
    activeJob = null;
    setBusy(false);
    progress.classList.add('hidden');
    if (cancelled) {
      cancelled = false;
      resetAll();
    }
  }
}

function qualityBucket(
  result: CompressionResult,
): 'high' | 'good' | 'fair' | 'low' | 'unchanged' | 'text' | 'intact' {
  if (result.mode === 'none') return 'unchanged';
  if (result.mode === 'recompressed') return result.textDetected === false ? 'intact' : 'text';
  if (result.mode === 'lossless') return 'text';
  const dpi = result.dpi ?? 0;
  if (dpi >= 170) return 'high';
  if (dpi >= 130) return 'good';
  if (dpi >= 96) return 'fair';
  return 'low';
}

function suggestTarget(bytes: number): number {
  const presets = [100, 200, 500, 1024, 2048, 5120].map((kb) => kb * 1024);
  const wanted = bytes * 1.25;
  for (const preset of presets) if (preset >= wanted) return preset;
  return Math.ceil(wanted / (1024 * 1024)) * 1024 * 1024;
}

function resultNote(result: CompressionResult): string {
  if (result.mode === 'lossless') return t('quality.lossless');
  if (result.mode === 'recompressed') {
    return result.textDetected === false
      ? t('quality.recompressedNoText')
      : t('quality.recompressed');
  }
  if (result.mode === 'raster') {
    return t('quality.raster', {
      dpi: result.dpi ?? 0,
      quality: Math.round((result.quality ?? 0) * 100),
    });
  }
  return result.targetBytes && result.bytes.length <= result.targetBytes
    ? t('quality.noneFits')
    : t('quality.none');
}

const LEVEL_ORDER: LevelId[] = ['light', 'balanced', 'strong', 'extreme'];

function nextStrongerLevel(): LevelId | null {
  if (state.mode === 'target') return 'extreme';
  const index = LEVEL_ORDER.indexOf(state.level);
  return index >= 0 && index < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[index + 1] : null;
}

function settingsText(result: CompressionResult): string {
  if (result.mode === 'raster') {
    return t('result.settingRaster', {
      dpi: result.dpi ?? 0,
      quality: Math.round((result.quality ?? 0) * 100),
    });
  }
  if (result.mode === 'recompressed') {
    return t('result.settingRecompressed', {
      quality: Math.round((result.quality ?? 0) * 100),
    });
  }
  if (result.mode === 'lossless') return t('result.settingLossless');
  return t('result.settingNone');
}

function renderMiss(result: CompressionResult, after: number) {
  smallestSize.textContent = t('result.smallest', { size: formatBytes(after) });
  smallestSettings.textContent = t('result.settings', { settings: settingsText(result) });
  const suggestions: string[] = [
    t('suggest.largerTarget', { size: formatBytes(suggestTarget(after)) }),
  ];
  const level = nextStrongerLevel();
  if (level) suggestions.push(t('suggest.strongerLevel', { level: t(`level.${level}.name`) }));
  if (state.colorMode === 'color') suggestions.push(t('suggest.grayscale'));
  else if (state.colorMode === 'gray') suggestions.push(t('controls.bw'));
  smallestSuggestions.textContent = t('result.tryNext', { suggestions: suggestions.join(', ') });
}

function renderResult(result: CompressionResult, animate = true) {
  const before = result.originalBytes;
  const after = result.bytes.length;
  const saved = before > 0 ? Math.max(0, 1 - after / before) : 0;

  beforeSize.textContent = formatBytes(before);
  afterSize.textContent = formatBytes(after);
  if (animate) {
    savingsFill.style.width = '0%';
    requestAnimationFrame(() => {
      savingsFill.style.width = `${Math.round(saved * 100)}%`;
    });
    bumpLocalStats();
  } else {
    savingsFill.style.width = `${Math.round(saved * 100)}%`;
  }
  savingsLabel.textContent =
    after >= before
      ? t('result.noReduction')
      : t('result.saved', { percent: Math.round(saved * 100), size: formatBytes(before - after) });

  const missedTarget = result.targetBytes !== undefined && result.reachedTarget === false;
  if (pdfExamSelect?.value && pdfExamNote) {
    const preset = findPdfExamPreset(pdfExamSelect.value);
    if (preset) {
      pdfExamNote.textContent = `${preset.exam}: ${preset.limitLabel}. `;
      const badge = document.createElement('span');
      badge.className = `exam-fit-badge ${missedTarget ? 'warn' : 'pass'}`;
      badge.textContent = missedTarget
        ? `⚠ Above ${preset.targetKb} KB (${formatBytes(after)})`
        : `✔ Fits ${preset.exam} (${formatBytes(after)})`;
      pdfExamNote.append(badge);
      pdfExamNote.classList.remove('hidden');
    }
  }
  const bucket = qualityBucket(result);
  qualityPill.textContent = missedTarget ? t('result.targetMissed') : t(`quality.${bucket}`);
  const pillClass = missedTarget
    ? 'miss'
    : bucket === 'high' || bucket === 'text' || bucket === 'intact' || bucket === 'unchanged'
      ? 'high'
      : bucket;
  qualityPill.className = `quality-pill ${pillClass}`;

  resultMiss.classList.toggle('hidden', !missedTarget);
  if (missedTarget) renderMiss(result, after);
  downloadLabel.textContent = missedTarget ? t('btn.downloadSmallest') : t('btn.download');

  let note = resultNote(result);
  if (result.targetBytes !== undefined && result.reachedTarget) {
    note = t('quality.targetFits', { size: formatBytes(result.targetBytes), note });
  }
  if (result.colorMode === 'gray') {
    note += ` ${t('quality.grayscaleApplied')}`;
  } else if (result.colorMode === 'bw') {
    note += ` ${t('quality.bwApplied', { threshold: result.threshold ?? 128 })}`;
  }
  if (result.pagesCompressed?.length && result.pagesCompressed.length < state.pages) {
    note += ` ${t('range.onlyPages', { pages: formatPageRange(result.pagesCompressed) })}`;
  }
  qualityNoteEl.textContent = note;
  qualityNoteEl.classList.toggle('warn', missedTarget);

  resultBox.classList.remove('hidden');
  if (animate) {
    resultBox.classList.remove('reveal');
    void resultBox.offsetWidth;
    resultBox.classList.add('reveal');
  }
}

function reportSettings(result: CompressionResult): string {
  const parts: string[] = [];
  if (result.mode === 'raster') {
    if (result.dpi) parts.push(`${result.dpi} DPI`);
    if (result.quality) parts.push(`${Math.round(result.quality * 100)}% quality`);
  } else if (result.mode === 'recompressed') {
    parts.push('embedded image recompression');
  } else if (result.mode === 'lossless') {
    parts.push('lossless optimisation');
  } else {
    parts.push('no re-encoding');
  }
  if (state.mode === 'target') parts.push(`target ${formatBytes(state.targetBytes)}`);
  if (result.colorMode === 'bw') parts.push('black & white');
  else if (result.colorMode === 'gray') parts.push('grayscale');
  if (result.pagesCompressed?.length) {
    parts.push(`pages ${formatPageRange(result.pagesCompressed)}`);
  }
  return parts.join(' · ');
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Build a small PNG "before / after" card that can be shared or attached. */
async function buildReportImage(result: CompressionResult): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dark = '#0a0a0a';
  const muted = '#5c5c5c';
  const accent = '#16a34a';
  const before = result.originalBytes;
  const after = result.bytes.length;
  const savedPct = before > 0 ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;

  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, canvas.width, 10);

  ctx.fillStyle = dark;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText('PDFFit', 64, 90);
  ctx.font = '500 26px system-ui, sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('Compression report', 64, 128);

  ctx.fillStyle = dark;
  ctx.font = '700 56px system-ui, sans-serif';
  ctx.fillText(state.file?.name ? state.file.name.slice(0, 42) : 'document.pdf', 64, 210);

  const cards: Array<[string, string, string]> = [
    ['Before', formatBytes(before), '#6b7280'],
    ['After', formatBytes(after), dark],
  ];
  cards.forEach(([label, value, color], index) => {
    const x = 64 + index * 380;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e5e5e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 250, 340, 140, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = muted;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(label, x + 26, 292);
    ctx.fillStyle = color;
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText(value, x + 26, 350);
  });

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(824, 250, 192, 140, 18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 52px system-ui, sans-serif';
  ctx.fillText(`${savedPct}%`, 856, 320);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('smaller', 858, 356);

  ctx.fillStyle = dark;
  ctx.font = '600 24px system-ui, sans-serif';
  const settings = wrapText(ctx, reportSettings(result), 950);
  settings.slice(0, 2).forEach((line, index) => ctx.fillText(line, 64, 450 + index * 34));

  const status =
    result.targetBytes && result.reachedTarget === false
      ? 'Target not reached — this is the smallest result found.'
      : 'Processed 100% in the browser. The file was never uploaded.';
  ctx.fillStyle = result.targetBytes && result.reachedTarget === false ? '#b45309' : muted;
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(status, 64, 545);

  ctx.fillStyle = muted;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('pdffit.vercel.app · Make any file fit.', 64, 588);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

async function shareReport() {
  if (!state.result || !state.file || !reportBtn) return;
  const result = state.result;
  const before = result.originalBytes;
  const after = result.bytes.length;
  const savedPct = before > 0 ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
  const text =
    `PDFFit report\n${state.file.name}\n` +
    `Before: ${formatBytes(before)}\nAfter: ${formatBytes(after)} (${savedPct}% smaller)\n` +
    `Settings: ${reportSettings(result)}\nhttps://pdffit.vercel.app/`;

  const blob = await buildReportImage(result);
  if (!blob) {
    showError({ key: 'error.unknown' });
    return;
  }
  const file = new File([blob], 'pdffit-report.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'PDFFit report', text });
      return;
    }
  } catch {
    // Fall through to download + copy when the share sheet is unavailable.
  }
  downloadBlob(blob, 'pdffit-report.png');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked; the PNG download still works.
  }
  const label = reportBtn.textContent;
  reportBtn.textContent = t('report.saved');
  setTimeout(() => {
    reportBtn.textContent = label ?? t('report.share');
  }, 2500);
}

function downloadResult() {
  if (!state.result || !state.file) return;
  downloadBlob(state.result.blob, compressedName(state.file.name, state.result.targetBytes));
}

// Upload interactions
dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
fileInput.addEventListener('change', () => {
  const files = Array.from(fileInput.files ?? []);
  if (!files.length) return;
  if (state.batchMode) addFilesToBatch(files);
  else void handleFiles(files);
});
dropzone.addEventListener('pointerenter', warmPdfjs, { once: true });
for (const eventName of ['dragenter', 'dragover']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    warmPdfjs();
    dropzone.classList.add('dragging');
  });
}
for (const eventName of ['dragleave', 'dragend']) {
  dropzone.addEventListener(eventName, () => dropzone.classList.remove('dragging'));
}
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (!files.length) return;
  if (state.batchMode) addFilesToBatch(files);
  else void handleFiles(files);
});
let pageDragDepth = 0;
document.addEventListener('dragenter', (event) => {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  warmPdfjs();
  pageDragDepth++;
  if (!state.busy) pageDropOverlay.classList.remove('hidden');
});
document.addEventListener('dragover', (event) => event.preventDefault());
document.addEventListener('dragleave', () => {
  pageDragDepth = Math.max(0, pageDragDepth - 1);
  if (pageDragDepth === 0) pageDropOverlay.classList.add('hidden');
});
document.addEventListener('drop', (event) => {
  event.preventDefault();
  pageDragDepth = 0;
  pageDropOverlay.classList.add('hidden');
  if ((event.target as HTMLElement | null)?.closest('#dropzone')) return;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (!files.length || state.busy) return;
  if (state.batchMode) addFilesToBatch(files);
  else void handleFiles(files);
});

// Paste a PDF straight from the clipboard (Ctrl/Cmd+V).
document.addEventListener('paste', (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.matches('input, textarea') || target.isContentEditable)) return;
  if (state.busy) return;
  const files: File[] = [];
  for (const item of Array.from(event.clipboardData?.items ?? [])) {
    if (item.kind !== 'file') continue;
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  if (!files.length) return;
  event.preventDefault();
  void handleFiles(files);
});

// Controls
const pdfExamSelect = document.getElementById('pdf-exam-preset') as HTMLSelectElement | null;
const pdfExamNote = document.getElementById('pdf-exam-note');

function clearPdfExamPreset() {
  if (pdfExamSelect) pdfExamSelect.value = '';
  if (pdfExamNote) {
    pdfExamNote.textContent = '';
    pdfExamNote.classList.add('hidden');
  }
}

function applyPdfExamPreset(presetId: string) {
  const preset = findPdfExamPreset(presetId);
  if (!preset) {
    clearPdfExamPreset();
    return;
  }
  if (pdfExamSelect) pdfExamSelect.value = preset.id;
  customUnit.value = '1024';
  customSize.value = String(preset.targetKb);
  selectTarget(targetChips.querySelector<HTMLButtonElement>('.chip[data-target="custom"]'));
  if (pdfExamNote) {
    pdfExamNote.textContent = `${preset.exam}: ${preset.limitLabel}. Verify latest official notification before upload.`;
    pdfExamNote.classList.remove('hidden');
  }
}

if (pdfExamSelect) {
  for (const preset of PDF_EXAM_PRESETS) {
    const option = document.createElement('option');
    option.value = preset.id;
    option.textContent = preset.label;
    pdfExamSelect.append(option);
  }
  pdfExamSelect.addEventListener('change', () => applyPdfExamPreset(pdfExamSelect.value));
}

targetChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (chip && !chip.disabled) {
    clearPdfExamPreset();
    selectTarget(chip);
  }
});
customSize.addEventListener('input', () => {
  clearPdfExamPreset();
  readCustomTarget();
});
customUnit.addEventListener('change', () => {
  clearPdfExamPreset();
  readCustomTarget();
});
levelInputs.forEach((input) => {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    clearPdfExamPreset();
    state.mode = 'level';
    state.level = input.value as LevelId;
    targetChips.querySelectorAll('.chip').forEach((chip) => chip.classList.remove('active'));
    customTarget.classList.add('hidden');
    updateModeNote();
  });
});

colorChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip || chip.disabled) return;
  colorChips.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
  chip.classList.add('active');
  state.colorMode = (chip.dataset.mode ?? 'color') as ColorMode;
  thresholdRow.classList.toggle('hidden', state.colorMode !== 'bw');
});

bwThreshold.addEventListener('input', () => {
  thresholdValue.textContent = bwThreshold.value;
});

compressBtn.addEventListener('click', () => void (state.batchMode ? runBatch() : runCompression()));
cancelBtn.addEventListener('click', () => {
  cancelled = true;
  activeJob?.cancel();
});
zipBtn.addEventListener('click', () => void downloadZip());
batchAddMore.addEventListener('click', () => fileInput.click());
baRange.addEventListener('input', () => setComparePosition(Number(baRange.value)));
downloadBtn.addEventListener('click', downloadResult);
const reportBtn = document.getElementById('report-btn') as HTMLButtonElement | null;
reportBtn?.addEventListener('click', () => void shareReport());
againBtn.addEventListener('click', () => {
  // The label says "Compress again", so keep the current file loaded and let
  // the user tweak settings and run another pass.
  resetResult();
  compressBtn.focus();
  compressBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
const printBtn = document.getElementById('print-btn') as HTMLButtonElement | null;
printBtn?.addEventListener('click', () => {
  if (!state.result) return;
  const url = URL.createObjectURL(new Blob([state.result.bytes as BlobPart], { type: 'application/pdf' }));
  const w = window.open(url, '_blank');
  w?.addEventListener('load', () => w.print());
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});
const shareBtn = document.getElementById('share-btn') as HTMLButtonElement | null;
shareBtn?.addEventListener('click', async () => {
  const shareUrl = 'https://pdffit.vercel.app/';
  const shareData = {
    title: 'PDFFit — Make any file fit',
    text: 'Compress PDFs & resize exam photos (SSC, UPSC, NEET) 100% locally in your browser.',
    url: shareUrl,
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shareUrl}`)}`,
      '_blank',
      'noopener',
    );
  } catch {
    // Ignore user-cancelled share sheets.
  }
});
backBtn.addEventListener('click', resetAll);
removeFileBtn.addEventListener('click', resetAll);

tabOriginal.addEventListener('click', () => setView('original'));
tabCompressed.addEventListener('click', () => {
  if (!tabCompressed.disabled) setView('compressed');
});
tabCompare.addEventListener('click', () => {
  if (!tabCompare.disabled) setView('compare');
});
compareRange.addEventListener('input', () => {
  compareSplit.style.setProperty('--split', `${compareRange.value}%`);
});
sampleBtn?.addEventListener('click', async () => {
  if (state.busy) return;
  sampleBtn.disabled = true;
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 960, 540);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(1, '#3b82f6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText('PDFFit Sample Document', 56, 120);
      ctx.font = '24px sans-serif';
      ctx.fillText('Client-side compression preview with embedded image & text.', 56, 172);
    }
    const jpgBytes = await new Promise<Uint8Array>((resolve) =>
      canvas.toBlob(
        async (blob) => resolve(new Uint8Array(await (blob ?? new Blob()).arrayBuffer())),
        'image/jpeg',
        0.95,
      ),
    );
    const img = await doc.embedJpg(jpgBytes);
    for (let i = 1; i <= 2; i++) {
      const page = doc.addPage([595, 842]);
      page.drawText(`PDFFit Sample PDF — Page ${i}`, { x: 48, y: 780, size: 18, font, color: rgb(0.1, 0.1, 0.1) });
      page.drawText(
        'This sample PDF combines selectable text and an embedded high-resolution image.',
        { x: 48, y: 748, size: 11, font, color: rgb(0.3, 0.3, 0.3) },
      );
      page.drawImage(img, { x: 48, y: 420, width: 499, height: 280 });
    }
    const bytes = await doc.save();
    const sampleFile = new File([bytes as BlobPart], 'pdffit-sample.pdf', { type: 'application/pdf' });
    await handleFiles([sampleFile]);
  } finally {
    sampleBtn.disabled = false;
  }
});

renderLocalStats();

// Remember the last settings so a reload keeps the same target/level, and show
// a one-click way back when the user starts changing them again.
loadSettings();
const watchSettings = () => {
  saveSettings();
  showUndoIfDifferent();
};
targetChips.addEventListener('click', watchSettings);
customSize.addEventListener('input', watchSettings);
customUnit.addEventListener('change', watchSettings);
levelInputs.forEach((input) => input.addEventListener('change', watchSettings));
colorChips.addEventListener('click', watchSettings);
bwThreshold.addEventListener('input', watchSettings);
pageRangeInput.addEventListener('input', watchSettings);

// Keyboard shortcuts
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
document.querySelectorAll<HTMLElement>('[data-mod-key]').forEach((element) => {
  element.textContent = isMac ? '⌘' : 'Ctrl';
});

function shortcutsOpen(): boolean {
  return !shortcutBackdrop.classList.contains('hidden');
}

const shortcutsTrap = createFocusTrap(shortcutBackdrop);

function openShortcuts() {
  shortcutBackdrop.classList.remove('hidden');
  document.body.classList.add('has-dialog');
  shortcutsTrap.activate();
  shortcutClose.focus();
}

function closeShortcuts(restoreFocus = true) {
  if (!shortcutsOpen()) return;
  shortcutBackdrop.classList.add('hidden');
  document.body.classList.remove('has-dialog');
  shortcutsTrap.deactivate();
  if (restoreFocus) shortcutBtn.focus();
}

shortcutBtn.addEventListener('click', openShortcuts);
shortcutClose.addEventListener('click', () => closeShortcuts());
shortcutBackdrop.addEventListener('click', (event) => {
  if (event.target === shortcutBackdrop) closeShortcuts();
});

document.addEventListener('keydown', (event) => {
  if (isPasswordDialogOpen()) return;
  const target = event.target as HTMLElement;
  const typing = target.matches('input, select, textarea') || target.isContentEditable;
  const mod = event.ctrlKey || event.metaKey;
  const workspaceOpen = !workspace.classList.contains('hidden');

  if (event.key === 'Escape') {
    if (shortcutsOpen()) {
      event.preventDefault();
      closeShortcuts();
      return;
    }
    if (workspaceOpen && !state.busy) resetAll();
    return;
  }

  if (!typing && !mod && (event.key === '?' || (event.key === '/' && event.shiftKey))) {
    event.preventDefault();
    if (shortcutsOpen()) closeShortcuts(false);
    else openShortcuts();
    return;
  }

  if (mod && !typing && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    fileInput.click();
    return;
  }

  if (mod && event.key === 'Enter') {
    if (workspaceOpen && !compressBtn.disabled) {
      event.preventDefault();
      compressBtn.click();
    }
    return;
  }

  if (mod && !typing && event.key.toLowerCase() === 's') {
    if (state.result) {
      event.preventDefault();
      downloadResult();
    }
    return;
  }

  if (!typing && !mod && !shortcutsOpen() && workspaceOpen) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prevPage.click();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      nextPage.click();
    }
  }
});

// Keep dynamically rendered text in sync with the active language.
onLanguageChange(() => {
  renderFileSub();
  renderLocalStats();
  if (state.file && !state.batchMode) void renderBreakdown();
  updateMemoryWarning(state.file);
  updateModeNote();
  renderProgress();
  if (lastError) errorBox.textContent = t(lastError.key, lastError.vars);
  if (lastHeroError) heroError.textContent = t(lastHeroError.key, lastHeroError.vars);
  if (state.result) renderResult(state.result, false);
  compressLabel.textContent = state.busy ? t('btn.compressing') : t('btn.compress');
  previewer.setLabels({ rendering: t('preview.rendering'), failed: t('preview.failed') });
  if (state.batchMode) {
    updateBatchSummary();
    state.batch.forEach(updateBatchRow);
    renderBatchProgress();
  }
});

compressLabel.textContent = t('btn.compress');
renderFileSub();
selectTarget(targetChips.querySelector<HTMLButtonElement>('.chip.active'));
const initialPreset = new URLSearchParams(location.search).get('preset');
if (initialPreset && findPdfExamPreset(initialPreset)) {
  applyPdfExamPreset(initialPreset);
}

const homeToolsSection = document.getElementById('home-tools');
const homeToolFilters = document.getElementById('home-tool-filters');
homeToolFilters?.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (!chip) return;
  const cat = chip.dataset.cat ?? 'all';
  homeToolFilters.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
  chip.classList.add('active');
  homeToolsSection?.classList.toggle('filtered', cat !== 'all');
  document.querySelectorAll<HTMLElement>('#home-tools .tool-card').forEach((card) => {
    card.classList.toggle('hidden', cat !== 'all' && card.dataset.category !== cat);
  });
});

const homeToolsExpand = document.getElementById('home-tools-expand');
homeToolsExpand?.addEventListener('click', () => {
  if (!homeToolsSection) return;
  const expanded = homeToolsSection.classList.toggle('show-all');
  homeToolsExpand.textContent = expanded ? 'Show top 8 only' : 'Show all on this page';
});

// Web Share Target handoff: the service worker stored the shared file in a cache.
async function loadSharedTarget(): Promise<void> {
  const params = new URLSearchParams(location.search);
  if (params.has('handoff')) {
    history.replaceState(null, '', location.pathname);
    const file = await takeHandoffFile();
    if (file) await handleFiles([file]);
    return;
  }
  if (!params.has('shared')) return;
  history.replaceState(null, '', location.pathname);
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open('pdffit-share');
    const response = await cache.match('share-target-file');
    if (!response) return;
    const blob = await response.blob();
    const name = decodeURIComponent(response.headers.get('X-File-Name') || 'shared.pdf');
    await cache.delete('share-target-file');
    const file = new File([blob], name, { type: blob.type || 'application/pdf' });
    await handleFiles([file]);
  } catch {
    // A failed handoff should never block the normal landing page.
  }
}

void loadSharedTarget();

if ('IntersectionObserver' in window) {
  const revealTargets = document.querySelectorAll<HTMLElement>('.proof-card, .feature');
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  revealTargets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) {
      el.classList.add('is-visible');
    } else {
      el.classList.add('reveal-ready');
      observer.observe(el);
    }
  });
}

if (document.documentElement.dataset.embed && window.self !== window.top) {
  const target = document.querySelector<HTMLElement>('main') ?? document.body;
  let lastHeight = 0;
  const sendHeight = (force = false) => {
    const height = Math.ceil(Math.max(target.getBoundingClientRect().height, target.scrollHeight, document.body.scrollHeight));
    if (height > 0 && (force || height !== lastHeight)) {
      lastHeight = height;
      window.parent.postMessage({ type: 'pdffit-embed-height', height }, location.origin);
    }
  };
  sendHeight(true);
  requestAnimationFrame(() => sendHeight(true));
  const observer = new ResizeObserver(() => sendHeight());
  observer.observe(target);
  observer.observe(document.body);
  window.addEventListener('load', () => sendHeight(true));
  window.addEventListener('message', (event) => {
    if (event.origin === location.origin && (event.data as { type?: string } | null)?.type === 'pdffit-embed-ping') {
      sendHeight(true);
    }
  });
}

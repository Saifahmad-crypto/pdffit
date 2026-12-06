import './site';
import { compressPdf } from './compressor';
import type { CompressionResult, LevelId, ProgressUpdate } from './compressor';
import { onLanguageChange, t } from './i18n';
import { Previewer } from './preview';
import type { PreviewView } from './preview';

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
const targetChips = $('target-chips');
const customTarget = $('custom-target');
const customSize = $<HTMLInputElement>('custom-size');
const customUnit = $<HTMLSelectElement>('custom-unit');
const levelInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="level"]'));
const modeNote = $('mode-note');
const compressBtn = $<HTMLButtonElement>('compress-btn');
const compressLabel = compressBtn.querySelector('.btn-label') as HTMLElement;
const spinner = compressBtn.querySelector('.spinner') as HTMLElement;
const progress = $('progress');
const progressLabel = $('progress-label');
const progressPct = $('progress-pct');
const progressFill = $('progress-fill');
const errorBox = $('error');
const resultBox = $('result');
const qualityPill = $('quality-pill');
const beforeSize = $('before-size');
const afterSize = $('after-size');
const savingsFill = $('savings-fill');
const savingsLabel = $('savings-label');
const qualityNoteEl = $('quality-note');
const downloadBtn = $<HTMLButtonElement>('download-btn');
const againBtn = $('again-btn');
const tabOriginal = $<HTMLButtonElement>('tab-original');
const tabCompressed = $<HTMLButtonElement>('tab-compressed');
const shortcutBtn = $<HTMLButtonElement>('shortcut-btn');
const shortcutBackdrop = $('shortcut-backdrop');
const shortcutClose = $<HTMLButtonElement>('shortcut-close');
const previewStage = $('preview-stage');
const previewCanvas = $<HTMLCanvasElement>('preview-canvas');
const previewLoading = $('preview-loading');
const pageIndicator = $('page-indicator');
const prevPage = $<HTMLButtonElement>('prev-page');
const nextPage = $<HTMLButtonElement>('next-page');

const previewer = new Previewer(
  {
    canvas: previewCanvas,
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

const state = {
  file: null as File | null,
  bytes: null as Uint8Array | null,
  pages: 0,
  mode: 'target' as Mode,
  targetBytes: 200 * 1024,
  level: 'balanced' as LevelId,
  result: null as CompressionResult | null,
  resultUrl: null as string | null,
  busy: false,
  view: 'original' as PreviewView,
};

let lastProgress: ProgressUpdate | null = null;
let lastError: Message | null = null;
let lastHeroError: Message | null = null;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
}

function progressMessage(update: ProgressUpdate): string {
  switch (update.kind) {
    case 'search':
      return t('progress.search', {
        dpi: update.dpi,
        quality: Math.round(update.quality * 100),
        page: update.page,
        total: update.total,
      });
    case 'level':
      return t('progress.level', {
        level: t(`level.${update.level}.name`),
        dpi: update.dpi,
        page: update.page,
        total: update.total,
      });
    default:
      return t(`progress.${update.kind}`);
  }
}

function renderProgress() {
  if (!lastProgress || progress.classList.contains('hidden')) return;
  progressLabel.textContent = progressMessage(lastProgress);
  const pct = Math.round(Math.min(1, Math.max(0, lastProgress.percent)) * 100);
  progressPct.textContent = `${pct}%`;
  progressFill.style.width = `${pct}%`;
}

function setProgress(update: ProgressUpdate) {
  lastProgress = update;
  progress.classList.remove('hidden');
  renderProgress();
}

function setView(view: PreviewView) {
  state.view = view;
  const isOriginal = view === 'original';
  tabOriginal.classList.toggle('active', isOriginal);
  tabCompressed.classList.toggle('active', !isOriginal);
  tabOriginal.setAttribute('aria-selected', String(isOriginal));
  tabCompressed.setAttribute('aria-selected', String(!isOriginal));
  void previewer.setView(view);
}

function resetResult() {
  state.result = null;
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
  state.resultUrl = null;
  resultBox.classList.add('hidden');
  progress.classList.add('hidden');
  tabCompressed.disabled = true;
  setView('original');
}

function resetAll() {
  if (state.busy) return;
  previewer.destroy();
  resetResult();
  state.file = null;
  state.bytes = null;
  state.pages = 0;
  fileInput.value = '';
  renderFileSub();
  workspace.classList.add('hidden');
  hero.classList.remove('hidden');
  features.classList.remove('hidden');
  hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function handleFile(file: File) {
  clearHeroError();
  clearError();
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) {
    showHeroError({ key: 'error.notPdf' });
    return;
  }
  if (file.size === 0) {
    showHeroError({ key: 'error.empty' });
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    showHeroError({ key: 'error.tooLarge', vars: { size: formatBytes(file.size) } });
    return;
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  // Show the workspace right away with a skeleton preview while pdf.js reads the file.
  state.file = file;
  state.bytes = buffer;
  state.pages = 0;
  fileName.textContent = file.name;
  renderFileSub();

  hero.classList.add('hidden');
  features.classList.add('hidden');
  workspace.classList.remove('hidden');
  resetResult();
  updateModeNote();
  compressBtn.disabled = true;
  previewStage.classList.add('is-loading');
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });

  let pages = 0;
  try {
    pages = await previewer.load('original', buffer);
  } catch (error) {
    previewStage.classList.remove('is-loading');
    compressBtn.disabled = false;
    state.file = null;
    state.bytes = null;
    state.pages = 0;
    previewer.destroy();
    workspace.classList.add('hidden');
    hero.classList.remove('hidden');
    features.classList.remove('hidden');
    const name = (error as { name?: string })?.name;
    showHeroError({ key: name === 'PasswordException' ? 'error.password' : 'error.unreadable' });
    return;
  }

  state.pages = pages;
  renderFileSub();
  compressBtn.disabled = false;
}

async function runCompression() {
  if (!state.bytes || !state.file || state.busy) return;
  if (state.mode === 'target' && state.targetBytes <= 0) {
    showError({ key: 'note.invalidTarget' });
    return;
  }
  clearError();
  resetResult();
  setBusy(true);
  setProgress({ kind: 'preparing', percent: 0 });

  try {
    const result = await compressPdf({
      bytes: state.bytes,
      targetBytes: state.mode === 'target' ? activeTarget() : undefined,
      level: state.mode === 'level' ? state.level : undefined,
      onProgress: (update) => setProgress(update),
    });

    state.result = result;
    state.resultUrl = URL.createObjectURL(result.blob);
    renderResult(result);

    tabCompressed.disabled = false;
    try {
      await previewer.load('compressed', result.bytes);
      setView('compressed');
    } catch {
      setView('original');
      tabCompressed.disabled = true;
    }
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') return;
    const code = (error as { code?: string })?.code;
    const known = ['password', 'unreadable', 'canvas', 'encode', 'lossless'];
    showError({ key: code && known.includes(code) ? `error.${code}` : 'error.unknown' });
  } finally {
    setBusy(false);
    progress.classList.add('hidden');
  }
}

function qualityBucket(result: CompressionResult): 'high' | 'good' | 'fair' | 'low' | 'unchanged' | 'text' {
  if (result.mode === 'none') return 'unchanged';
  if (result.mode === 'lossless') return 'text';
  const dpi = result.dpi ?? 0;
  if (dpi >= 170) return 'high';
  if (dpi >= 130) return 'good';
  if (dpi >= 96) return 'fair';
  return 'low';
}

function resultNote(result: CompressionResult): string {
  if (result.mode === 'lossless') return t('quality.lossless');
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

function renderResult(result: CompressionResult, animate = true) {
  const before = result.originalBytes;
  const after = result.bytes.length;
  const saved = before > 0 ? Math.max(0, 1 - after / before) : 0;

  beforeSize.textContent = formatBytes(before);
  afterSize.textContent = formatBytes(after);
  savingsFill.style.width = `${Math.round(saved * 100)}%`;
  savingsLabel.textContent =
    after >= before
      ? t('result.noReduction')
      : t('result.saved', { percent: Math.round(saved * 100), size: formatBytes(before - after) });

  const missedTarget = result.targetBytes !== undefined && result.reachedTarget === false;
  const bucket = qualityBucket(result);
  qualityPill.textContent = missedTarget ? t('result.targetMissed') : t(`quality.${bucket}`);
  const pillClass = missedTarget
    ? 'miss'
    : bucket === 'high' || bucket === 'text' || bucket === 'unchanged'
      ? 'high'
      : bucket;
  qualityPill.className = `quality-pill ${pillClass}`;

  let note = resultNote(result);
  if (result.targetBytes !== undefined) {
    note = result.reachedTarget
      ? t('quality.targetFits', { size: formatBytes(result.targetBytes), note })
      : t('quality.targetMiss', {
          size: formatBytes(result.targetBytes),
          actual: formatBytes(after),
          note,
        });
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

function downloadResult() {
  if (!state.result || !state.file) return;
  const url = state.resultUrl ?? URL.createObjectURL(state.result.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${state.file.name.replace(/\.pdf$/i, '')}-pdffit.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (!state.resultUrl) URL.revokeObjectURL(url);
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
  const file = fileInput.files?.[0];
  if (file) void handleFile(file);
});
for (const eventName of ['dragenter', 'dragover']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add('dragging');
  });
}
for (const eventName of ['dragleave', 'dragend']) {
  dropzone.addEventListener(eventName, () => dropzone.classList.remove('dragging'));
}
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  const file = event.dataTransfer?.files?.[0];
  if (file) void handleFile(file);
});
document.addEventListener('dragover', (event) => event.preventDefault());
document.addEventListener('drop', (event) => event.preventDefault());

// Controls
targetChips.addEventListener('click', (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('.chip');
  if (chip && !chip.disabled) selectTarget(chip);
});
customSize.addEventListener('input', readCustomTarget);
customUnit.addEventListener('change', readCustomTarget);
levelInputs.forEach((input) => {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    state.mode = 'level';
    state.level = input.value as LevelId;
    targetChips.querySelectorAll('.chip').forEach((chip) => chip.classList.remove('active'));
    customTarget.classList.add('hidden');
    updateModeNote();
  });
});

compressBtn.addEventListener('click', () => void runCompression());
downloadBtn.addEventListener('click', downloadResult);
againBtn.addEventListener('click', () => {
  resetResult();
  compressBtn.focus();
  compressBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
backBtn.addEventListener('click', resetAll);
removeFileBtn.addEventListener('click', resetAll);

tabOriginal.addEventListener('click', () => setView('original'));
tabCompressed.addEventListener('click', () => {
  if (!tabCompressed.disabled) setView('compressed');
});

// Keyboard shortcuts
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
document.querySelectorAll<HTMLElement>('[data-mod-key]').forEach((element) => {
  element.textContent = isMac ? '⌘' : 'Ctrl';
});

function shortcutsOpen(): boolean {
  return !shortcutBackdrop.classList.contains('hidden');
}

function openShortcuts() {
  shortcutBackdrop.classList.remove('hidden');
  document.body.classList.add('has-dialog');
  shortcutClose.focus();
}

function closeShortcuts(restoreFocus = true) {
  if (!shortcutsOpen()) return;
  shortcutBackdrop.classList.add('hidden');
  document.body.classList.remove('has-dialog');
  if (restoreFocus) shortcutBtn.focus();
}

shortcutBtn.addEventListener('click', openShortcuts);
shortcutClose.addEventListener('click', () => closeShortcuts());
shortcutBackdrop.addEventListener('click', (event) => {
  if (event.target === shortcutBackdrop) closeShortcuts();
});

document.addEventListener('keydown', (event) => {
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
  updateModeNote();
  renderProgress();
  if (lastError) errorBox.textContent = t(lastError.key, lastError.vars);
  if (lastHeroError) heroError.textContent = t(lastHeroError.key, lastHeroError.vars);
  if (state.result) renderResult(state.result, false);
  compressLabel.textContent = state.busy ? t('btn.compressing') : t('btn.compress');
  previewer.setLabels({ rendering: t('preview.rendering'), failed: t('preview.failed') });
});

compressLabel.textContent = t('btn.compress');
renderFileSub();
selectTarget(targetChips.querySelector<HTMLButtonElement>('.chip.active'));

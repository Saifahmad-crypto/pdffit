import './styles.css';
import { compressPdf, qualityLabel, qualityNote } from './compressor';
import type { CompressionResult, LevelId } from './compressor';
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
const themeToggle = $<HTMLButtonElement>('theme-toggle');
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
const previewStage = $('preview-stage');
const previewCanvas = $<HTMLCanvasElement>('preview-canvas');
const previewLoading = $('preview-loading');
const pageIndicator = $('page-indicator');
const prevPage = $<HTMLButtonElement>('prev-page');
const nextPage = $<HTMLButtonElement>('next-page');

const previewer = new Previewer({
  canvas: previewCanvas,
  stage: previewStage,
  loading: previewLoading,
  pageIndicator,
  prev: prevPage,
  next: nextPage,
});

type Mode = 'target' | 'level';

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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function pluralPages(count: number): string {
  return `${count} page${count === 1 ? '' : 's'}`;
}

function showHeroError(message: string) {
  heroError.textContent = message;
  heroError.classList.remove('hidden');
}

function clearHeroError() {
  heroError.textContent = '';
  heroError.classList.add('hidden');
}

function showError(message: string) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function activeTarget(): number {
  if (state.mode === 'target') return state.targetBytes;
  return 0;
}

function updateModeNote() {
  if (state.mode === 'target') {
    modeNote.textContent = `Smart mode searches resolution and quality until your PDF fits ${formatBytes(state.targetBytes)}.`;
  } else {
    const copy: Record<LevelId, string> = {
      light: 'Light cleans up structure only. Text stays selectable.',
      balanced: 'Balanced re-renders pages at 150 DPI, then keeps whichever result is smaller.',
      strong: 'Strong re-renders pages at 110 DPI for a smaller file.',
      extreme: 'Extreme re-renders pages at 72 DPI. Best for size limits, not for fine print.',
    };
    modeNote.textContent = copy[state.level];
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
  if (!Number.isFinite(value) || value <= 0) {
    state.targetBytes = 0;
    if (state.mode === 'target') modeNote.textContent = 'Enter a target size greater than 0.';
    return;
  }
  state.targetBytes = Math.max(10 * 1024, Math.round(value * unit));
  updateModeNote();
}

function setBusy(busy: boolean) {
  state.busy = busy;
  compressBtn.disabled = busy;
  compressLabel.textContent = busy ? 'Compressing…' : 'Compress PDF';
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

function setProgress(message: string, percent: number) {
  progress.classList.remove('hidden');
  progressLabel.textContent = message;
  const pct = Math.round(Math.min(1, Math.max(0, percent)) * 100);
  progressPct.textContent = `${pct}%`;
  progressFill.style.width = `${pct}%`;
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
    showHeroError('That is not a PDF. Choose a file ending in .pdf.');
    return;
  }
  if (file.size === 0) {
    showHeroError('That PDF is empty.');
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    showHeroError(`That file is ${formatBytes(file.size)}. The limit is 100 MB.`);
    return;
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  let pages = 0;
  try {
    pages = await previewer.load('original', buffer);
  } catch (error) {
    const name = (error as { name?: string })?.name;
    showHeroError(
      name === 'PasswordException'
        ? 'This PDF is password-protected. Remove the password, then try again.'
        : 'This PDF could not be opened. It may be damaged or unsupported.',
    );
    return;
  }

  state.file = file;
  state.bytes = buffer;
  state.pages = pages;
  fileName.textContent = file.name;
  fileSub.textContent = `${formatBytes(file.size)} · ${pluralPages(pages)}`;

  hero.classList.add('hidden');
  features.classList.add('hidden');
  workspace.classList.remove('hidden');
  resetResult();
  updateModeNote();
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function runCompression() {
  if (!state.bytes || !state.file || state.busy) return;
  if (state.mode === 'target' && state.targetBytes <= 0) {
    showError('Enter a target size greater than 0.');
    return;
  }
  clearError();
  resetResult();
  setBusy(true);
  setProgress('Preparing…', 0);

  try {
    const result = await compressPdf({
      bytes: state.bytes,
      targetBytes: state.mode === 'target' ? activeTarget() : undefined,
      level: state.mode === 'level' ? state.level : undefined,
      onProgress: (update) => setProgress(update.message, update.percent),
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
    showError((error as Error)?.message || 'Something went wrong while compressing this PDF.');
  } finally {
    setBusy(false);
    progress.classList.add('hidden');
  }
}

function renderResult(result: CompressionResult) {
  const before = result.originalBytes;
  const after = result.bytes.length;
  const saved = before > 0 ? Math.max(0, 1 - after / before) : 0;

  beforeSize.textContent = formatBytes(before);
  afterSize.textContent = formatBytes(after);
  savingsFill.style.width = `${Math.round(saved * 100)}%`;
  savingsLabel.textContent =
    after >= before ? 'No size reduction' : `Saved ${Math.round(saved * 100)}% · ${formatBytes(before - after)} less`;

  const missedTarget = result.targetBytes !== undefined && result.reachedTarget === false;
  qualityPill.textContent = missedTarget ? 'Target not reached' : qualityLabel(result);
  const qualityClass = (() => {
    if (missedTarget) return 'miss';
    if (result.mode !== 'raster') return 'high';
    const dpi = result.dpi ?? 0;
    if (dpi >= 170) return 'high';
    if (dpi >= 130) return 'good';
    if (dpi >= 96) return 'fair';
    return 'low';
  })();
  qualityPill.className = `quality-pill ${qualityClass}`;

  let note = qualityNote(result);
  if (result.targetBytes !== undefined) {
    if (result.reachedTarget) {
      note = `Fits your ${formatBytes(result.targetBytes)} target. ${note}`;
    } else {
      note = `Could not reach ${formatBytes(result.targetBytes)}. The smallest version is ${formatBytes(
        after,
      )}. ${note}`;
    }
  }
  qualityNoteEl.textContent = note;
  qualityNoteEl.classList.toggle('warn', missedTarget);

  resultBox.classList.remove('hidden');
  resultBox.classList.remove('reveal');
  void resultBox.offsetWidth;
  resultBox.classList.add('reveal');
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

// Theme
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

function setTheme(theme: 'light' | 'dark', persist: boolean) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  if (themeMeta) themeMeta.content = theme === 'dark' ? '#0a0a0a' : '#fafafa';
  if (persist) {
    try {
      localStorage.setItem('pdffit-theme', theme);
    } catch {
      // Storage can be unavailable (for example in strict private modes); the toggle still works for this session.
    }
  }
}

const initialTheme: 'light' | 'dark' = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
setTheme(initialTheme, false);
themeToggle.addEventListener('click', () => {
  const next: 'light' | 'dark' = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next, true);
});

selectTarget(targetChips.querySelector<HTMLButtonElement>('.chip.active'));

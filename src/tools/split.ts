import { $, validatePdfFile, getPdfjs, pdfErrorKey, formatBytes, iconButton, ICONS, setupDrop, setupPagePicker, downloadBlob, getPdfLib, setStatus, hideToolError, showToolError, parseRanges } from './shared';
import { t } from '../i18n';

export function setupSplit() {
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
const splitPicker = setupPagePicker(splitRanges, splitRanges);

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
  splitPicker.clear();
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
  splitPicker.load(bytes, splitPageCount);
  clearSplitResults();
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
}

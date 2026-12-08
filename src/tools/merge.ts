import { $, ICONS, iconButton, formatBytes, validatePdfFile, setupDrop, hideToolError, showToolError, setStatus, getPdfLib, downloadBlob, attachToolChain } from './shared';

export function setupMerge() {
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
    attachToolChain(
      mergeResult,
      [
        { id: 'toc', label: 'Bookmarks / TOC' },
        { id: 'compress', label: 'Compress PDF' },
        { id: 'pages', label: 'Page Manager' },
        { id: 'protect', label: 'Protect' },
      ],
      () => (mergeOutput ? { bytes: mergeOutput, name: 'pdffit-merged.pdf' } : null),
    );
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
}

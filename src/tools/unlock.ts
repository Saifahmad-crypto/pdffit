import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupDrop,
  showToolError,
  validatePdfFile,
} from './shared';

export function setupUnlock() {
  let currentFile: File | null = null;
  let currentBytes: Uint8Array | null = null;
  let output: Uint8Array | null = null;

  const drop = $('unlock-drop');
  const input = $<HTMLInputElement>('unlock-input');
  const fileRow = $('unlock-file');
  const fileName = $('unlock-file-name');
  const fileSize = $('unlock-file-size');
  const clearBtn = $('unlock-clear');
  const btn = $<HTMLButtonElement>('unlock-btn');
  const passwordInput = $<HTMLInputElement>('unlock-password');

  async function load(file: File) {
    hideToolError('unlock-error');
    resetToolResult('unlock');
    output = null;
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('unlock-error', invalid);
      return;
    }
    currentFile = file;
    currentBytes = new Uint8Array(await file.arrayBuffer());
    fileName.textContent = file.name;
    fileSize.textContent = formatBytes(file.size);
    fileRow.classList.remove('hidden');
    btn.disabled = false;
    passwordInput.focus();
  }

  function clear() {
    currentFile = null;
    currentBytes = null;
    output = null;
    passwordInput.value = '';
    fileRow.classList.add('hidden');
    btn.disabled = true;
    hideToolError('unlock-error');
    resetToolResult('unlock');
  }

  setupDrop(drop, input, (files) => void load(files[0]));
  clearBtn.addEventListener('click', clear);

  btn.addEventListener('click', () => {
    void runBusy('unlock-btn', async () => {
      if (!currentBytes) return;
      hideToolError('unlock-error');
      resetToolResult('unlock');
      const password = passwordInput.value;
      setStatus('unlock-status', 'Unlocking…');
      try {
        const { PDFDocument } = await getPdfLib();
        const doc = await PDFDocument.load(currentBytes, { password });
        output = await doc.save();
        const resultEl = $('unlock-result');
        $('unlock-result-info').textContent = `${formatBytes(output.length)} · ${doc.getPageCount()} pages`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'pages', label: 'Page Manager' },
            { id: 'split', label: 'Split' },
          ],
          () => (output ? { bytes: output, name: `${baseName(currentFile?.name ?? 'document')}-unlocked.pdf` } : null),
        );
      } catch {
        showToolError('unlock-error', 'Incorrect password or unsupported PDF encryption.');
      } finally {
        setStatus('unlock-status', '');
        btn.disabled = !currentBytes;
      }
    });
  });

  $('unlock-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(currentFile?.name ?? 'document')}-unlocked.pdf`);
    }
  });
}

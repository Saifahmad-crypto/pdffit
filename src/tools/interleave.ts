import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  runBusy,
  setStatus,
  setupDrop,
  showToolError,
  validatePdfFile,
} from './shared';

export function setupInterleave() {
  const oddDrop = $('interleave-odd-drop');
  const evenDrop = $('interleave-even-drop');
  const oddInput = $<HTMLInputElement>('interleave-odd');
  const evenInput = $<HTMLInputElement>('interleave-even');
  const oddName = $('interleave-odd-name');
  const evenName = $('interleave-even-name');
  const revCheck = $<HTMLInputElement>('interleave-reverse');
  const btn = $<HTMLButtonElement>('interleave-btn');
  const resultEl = $('interleave-result');
  const resultInfo = $('interleave-result-info');
  const downloadBtn = $<HTMLButtonElement>('interleave-download');
  let oddFile: File | null = null;
  let evenFile: File | null = null;
  let output: Uint8Array | null = null;

  const updateBtn = () => {
    btn.disabled = !(oddFile && evenFile);
  };
  setupDrop(oddDrop, oddInput, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('interleave-error', invalid);
      return;
    }
    hideToolError('interleave-error');
    oddFile = file;
    oddName.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });
  setupDrop(evenDrop, evenInput, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('interleave-error', invalid);
      return;
    }
    hideToolError('interleave-error');
    evenFile = file;
    evenName.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });

  btn.addEventListener('click', () => {
    void runBusy('interleave-btn', async () => {
      if (!oddFile || !evenFile) return;
      hideToolError('interleave-error');
      resultEl.classList.add('hidden');
      setStatus('interleave-status', 'Interleaving odd and even pages…');
      try {
        const { PDFDocument } = await getPdfLib();
        const oddDoc = await loadPdf(new Uint8Array(await oddFile.arrayBuffer()));
        const evenDoc = await loadPdf(new Uint8Array(await evenFile.arrayBuffer()));
        const out = await PDFDocument.create();

        const oddIndices = oddDoc.getPageIndices();
        const evenIndices = evenDoc.getPageIndices();
        if (revCheck.checked) evenIndices.reverse();

        const maxLen = Math.max(oddIndices.length, evenIndices.length);
        for (let i = 0; i < maxLen; i++) {
          if (i < oddIndices.length) {
            const [p] = await out.copyPages(oddDoc, [oddIndices[i]]);
            out.addPage(p);
          }
          if (i < evenIndices.length) {
            const [p] = await out.copyPages(evenDoc, [evenIndices[i]]);
            out.addPage(p);
          }
        }

        output = new Uint8Array(await out.save());
        resultInfo.textContent = `Merged ${out.getPageCount()} pages in alternating order · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'pages', label: 'Page Manager' },
          ],
          () => (output ? { bytes: output, name: 'duplex-merged.pdf' } : null),
        );
      } catch {
        showToolError('interleave-error', 'Could not interleave these PDFs. They may be encrypted or damaged.');
      } finally {
        setStatus('interleave-status', '');
      }
    });
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'duplex-merged.pdf');
  });
}

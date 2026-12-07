import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  setStatus,
  showToolError,
} from './shared';

export function setupInterleave() {
  const oddInput = $<HTMLInputElement>('interleave-odd');
  const evenInput = $<HTMLInputElement>('interleave-even');
  const revCheck = $<HTMLInputElement>('interleave-reverse');
  const btn = $<HTMLButtonElement>('interleave-btn');
  const resultEl = $('interleave-result');
  const resultInfo = $('interleave-result-info');
  const downloadBtn = $<HTMLButtonElement>('interleave-download');
  let output: Uint8Array | null = null;

  const updateBtn = () => {
    btn.disabled = !(oddInput.files?.length && evenInput.files?.length);
  };
  oddInput.addEventListener('change', updateBtn);
  evenInput.addEventListener('change', updateBtn);

  btn.addEventListener('click', () => {
    void (async () => {
      const oddFile = oddInput.files?.[0];
      const evenFile = evenInput.files?.[0];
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
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: 'duplex-merged.pdf' } : null),
        );
      } catch {
        showToolError('interleave-error', 'Could not interleave these PDFs. They may be encrypted or damaged.');
      } finally {
        setStatus('interleave-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'duplex-merged.pdf');
  });
}

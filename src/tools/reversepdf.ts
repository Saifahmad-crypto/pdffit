import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupReversePdf() {
  const state = setupSinglePdf('reversepdf');
  let output: Uint8Array | null = null;

  $('reversepdf-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('reversepdf-error');
      resetToolResult('reversepdf');
      setStatus('reversepdf-status', 'Reversing page order…');
      try {
        const { PDFDocument } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const out = await PDFDocument.create();
        const indices = src.getPageIndices().reverse();
        const copied = await out.copyPages(src, indices);
        for (const p of copied) out.addPage(p);

        output = new Uint8Array(await out.save());
        $('reversepdf-result-info').textContent = `Reversed ${out.getPageCount()} page${out.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('reversepdf-result').classList.remove('hidden');
        attachToolChain(
          $('reversepdf-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-reversed.pdf` } : null),
        );
      } catch {
        showToolError('reversepdf-error', 'Could not reverse this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('reversepdf-status', '');
      }
    })();
  });

  $('reversepdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-reversed.pdf`);
  });
}

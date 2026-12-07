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

export function setupCropMarks() {
  const state = setupSinglePdf('cropmarks');
  const bleedEl = $<HTMLInputElement>('cropmarks-bleed');
  let output: Uint8Array | null = null;

  $('cropmarks-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('cropmarks-error');
      resetToolResult('cropmarks');
      setStatus('cropmarks-status', 'Adding print crop marks…');
      try {
        const { PDFDocument, rgb } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const out = await PDFDocument.create();
        const bleed = Math.max(10, Math.min(48, Number(bleedEl.value) || 20));
        const markLen = Math.min(bleed - 4, 14);
        const markColor = rgb(0.1, 0.1, 0.12);

        for (const page of src.getPages()) {
          const { width, height } = page.getSize();
          const embedded = await out.embedPage(page);
          const newW = width + bleed * 2;
          const newH = height + bleed * 2;
          const newPage = out.addPage([newW, newH]);
          newPage.drawPage(embedded, { x: bleed, y: bleed, width, height });

          const lines: Array<[[number, number], [number, number]]> = [
            // Bottom-left
            [[0, bleed], [markLen, bleed]],
            [[bleed, 0], [bleed, markLen]],
            // Bottom-right
            [[newW - markLen, bleed], [newW, bleed]],
            [[newW - bleed, 0], [newW - bleed, markLen]],
            // Top-left
            [[0, newH - bleed], [markLen, newH - bleed]],
            [[bleed, newH - markLen], [bleed, newH]],
            // Top-right
            [[newW - markLen, newH - bleed], [newW, newH - bleed]],
            [[newW - bleed, newH - markLen], [newW - bleed, newH]],
          ];
          for (const [[x1, y1], [x2, y2]] of lines) {
            newPage.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.6, color: markColor });
          }
        }

        output = new Uint8Array(await out.save());
        $('cropmarks-result-info').textContent = `Added ${bleed}pt bleed & crop marks to ${out.getPageCount()} page${out.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('cropmarks-result').classList.remove('hidden');
        attachToolChain(
          $('cropmarks-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'print')}-cropmarks.pdf` } : null),
        );
      } catch {
        showToolError('cropmarks-error', 'Could not add crop marks to this PDF.');
      } finally {
        setStatus('cropmarks-status', '');
      }
    })();
  });

  $('cropmarks-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'print')}-cropmarks.pdf`);
  });
}

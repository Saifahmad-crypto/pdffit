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

export function setupTile() {
  const state = setupSinglePdf('tile');
  const gridSelect = $<HTMLSelectElement>('tile-grid');
  const sizeSelect = $<HTMLSelectElement>('tile-size');
  let output: Uint8Array | null = null;

  $('tile-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('tile-error');
      resetToolResult('tile');
      setStatus('tile-status', 'Tiling PDF pages…');
      try {
        const { PDFDocument } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const out = await PDFDocument.create();
        const [cols, rows] = gridSelect.value.split('x').map((n) => parseInt(n, 10) || 2);
        const [pw, ph]: [number, number] = sizeSelect.value === 'letter' ? [612, 792] : [595.28, 841.89];

        for (const page of src.getPages()) {
          const { width, height } = page.getSize();
          const embedded = await out.embedPage(page);
          const totalW = pw * cols;
          const totalH = ph * rows;
          const scale = Math.min(totalW / width, totalH / height);
          const drawW = width * scale;
          const drawH = height * scale;
          const offsetX = (totalW - drawW) / 2;
          const offsetY = (totalH - drawH) / 2;

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const tilePage = out.addPage([pw, ph]);
              const tileX = offsetX - c * pw;
              const tileY = offsetY - (rows - 1 - r) * ph;
              tilePage.drawPage(embedded, {
                x: tileX,
                y: tileY,
                width: drawW,
                height: drawH,
              });
            }
          }
        }

        output = new Uint8Array(await out.save());
        $('tile-result-info').textContent = `Tiled into ${out.getPageCount()} printable sheet${out.getPageCount() === 1 ? '' : 's'} (${cols}×${rows}) · ${formatBytes(output.length)}`;
        $('tile-result').classList.remove('hidden');
        attachToolChain(
          $('tile-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'poster')}-tiled.pdf` } : null),
        );
      } catch {
        showToolError('tile-error', 'Could not tile this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('tile-status', '');
      }
    })();
  });

  $('tile-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'poster')}-tiled.pdf`);
  });
}

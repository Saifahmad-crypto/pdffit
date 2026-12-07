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

export function setupMargin() {
  const state = setupSinglePdf('margin');
  const sideSelect = $<HTMLSelectElement>('margin-side');
  const sizeSelect = $<HTMLSelectElement>('margin-size');
  const styleSelect = $<HTMLSelectElement>('margin-style');
  let output: Uint8Array | null = null;

  $('margin-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('margin-error');
      resetToolResult('margin');
      setStatus('margin-status', 'Adding notes margin…');
      try {
        const { PDFDocument, rgb } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const out = await PDFDocument.create();
        const side = sideSelect.value;
        const pct = Number(sizeSelect.value) || 35;
        const style = styleSelect.value;
        const lineColor = rgb(0.82, 0.85, 0.9);
        const ruleGap = 20;

        for (const page of src.getPages()) {
          const { width, height } = page.getSize();
          const embedded = await out.embedPage(page);
          const extraW = side === 'right' || side === 'left' ? Math.round((width * pct) / 100) : 0;
          const extraH = side === 'bottom' ? Math.round((height * pct) / 100) : 0;
          const newW = width + extraW;
          const newH = height + extraH;
          const newPage = out.addPage([newW, newH]);

          const drawX = side === 'left' ? extraW : 0;
          const drawY = side === 'bottom' ? extraH : 0;
          newPage.drawPage(embedded, { x: drawX, y: drawY, width, height });

          const mx = side === 'right' ? width : 0;
          const my = 0;
          const mw = side === 'bottom' ? newW : extraW;
          const mh = side === 'bottom' ? extraH : newH;

          // Subtle divider line
          if (side === 'right') {
            newPage.drawLine({ start: { x: width, y: 0 }, end: { x: width, y: newH }, thickness: 0.7, color: lineColor });
          } else if (side === 'left') {
            newPage.drawLine({ start: { x: extraW, y: 0 }, end: { x: extraW, y: newH }, thickness: 0.7, color: lineColor });
          } else {
            newPage.drawLine({ start: { x: 0, y: extraH }, end: { x: newW, y: extraH }, thickness: 0.7, color: lineColor });
          }

          if (style === 'ruled') {
            for (let y = my + ruleGap; y < my + mh - 8; y += ruleGap) {
              newPage.drawLine({
                start: { x: mx + 12, y },
                end: { x: mx + mw - 12, y },
                thickness: 0.5,
                color: lineColor,
              });
            }
          } else if (style === 'grid') {
            for (let y = my + ruleGap; y < my + mh - 8; y += ruleGap) {
              for (let x = mx + ruleGap; x < mx + mw - 8; x += ruleGap) {
                newPage.drawCircle({ x, y, size: 0.9, color: lineColor });
              }
            }
          }
        }

        output = new Uint8Array(await out.save());
        $('margin-result-info').textContent = `Added ${pct}% ${side} margin (${style}) · ${formatBytes(output.length)}`;
        $('margin-result').classList.remove('hidden');
        attachToolChain(
          $('margin-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'notes')}-margin.pdf` } : null),
        );
      } catch {
        showToolError('margin-error', 'Could not add margin to this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('margin-status', '');
      }
    })();
  });

  $('margin-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'notes')}-margin.pdf`);
  });
}

import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatSizeDelta,
  getPdfLib,
  getPdfjs,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupFlatten() {
  const state = setupSinglePdf('flatten');
  const fullRaster = $<HTMLInputElement>('flatten-raster');
  let output: Uint8Array | null = null;

  $('flatten-btn').addEventListener('click', () => {
    void runBusy('flatten-btn', async () => {
      if (!state.bytes) return;
      hideToolError('flatten-error');
      resetToolResult('flatten');
      setStatus('flatten-status', 'Flattening…');
      try {
        if (fullRaster.checked) {
          const pdfjs = await getPdfjs();
          const { PDFDocument } = await getPdfLib();
          const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
          const out = await PDFDocument.create();
          const scale = 150 / 72;
          for (let i = 1; i <= src.numPages; i++) {
            const page = await src.getPage(i);
            const vp = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(vp.width);
            canvas.height = Math.round(vp.height);
            const ctx = canvas.getContext('2d', { alpha: false });
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
            }
            page.cleanup();
            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, 'image/jpeg', 0.9),
            );
            if (blob) {
              const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
              const baseVp = page.getViewport({ scale: 1 });
              const outPage = out.addPage([baseVp.width, baseVp.height]);
              outPage.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
            }
          }
          output = await out.save();
        } else {
          const doc = await loadPdf(state.bytes);
          try {
            doc.getForm().flatten();
          } catch {
            // PDFs without AcroForms simply save cleanly.
          }
          output = await doc.save();
        }

        const resultEl = $('flatten-result');
        $('flatten-result-info').textContent = `${formatSizeDelta(state.bytes.length, output.length)} · ${state.pages} page${state.pages === 1 ? '' : 's'}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-flattened.pdf` } : null),
        );
      } catch {
        showToolError('flatten-error', 'Could not flatten this PDF.');
      } finally {
        setStatus('flatten-status', '');
      }
    });
  });

  $('flatten-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-flattened.pdf`);
    }
  });
}

import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  getPdfjs,
  hideToolError,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupMirror() {
  const state = setupSinglePdf('mirror');
  const dirSelect = $<HTMLSelectElement>('mirror-dir');
  let output: Uint8Array | null = null;

  $('mirror-btn').addEventListener('click', () => {
    void runBusy('mirror-btn', async () => {
      if (!state.bytes) return;
      hideToolError('mirror-error');
      resetToolResult('mirror');
      setStatus('mirror-status', 'Mirroring pages…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const horizontal = dirSelect.value !== 'vertical';
        const scale = 150 / 72;

        for (let i = 1; i <= src.numPages; i++) {
          setStatus('mirror-status', `Flipping page ${i}/${src.numPages}…`);
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale });
          const w = Math.max(16, Math.round(vp.width));
          const h = Math.max(16, Math.round(vp.height));

          const srcCanvas = document.createElement('canvas');
          srcCanvas.width = w;
          srcCanvas.height = h;
          const srcCtx = srcCanvas.getContext('2d', { alpha: false });
          if (!srcCtx) continue;
          srcCtx.fillStyle = '#ffffff';
          srcCtx.fillRect(0, 0, w, h);
          await page.render({ canvasContext: srcCtx, viewport: vp, canvas: srcCanvas }).promise;

          const outCanvas = document.createElement('canvas');
          outCanvas.width = w;
          outCanvas.height = h;
          const outCtx = outCanvas.getContext('2d', { alpha: false });
          if (!outCtx) continue;
          outCtx.save();
          if (horizontal) {
            outCtx.translate(w, 0);
            outCtx.scale(-1, 1);
          } else {
            outCtx.translate(0, h);
            outCtx.scale(1, -1);
          }
          outCtx.drawImage(srcCanvas, 0, 0);
          outCtx.restore();

          const blob = await new Promise<Blob | null>((r) => outCanvas.toBlob(r, 'image/jpeg', 0.92));
          if (!blob) continue;
          const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await src.cleanup();

        output = new Uint8Array(await out.save());
        $('mirror-result-info').textContent = `${horizontal ? 'Mirrored horizontally' : 'Flipped vertically'} · ${formatBytes(output.length)}`;
        $('mirror-result').classList.remove('hidden');
        attachToolChain(
          $('mirror-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-mirrored.pdf` } : null),
        );
      } catch {
        showToolError('mirror-error', 'Could not mirror this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('mirror-status', '');
      }
    });
  });

  $('mirror-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-mirrored.pdf`);
  });
}

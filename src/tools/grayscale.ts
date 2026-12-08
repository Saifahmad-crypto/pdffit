import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatSizeDelta,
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

export function setupGrayscale() {
  const state = setupSinglePdf('grayscale');
  const modeSelect = $<HTMLSelectElement>('grayscale-mode');
  let output: Uint8Array | null = null;

  $('grayscale-btn').addEventListener('click', () => {
    void runBusy('grayscale-btn', async () => {
      if (!state.bytes) return;
      hideToolError('grayscale-error');
      resetToolResult('grayscale');
      setStatus('grayscale-status', 'Converting to grayscale…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const mode = modeSelect.value;
        const scale = 150 / 72;

        for (let i = 1; i <= src.numPages; i++) {
          setStatus('grayscale-status', `Converting page ${i}/${src.numPages}…`);
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale });
          const w = Math.max(16, Math.round(vp.width));
          const h = Math.max(16, Math.round(vp.height));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { alpha: false });
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

          const img = ctx.getImageData(0, 0, w, h);
          const d = img.data;
          for (let p = 0; p < d.length; p += 4) {
            let v = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
            if (mode === 'bw') {
              v = v > 155 ? 255 : 0;
            } else if (mode === 'inksaver') {
              v = v > 205 ? 255 : Math.min(255, Math.round(v * 1.12));
            }
            d[p] = v;
            d[p + 1] = v;
            d[p + 2] = v;
          }
          ctx.putImageData(img, 0, 0);

          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
          if (!blob) continue;
          const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await src.cleanup();

        output = new Uint8Array(await out.save());
        $('grayscale-result-info').textContent = `Converted ${src.numPages} page${src.numPages === 1 ? '' : 's'} · ${formatSizeDelta(state.bytes.length, output.length)}`;
        $('grayscale-result').classList.remove('hidden');
        attachToolChain(
          $('grayscale-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-grayscale.pdf` } : null),
          () => state.bytes,
        );
      } catch {
        showToolError('grayscale-error', 'Could not convert this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('grayscale-status', '');
      }
    });
  });

  $('grayscale-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-grayscale.pdf`);
  });
}

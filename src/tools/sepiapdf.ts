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

export function setupSepiaPdf() {
  const state = setupSinglePdf('sepiapdf');
  const tintSelect = $<HTMLSelectElement>('sepiapdf-tint');
  let output: Uint8Array | null = null;

  $('sepiapdf-btn').addEventListener('click', () => {
    void runBusy('sepiapdf-btn', async () => {
      if (!state.bytes) return;
      hideToolError('sepiapdf-error');
      resetToolResult('sepiapdf');
      setStatus('sepiapdf-status', 'Applying eye-comfort tint…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const tint = tintSelect.value;
        const scale = 150 / 72;

        for (let i = 1; i <= src.numPages; i++) {
          setStatus('sepiapdf-status', `Tinting page ${i}/${src.numPages}…`);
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
            const r = d[p];
            const g = d[p + 1];
            const b = d[p + 2];
            if (tint === 'cream') {
              d[p] = Math.min(255, Math.round(r * 0.98));
              d[p + 1] = Math.min(255, Math.round(g * 0.95));
              d[p + 2] = Math.min(255, Math.round(b * 0.85));
            } else if (tint === 'amber') {
              const lum = 0.299 * r + 0.587 * g + 0.114 * b;
              const inv = 255 - lum;
              d[p] = Math.min(255, Math.round(inv * 1.0));
              d[p + 1] = Math.min(255, Math.round(inv * 0.78));
              d[p + 2] = Math.min(255, Math.round(inv * 0.28));
            } else {
              // Warm Kindle-style Sepia
              d[p] = Math.min(255, Math.round(r * 0.96));
              d[p + 1] = Math.min(255, Math.round(g * 0.89));
              d[p + 2] = Math.min(255, Math.round(b * 0.74));
            }
          }
          ctx.putImageData(img, 0, 0);

          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
          if (!blob) continue;
          const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await src.cleanup();

        output = new Uint8Array(await out.save());
        $('sepiapdf-result-info').textContent = `Applied ${tint} reader mode to ${src.numPages} page${src.numPages === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('sepiapdf-result').classList.remove('hidden');
        attachToolChain(
          $('sepiapdf-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-${tint}.pdf` } : null),
        );
      } catch {
        showToolError('sepiapdf-error', 'Could not apply reader tint to this PDF.');
      } finally {
        setStatus('sepiapdf-status', '');
      }
    });
  });

  $('sepiapdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-${tintSelect.value}.pdf`);
  });
}

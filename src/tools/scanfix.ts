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

export function setupScanFix() {
  const state = setupSinglePdf('scanfix');
  const modeSelect = $<HTMLSelectElement>('scanfix-mode');
  let output: Uint8Array | null = null;

  $('scanfix-btn').addEventListener('click', () => {
    void runBusy('scanfix-btn', async () => {
      if (!state.bytes) return;
      hideToolError('scanfix-error');
      resetToolResult('scanfix');
      setStatus('scanfix-status', 'Enhancing scanned pages…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const mode = modeSelect.value;
        const scale = 150 / 72;

        for (let i = 1; i <= src.numPages; i++) {
          setStatus('scanfix-status', `Cleaning page ${i}/${src.numPages}…`);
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
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            if (mode === 'bw') {
              const v = lum > 165 ? 255 : Math.max(0, Math.round(lum * 0.35));
              d[p] = v;
              d[p + 1] = v;
              d[p + 2] = v;
            } else if (mode === 'bright') {
              // Lift background shadows above 190 to pure white while keeping midtones/color
              if (lum > 190) {
                d[p] = 255;
                d[p + 1] = 255;
                d[p + 2] = 255;
              } else {
                const factor = 1.15;
                d[p] = Math.min(255, Math.max(0, Math.round((r - 128) * factor + 128)));
                d[p + 1] = Math.min(255, Math.max(0, Math.round((g - 128) * factor + 128)));
                d[p + 2] = Math.min(255, Math.max(0, Math.round((b - 128) * factor + 128)));
              }
            } else {
              // 'clean': adaptive white background + crisp ink contrast
              if (lum > 178) {
                d[p] = 255;
                d[p + 1] = 255;
                d[p + 2] = 255;
              } else {
                const factor = 1.35;
                d[p] = Math.min(255, Math.max(0, Math.round((r - 115) * factor + 100)));
                d[p + 1] = Math.min(255, Math.max(0, Math.round((g - 115) * factor + 100)));
                d[p + 2] = Math.min(255, Math.max(0, Math.round((b - 115) * factor + 100)));
              }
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
        $('scanfix-result-info').textContent = `Enhanced ${src.numPages} page${src.numPages === 1 ? '' : 's'} · ${formatSizeDelta(state.bytes.length, output.length)}`;
        $('scanfix-result').classList.remove('hidden');
        attachToolChain(
          $('scanfix-result'),
          [
            { id: 'ocr', label: 'OCR Text' },
            { id: 'compress', label: 'Compress PDF' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'scan')}-enhanced.pdf` } : null),
          () => state.bytes,
        );
      } catch {
        showToolError('scanfix-error', 'Could not enhance this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('scanfix-status', '');
      }
    });
  });

  $('scanfix-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'scan')}-enhanced.pdf`);
  });
}

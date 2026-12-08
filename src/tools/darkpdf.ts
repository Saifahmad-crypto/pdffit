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

export function setupDarkPdf() {
  const state = setupSinglePdf('darkpdf');
  const themeSelect = $<HTMLSelectElement>('darkpdf-theme');
  let output: Uint8Array | null = null;

  $('darkpdf-btn').addEventListener('click', () => {
    void runBusy('darkpdf-btn', async () => {
      if (!state.bytes) return;
      hideToolError('darkpdf-error');
      resetToolResult('darkpdf');
      setStatus('darkpdf-status', 'Converting pages…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const mode = themeSelect.value; // 'dark' | 'sepia'
        const scale = 144 / 72;

        for (let i = 1; i <= src.numPages; i++) {
          setStatus('darkpdf-status', `Rendering page ${i}/${src.numPages}…`);
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(16, Math.round(vp.width));
          canvas.height = Math.max(16, Math.round(vp.height));
          const ctx = canvas.getContext('2d', { alpha: false });
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          if (mode === 'dark') {
            for (let p = 0; p < d.length; p += 4) {
              // Invert softly into charcoal (#121417) with off-white readable text (#e5e7eb)
              d[p] = Math.round(229 - d[p] * 0.82);
              d[p + 1] = Math.round(231 - d[p + 1] * 0.82);
              d[p + 2] = Math.round(235 - d[p + 2] * 0.8);
            }
          } else {
            for (let p = 0; p < d.length; p += 4) {
              // Warm sepia/cream eye-comfort tint
              d[p] = Math.round(d[p] * 0.96);
              d[p + 1] = Math.round(d[p + 1] * 0.91);
              d[p + 2] = Math.round(d[p + 2] * 0.8);
            }
          }
          ctx.putImageData(imgData, 0, 0);

          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
          if (!blob) continue;
          const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await src.cleanup();

        output = new Uint8Array(await out.save());
        $('darkpdf-result-info').textContent = `${mode === 'dark' ? 'Dark Mode' : 'Eye-Comfort Sepia'} · ${formatSizeDelta(state.bytes.length, output.length)}`;
        $('darkpdf-result').classList.remove('hidden');
        attachToolChain(
          $('darkpdf-result'),
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'ocr', label: 'OCR Text' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-${mode}.pdf` } : null),
          () => state.bytes,
        );
      } catch {
        showToolError('darkpdf-error', 'Could not convert this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('darkpdf-status', '');
      }
    });
  });

  $('darkpdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-${themeSelect.value}.pdf`);
  });
}

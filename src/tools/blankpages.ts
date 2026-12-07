import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfjs,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupBlankPages() {
  const state = setupSinglePdf('blank');
  let output: Uint8Array | null = null;

  $('blank-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('blank-error');
      resetToolResult('blank');
      setStatus('blank-status', 'Scanning pages…');
      try {
        const pdfjs = await getPdfjs();
        const proxy = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const keepIndices: number[] = [];
        const blankPages: number[] = [];

        for (let i = 1; i <= proxy.numPages; i++) {
          setStatus('blank-status', `Checking page ${i}/${proxy.numPages}…`);
          const page = await proxy.getPage(i);
          const tc = await page.getTextContent();
          const hasText = tc.items.some((it) => 'str' in it && it.str.trim().length > 0);
          if (hasText) {
            keepIndices.push(i - 1);
            continue;
          }
          const vp = page.getViewport({ scale: 0.35 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(16, Math.round(vp.width));
          canvas.height = Math.max(16, Math.round(vp.height));
          const ctx = canvas.getContext('2d', { alpha: false });
          if (!ctx) {
            keepIndices.push(i - 1);
            continue;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let darkPixels = 0;
          const totalPixels = canvas.width * canvas.height;
          for (let p = 0; p < data.length; p += 4) {
            if (data[p] < 245 || data[p + 1] < 245 || data[p + 2] < 245) darkPixels++;
          }
          if (darkPixels / totalPixels < 0.0025) {
            blankPages.push(i);
          } else {
            keepIndices.push(i - 1);
          }
        }
        await proxy.cleanup();

        if (!keepIndices.length) {
          showToolError('blank-error', 'All pages in this PDF appear blank.');
          return;
        }
        if (!blankPages.length) {
          output = state.bytes.slice();
          $('blank-result-info').textContent = `No blank pages found (${proxy.numPages} pages kept) · ${formatBytes(output.length)}`;
        } else {
          const { PDFDocument } = await import('@cantoo/pdf-lib');
          const src = await loadPdf(state.bytes);
          const out = await PDFDocument.create();
          const copied = await out.copyPages(src, keepIndices);
          copied.forEach((p) => out.addPage(p));
          output = new Uint8Array(await out.save());
          $('blank-result-info').textContent = `Removed ${blankPages.length} blank page${blankPages.length === 1 ? '' : 's'} (${blankPages.join(', ')}) · ${formatBytes(output.length)}`;
        }
        $('blank-result').classList.remove('hidden');
        attachToolChain(
          $('blank-result'),
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'pages', label: 'Page Manager' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-cleaned.pdf` } : null),
        );
      } catch {
        showToolError('blank-error', 'Could not scan this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('blank-status', '');
      }
    })();
  });

  $('blank-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-cleaned.pdf`);
  });
}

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

export function setupRepair() {
  const state = setupSinglePdf('repair');
  let output: Uint8Array | null = null;

  $('repair-btn').addEventListener('click', () => {
    void runBusy('repair-btn', async () => {
      if (!state.bytes) return;
      hideToolError('repair-error');
      resetToolResult('repair');
      setStatus('repair-status', 'Rebuilding PDF structure…');

      try {
        const { PDFDocument } = await getPdfLib();
        let rebuilt: Uint8Array | null = null;
        let modeNote = 'Rebuilt PDF structure';

        try {
          const src = await PDFDocument.load(state.bytes, { ignoreEncryption: true });
          const out = await PDFDocument.create();
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((page) => out.addPage(page));
          rebuilt = new Uint8Array(await out.save());
        } catch {
          // Fall back to pdf.js page rendering when structural xref tables are damaged.
          const pdfjs = await getPdfjs();
          const src = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
          const out = await PDFDocument.create();
          const scale = 150 / 72;
          for (let pageNo = 1; pageNo <= src.numPages; pageNo++) {
            setStatus('repair-status', `Recovering page ${pageNo}/${src.numPages}…`);
            const page = await src.getPage(pageNo);
            const vp = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(vp.width);
            canvas.height = Math.round(vp.height);
            const ctx = canvas.getContext('2d', { alpha: false });
            if (!ctx) continue;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
            const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
            if (!blob) continue;
            const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
            const origVp = page.getViewport({ scale: 1 });
            const newPage = out.addPage([origVp.width, origVp.height]);
            newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
          }
          await src.cleanup();
          rebuilt = new Uint8Array(await out.save());
          modeNote = 'Recovered via visual page rebuild';
        }

        output = rebuilt;
        $('repair-result-info').textContent = `${modeNote} · ${formatSizeDelta(state.bytes.length, output.length)}`;
        $('repair-result').classList.remove('hidden');
        attachToolChain(
          $('repair-result'),
          [
            { id: 'ocr', label: 'OCR Text' },
            { id: 'compress', label: 'Compress PDF' },
            { id: 'pages', label: 'Page Manager' },
          ],
          () =>
            output
              ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-repaired.pdf` }
              : null,
        );
      } catch {
        showToolError('repair-error', 'Could not repair this PDF. The file may be severely corrupted or encrypted.');
      } finally {
        setStatus('repair-status', '');
      }
    });
  });

  $('repair-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-repaired.pdf`);
    }
  });
}

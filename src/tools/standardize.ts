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

const PAGE_SIZES: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
  a4land: [841.89, 595.28],
};

export function setupStandardize() {
  const state = setupSinglePdf('stdsize');
  const sizeSelect = $<HTMLSelectElement>('stdsize-target');
  let output: Uint8Array | null = null;

  $('stdsize-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('stdsize-error');
      resetToolResult('stdsize');
      setStatus('stdsize-status', 'Standardizing page sizes…');
      try {
        const { PDFDocument } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const out = await PDFDocument.create();
        const [pw, ph] = PAGE_SIZES[sizeSelect.value] ?? PAGE_SIZES.a4;

        for (const page of src.getPages()) {
          const { width, height } = page.getSize();
          const embedded = await out.embedPage(page);
          const newPage = out.addPage([pw, ph]);
          const scale = Math.min(pw / width, ph / height);
          const drawW = width * scale;
          const drawH = height * scale;
          newPage.drawPage(embedded, {
            x: (pw - drawW) / 2,
            y: (ph - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }

        output = new Uint8Array(await out.save());
        $('stdsize-result-info').textContent = `Standardized ${out.getPageCount()} page${out.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('stdsize-result').classList.remove('hidden');
        attachToolChain(
          $('stdsize-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-uniform.pdf` } : null),
        );
      } catch {
        showToolError('stdsize-error', 'Could not resize this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('stdsize-status', '');
      }
    })();
  });

  $('stdsize-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-uniform.pdf`);
  });
}

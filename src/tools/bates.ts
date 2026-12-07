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

export function setupBates() {
  const state = setupSinglePdf('bates');
  const prefixEl = $<HTMLInputElement>('bates-prefix');
  const startEl = $<HTMLInputElement>('bates-start');
  const digitsEl = $<HTMLInputElement>('bates-digits');
  const posEl = $<HTMLSelectElement>('bates-pos');
  let output: Uint8Array | null = null;

  $('bates-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('bates-error');
      resetToolResult('bates');
      setStatus('bates-status', 'Applying Bates numbers…');
      try {
        const { StandardFonts, rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const prefix = prefixEl.value.trim();
        let num = parseInt(startEl.value, 10);
        if (Number.isNaN(num) || num < 0) num = 1;
        const digits = Math.max(1, Math.min(10, parseInt(digitsEl.value, 10) || 4));
        const pos = posEl.value;
        const size = 10;
        const margin = 24;

        for (const page of doc.getPages()) {
          const { width, height } = page.getSize();
          const label = `${prefix}${String(num).padStart(digits, '0')}`;
          const tw = font.widthOfTextAtSize(label, size);
          let x = width - tw - margin;
          let y = margin;
          if (pos === 'bottom-left') {
            x = margin;
            y = margin;
          } else if (pos === 'top-right') {
            x = width - tw - margin;
            y = height - margin - size;
          } else if (pos === 'top-left') {
            x = margin;
            y = height - margin - size;
          }
          page.drawRectangle({
            x: x - 4,
            y: y - 3,
            width: tw + 8,
            height: size + 6,
            color: rgb(1, 1, 1),
            opacity: 0.85,
          });
          page.drawText(label, { x, y, size, font, color: rgb(0.12, 0.14, 0.18) });
          num++;
        }

        output = new Uint8Array(await doc.save());
        $('bates-result-info').textContent = `Stamped ${doc.getPageCount()} page${doc.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('bates-result').classList.remove('hidden');
        attachToolChain(
          $('bates-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-bates.pdf` } : null),
        );
      } catch {
        showToolError('bates-error', 'Could not apply Bates numbering to this PDF.');
      } finally {
        setStatus('bates-status', '');
      }
    })();
  });

  $('bates-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-bates.pdf`);
  });
}

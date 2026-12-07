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

export function setupBorderPdf() {
  const state = setupSinglePdf('borderpdf');
  const styleSelect = $<HTMLSelectElement>('borderpdf-style');
  const colorSelect = $<HTMLSelectElement>('borderpdf-color');
  const marginInput = $<HTMLInputElement>('borderpdf-margin');
  let output: Uint8Array | null = null;

  $('borderpdf-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('borderpdf-error');
      resetToolResult('borderpdf');
      setStatus('borderpdf-status', 'Adding page borders…');
      try {
        const { rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const palette: Record<string, [number, number, number]> = {
          navy: [0.1, 0.2, 0.42],
          black: [0.12, 0.13, 0.16],
          gold: [0.72, 0.53, 0.16],
          emerald: [0.06, 0.45, 0.32],
        };
        const [r, g, b] = palette[colorSelect.value] ?? palette.navy;
        const color = rgb(r, g, b);
        const margin = Math.max(8, Math.min(72, Number(marginInput.value) || 20));
        const style = styleSelect.value;

        for (const page of doc.getPages()) {
          const { width, height } = page.getSize();
          page.drawRectangle({
            x: margin,
            y: margin,
            width: width - margin * 2,
            height: height - margin * 2,
            borderColor: color,
            borderWidth: style === 'double' ? 2 : 1.5,
          });
          if (style === 'double') {
            const inner = margin + 5;
            page.drawRectangle({
              x: inner,
              y: inner,
              width: width - inner * 2,
              height: height - inner * 2,
              borderColor: color,
              borderWidth: 0.75,
            });
          } else if (style === 'corner') {
            const cSize = 18;
            const corners = [
              [margin - 2, margin - 2],
              [width - margin - cSize + 2, margin - 2],
              [margin - 2, height - margin - cSize + 2],
              [width - margin - cSize + 2, height - margin - cSize + 2],
            ];
            for (const [cx, cy] of corners) {
              page.drawRectangle({
                x: cx,
                y: cy,
                width: cSize,
                height: cSize,
                borderColor: color,
                borderWidth: 2,
              });
            }
          }
        }

        output = new Uint8Array(await doc.save());
        $('borderpdf-result-info').textContent = `Added ${style} border to ${doc.getPageCount()} page${doc.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('borderpdf-result').classList.remove('hidden');
        attachToolChain(
          $('borderpdf-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-bordered.pdf` } : null),
        );
      } catch {
        showToolError('borderpdf-error', 'Could not add borders to this PDF.');
      } finally {
        setStatus('borderpdf-status', '');
      }
    })();
  });

  $('borderpdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-bordered.pdf`);
  });
}

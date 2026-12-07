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

export function setupCoverPdf() {
  const state = setupSinglePdf('coverpdf');
  const titleEl = $<HTMLInputElement>('coverpdf-title');
  const subEl = $<HTMLInputElement>('coverpdf-subtitle');
  const authorEl = $<HTMLInputElement>('coverpdf-author');
  const orgEl = $<HTMLInputElement>('coverpdf-org');
  const colorSelect = $<HTMLSelectElement>('coverpdf-color');
  let output: Uint8Array | null = null;

  $('coverpdf-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('coverpdf-error');
      resetToolResult('coverpdf');
      setStatus('coverpdf-status', 'Adding cover page…');
      try {
        const { StandardFonts, rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const firstSize = doc.getPage(0).getSize();
        const cover = doc.insertPage(0, [firstSize.width, firstSize.height]);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const regular = await doc.embedFont(StandardFonts.Helvetica);

        const palette: Record<string, [number, number, number]> = {
          navy: [0.1, 0.22, 0.48],
          emerald: [0.06, 0.45, 0.32],
          crimson: [0.68, 0.14, 0.18],
          slate: [0.16, 0.18, 0.22],
        };
        const [r, g, b] = palette[colorSelect.value] ?? palette.navy;
        const accent = rgb(r, g, b);

        // Left accent bar
        cover.drawRectangle({ x: 0, y: 0, width: 22, height: firstSize.height, color: accent });

        const title = titleEl.value.trim() || 'Document Title';
        const sub = subEl.value.trim();
        const author = authorEl.value.trim();
        const org = orgEl.value.trim();
        const dateStr = new Date().toISOString().slice(0, 10);

        if (org) {
          cover.drawText(org.toUpperCase().slice(0, 60), {
            x: 64,
            y: firstSize.height - 96,
            size: 11,
            font: bold,
            color: accent,
          });
        }

        cover.drawText(title.slice(0, 56), {
          x: 64,
          y: firstSize.height * 0.58,
          size: 28,
          font: bold,
          color: rgb(0.08, 0.1, 0.14),
        });

        if (sub) {
          cover.drawText(sub.slice(0, 80), {
            x: 64,
            y: firstSize.height * 0.58 - 34,
            size: 14,
            font: regular,
            color: rgb(0.35, 0.38, 0.45),
          });
        }

        cover.drawLine({
          start: { x: 64, y: firstSize.height * 0.58 - 56 },
          end: { x: 180, y: firstSize.height * 0.58 - 56 },
          thickness: 3,
          color: accent,
        });

        const footerText = [author ? `Prepared by: ${author}` : '', `Date: ${dateStr}`].filter(Boolean).join('   ·   ');
        cover.drawText(footerText, {
          x: 64,
          y: 72,
          size: 11,
          font: regular,
          color: rgb(0.3, 0.33, 0.4),
        });

        output = new Uint8Array(await doc.save());
        $('coverpdf-result-info').textContent = `Added cover page (${doc.getPageCount()} pages total) · ${formatBytes(output.length)}`;
        $('coverpdf-result').classList.remove('hidden');
        attachToolChain(
          $('coverpdf-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-cover.pdf` } : null),
        );
      } catch {
        showToolError('coverpdf-error', 'Could not add cover page to this PDF.');
      } finally {
        setStatus('coverpdf-status', '');
      }
    })();
  });

  $('coverpdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-cover.pdf`);
  });
}

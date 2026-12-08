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
  runBusy,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupWatermark() {
  const state = setupSinglePdf('watermark');
  let output: Uint8Array | null = null;

  $('watermark-btn').addEventListener('click', () => {
    void runBusy('watermark-btn', async () => {
      if (!state.bytes) return;
      hideToolError('watermark-error');
      resetToolResult('watermark');
      const text = $<HTMLInputElement>('watermark-text').value.trim();
      if (!text) {
        showToolError('watermark-error', 'Enter watermark text first.');
        return;
      }
      const fontSize = Math.min(120, Math.max(12, Number($<HTMLInputElement>('watermark-size').value) || 48));
      const opacity = Math.min(0.9, Math.max(0.05, Number($<HTMLInputElement>('watermark-opacity').value) || 0.2));
      const angle = Math.min(90, Math.max(-90, Number($<HTMLInputElement>('watermark-angle').value) || 45));

      setStatus('watermark-status', 'Applying…');
      try {
        const doc = await loadPdf(state.bytes);
        const { StandardFonts, degrees, rgb } = await getPdfLib();
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const pages = doc.getPages();
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        const rad = (angle * Math.PI) / 180;

        for (const page of pages) {
          const { width, height } = page.getSize();
          const x = width / 2 - (textWidth / 2) * Math.cos(rad) + (fontSize / 3) * Math.sin(rad);
          const y = height / 2 - (textWidth / 2) * Math.sin(rad) - (fontSize / 3) * Math.cos(rad);
          page.drawText(text, {
            x,
            y,
            size: fontSize,
            font,
            color: rgb(0.35, 0.35, 0.35),
            opacity,
            rotate: degrees(angle),
          });
        }

        output = await doc.save();
        const resultEl = $('watermark-result');
        $('watermark-result-info').textContent = `${formatBytes(output.length)} · ${pages.length} pages`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'flatten', label: 'Flatten' },
            { id: 'protect', label: 'Protect' },
            { id: 'compress', label: 'Compress PDF' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-watermarked.pdf` } : null),
        );
      } catch {
        showToolError('watermark-error', 'Could not apply watermark to this PDF.');
      } finally {
        setStatus('watermark-status', '');
      }
    });
  });

  $('watermark-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-watermarked.pdf`);
    }
  });
}

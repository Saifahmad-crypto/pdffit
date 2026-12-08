import { $, MM_TO_PT, attachToolChain, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, getPdfLib, showToolError, downloadBlob, pdfBlob, baseName, setupSinglePdf } from './shared';

export function setupHeaderFooter() {
const headerFooterState = setupSinglePdf('headerfooter');
{
  let output: Uint8Array | null = null;
  $('headerfooter-btn').addEventListener('click', () => {
    void runBusy('headerfooter-btn', async () => {
      if (!headerFooterState.bytes) return;
      hideToolError('headerfooter-error');
      resetToolResult('headerfooter');
      const header = $<HTMLInputElement>('headerfooter-header').value.trim();
      const footer = $<HTMLInputElement>('headerfooter-footer').value.trim();
      if (!header && !footer) {
        showToolError('headerfooter-error', 'Add a header or footer text first.');
        return;
      }
      const size = Math.min(36, Math.max(6, Number($<HTMLInputElement>('headerfooter-size').value) || 10));
      const margin = Math.min(40, Math.max(5, Number($<HTMLInputElement>('headerfooter-margin').value) || 15)) * MM_TO_PT;
      setStatus('headerfooter-status', 'Drawing…');
      try {
        const doc = await loadPdf(headerFooterState.bytes);
        const { StandardFonts, rgb } = await getPdfLib();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const total = doc.getPageCount();
        doc.getPages().forEach((page, index) => {
          const { width, height } = page.getSize();
          const replace = (text: string) =>
            text.replace(/\{page\}/gi, String(index + 1)).replace(/\{total\}/gi, String(total));
          if (header) {
            const text = replace(header);
            const textWidth = font.widthOfTextAtSize(text, size);
            page.drawText(text, {
              x: Math.max(margin, (width - textWidth) / 2),
              y: height - margin - size,
              size,
              font,
              color: rgb(0.25, 0.25, 0.25),
            });
          }
          if (footer) {
            const text = replace(footer);
            const textWidth = font.widthOfTextAtSize(text, size);
            page.drawText(text, {
              x: Math.max(margin, (width - textWidth) / 2),
              y: margin,
              size,
              font,
              color: rgb(0.25, 0.25, 0.25),
            });
          }
        });
        output = await doc.save();
        $('headerfooter-result-info').textContent = `${formatBytes(output.length)} · ${total} pages`;
        const resultEl = $('headerfooter-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(headerFooterState.file?.name ?? 'document')}-header-footer.pdf` } : null),
        );
      } catch {
        showToolError('headerfooter-error', 'Could not add the header or footer to this PDF.');
      } finally {
        setStatus('headerfooter-status', '');
      }
    });
  });
  $('headerfooter-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(headerFooterState.file?.name ?? 'document')}-header-footer.pdf`);
    }
  });
}
}

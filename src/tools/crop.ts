import { $, MM_TO_PT, attachToolChain, formatSizeDelta, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, showToolError, downloadBlob, pdfBlob, baseName, setupSinglePdf } from './shared';

export function setupCrop() {
const cropState = setupSinglePdf('crop');
{
  const mode = $<HTMLSelectElement>('crop-mode');
  const margins = $('crop-margins');
  const sizeBox = $('crop-size');
  const syncMode = () => {
    margins.classList.toggle('hidden', mode.value !== 'crop');
    sizeBox.classList.toggle('hidden', mode.value !== 'resize');
  };
  mode.addEventListener('change', syncMode);
  syncMode();
  let output: Uint8Array | null = null;
  $('crop-btn').addEventListener('click', () => {
    void runBusy('crop-btn', async () => {
      if (!cropState.bytes) return;
      hideToolError('crop-error');
      resetToolResult('crop');
      setStatus('crop-status', 'Applying…');
      try {
        const doc = await loadPdf(cropState.bytes);
        if (mode.value === 'crop') {
          const top = Number($<HTMLInputElement>('crop-top').value) || 0;
          const right = Number($<HTMLInputElement>('crop-right').value) || 0;
          const bottom = Number($<HTMLInputElement>('crop-bottom').value) || 0;
          const left = Number($<HTMLInputElement>('crop-left').value) || 0;
          for (const page of doc.getPages()) {
            const box = page.getMediaBox();
            const width = Math.max(10, box.width - (left + right) * MM_TO_PT);
            const height = Math.max(10, box.height - (top + bottom) * MM_TO_PT);
            page.setCropBox(
              box.x + left * MM_TO_PT,
              box.y + bottom * MM_TO_PT,
              width,
              height,
            );
          }
        } else {
          const targetW = Math.max(20, Number($<HTMLInputElement>('crop-width').value) || 210) * MM_TO_PT;
          const targetH = Math.max(20, Number($<HTMLInputElement>('crop-height').value) || 297) * MM_TO_PT;
          for (const page of doc.getPages()) {
            const width = page.getWidth();
            const height = page.getHeight();
            page.scaleContent(targetW / width, targetH / height);
            page.setSize(targetW, targetH);
          }
        }
        output = await doc.save();
        $('crop-result-info').textContent = `${formatSizeDelta(cropState.bytes.length, output.length)} · ${doc.getPageCount()} pages`;
        const resultEl = $('crop-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(cropState.file?.name ?? 'document')}-cropped.pdf` } : null),
        );
      } catch {
        showToolError('crop-error', 'Could not crop or resize this PDF. Check the values and try again.');
      } finally {
        setStatus('crop-status', '');
      }
    });
  });
  $('crop-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(cropState.file?.name ?? 'document')}-cropped.pdf`);
  });
}
}

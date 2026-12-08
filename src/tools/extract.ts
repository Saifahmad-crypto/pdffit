import { $, attachToolChain, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, getPdfLib, parseRanges, expandRanges, showToolError, downloadBlob, pdfBlob, baseName, setupPagePicker, setupSinglePdf } from './shared';

export function setupExtract() {
const range = $<HTMLInputElement>('extract-range');
const extractPicker = setupPagePicker(range, range.closest('.tool-field') ?? range);
const extractState = setupSinglePdf('extract', {
  onLoad: (loaded) => {
    if (loaded.bytes) extractPicker.load(loaded.bytes, loaded.pages);
  },
});
$('extract-clear').addEventListener('click', () => extractPicker.clear());
{
  let output: Uint8Array | null = null;
  $('extract-btn').addEventListener('click', () => {
    void runBusy('extract-btn', async () => {
      if (!extractState.bytes) return;
      hideToolError('extract-error');
      resetToolResult('extract');
      const parsed = parseRanges(range.value, extractState.pages);
      if (!parsed) {
        showToolError('extract-error', 'Enter a valid page range, for example 1-3, 5.');
        return;
      }
      setStatus('extract-status', 'Extracting…');
      try {
        const source = await loadPdf(extractState.bytes);
        const { PDFDocument } = await getPdfLib();
        const outputDoc = await PDFDocument.create();
        const indices = expandRanges(parsed).filter((index) => index >= 0 && index < source.getPageCount());
        const copied = await outputDoc.copyPages(source, indices);
        copied.forEach((page) => outputDoc.addPage(page));
        output = await outputDoc.save();
        $('extract-result-info').textContent = `${formatBytes(output.length)} · ${indices.length} pages`;
        const resultEl = $('extract-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(extractState.file?.name ?? 'document')}-pages.pdf` } : null),
        );
      } catch {
        showToolError('extract-error', 'Could not extract these pages. Check the range and try again.');
      } finally {
        setStatus('extract-status', '');
      }
    });
  });
  $('extract-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(extractState.file?.name ?? 'document')}-pages.pdf`);
  });
}
}

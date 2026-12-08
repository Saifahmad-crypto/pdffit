import { $, attachToolChain, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, getPdfLib, parseRanges, expandRanges, showToolError, downloadBlob, pdfBlob, baseName, setupSinglePdf } from './shared';

export function setupRotate() {
const rotateState = setupSinglePdf('rotate');
{
  const angle = $<HTMLSelectElement>('rotate-angle');
  const scope = $<HTMLSelectElement>('rotate-scope');
  const rangeWrap = $('rotate-range-wrap');
  const range = $<HTMLInputElement>('rotate-range');
  let output: Uint8Array | null = null;
  scope.addEventListener('change', () => {
    rangeWrap.classList.toggle('hidden', scope.value !== 'range');
  });
  $('rotate-btn').addEventListener('click', () => {
    void runBusy('rotate-btn', async () => {
      if (!rotateState.bytes) return;
      hideToolError('rotate-error');
      resetToolResult('rotate');
      setStatus('rotate-status', 'Rotating…');
      try {
        const doc = await loadPdf(rotateState.bytes);
        const { degrees } = await getPdfLib();
        let indices: number[] | null;
        if (scope.value === 'range') {
          const parsed = parseRanges(range.value, rotateState.pages);
          indices = parsed ? expandRanges(parsed) : null;
        } else {
          indices = doc.getPageIndices();
        }
        if (!indices) {
          showToolError('rotate-error', 'Enter a valid page range, for example 1-3, 5.');
          return;
        }
        const value = Number(angle.value);
        for (const index of indices) {
          const page = doc.getPage(index);
          page.setRotation(degrees((page.getRotation().angle + value) % 360));
        }
        output = await doc.save();
        $('rotate-result-info').textContent = `${formatBytes(output.length)} · ${indices.length} pages`;
        const resultEl = $('rotate-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'crop', label: 'Crop' },
          ],
          () => (output ? { bytes: output, name: `${baseName(rotateState.file?.name ?? 'document')}-rotated.pdf` } : null),
        );
      } catch {
        showToolError('rotate-error', 'Could not rotate this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('rotate-status', '');
      }
    });
  });
  $('rotate-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(rotateState.file?.name ?? 'document')}-rotated.pdf`);
  });
}
}

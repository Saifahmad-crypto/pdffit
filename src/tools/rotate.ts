import { $, attachToolChain, createZipBlob, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, getPdfLib, parseRanges, expandRanges, showToolError, downloadBlob, pdfBlob, baseName, setupPagePicker, setupSinglePdf } from './shared';

export function setupRotate() {
const range = $<HTMLInputElement>('rotate-range');
const rangeWrap = $('rotate-range-wrap');
const rotatePicker = setupPagePicker(range, rangeWrap);
const rotateState = setupSinglePdf('rotate', {
  onLoad: (loaded) => {
    if (loaded.bytes && loaded.files.length === 1) rotatePicker.load(loaded.bytes, loaded.pages);
    else rotatePicker.clear();
  },
});
$('rotate-clear').addEventListener('click', () => rotatePicker.clear());
{
  const angle = $<HTMLSelectElement>('rotate-angle');
  const scope = $<HTMLSelectElement>('rotate-scope');
  let output: Uint8Array | null = null;
  let zipOutput: Blob | null = null;
  scope.addEventListener('change', () => {
    rangeWrap.classList.toggle('hidden', scope.value !== 'range');
  });
  $('rotate-btn').addEventListener('click', () => {
    void runBusy('rotate-btn', async () => {
      if (!rotateState.bytes) return;
      hideToolError('rotate-error');
      resetToolResult('rotate');
      output = null;
      zipOutput = null;
      setStatus('rotate-status', 'Rotating…');
      try {
        const { degrees } = await getPdfLib();
        const value = Number(angle.value);
        if (rotateState.files.length > 1) {
          const entries: Array<{ name: string; bytes: Uint8Array }> = [];
          for (let i = 0; i < rotateState.files.length; i++) {
            const f = rotateState.files[i];
            setStatus('rotate-status', `Rotating ${i + 1}/${rotateState.files.length}…`);
            const doc = await loadPdf(new Uint8Array(await f.arrayBuffer()));
            for (const page of doc.getPages()) {
              page.setRotation(degrees((page.getRotation().angle + value) % 360));
            }
            entries.push({ name: `${baseName(f.name)}-rotated.pdf`, bytes: await doc.save() });
          }
          zipOutput = await createZipBlob(entries);
          $('rotate-result-info').textContent = `${entries.length} PDFs · ${formatBytes(zipOutput.size)} ZIP`;
          $('rotate-result').classList.remove('hidden');
          return;
        }
        const doc = await loadPdf(rotateState.bytes);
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
    if (zipOutput) downloadBlob(zipOutput, 'pdffit-rotated-batch.zip');
    else if (output) downloadBlob(pdfBlob(output), `${baseName(rotateState.file?.name ?? 'document')}-rotated.pdf`);
  });
}
}

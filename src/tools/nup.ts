import { $, attachToolChain, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, loadPdf, getPdfLib, showToolError, downloadBlob, pdfBlob, baseName, setupSinglePdf } from './shared';

export function setupNup() {
const nupState = setupSinglePdf('nup');
{
  const per = $<HTMLSelectElement>('nup-per');
  const orientation = $<HTMLSelectElement>('nup-orientation');
  let output: Uint8Array | null = null;
  $('nup-btn').addEventListener('click', () => {
    void runBusy('nup-btn', async () => {
      if (!nupState.bytes) return;
      hideToolError('nup-error');
      resetToolResult('nup');
      setStatus('nup-status', 'Building sheets…');
      try {
        const source = await loadPdf(nupState.bytes);
        const { PDFDocument } = await getPdfLib();
        const pages = source.getPages();
        const outputDoc = await PDFDocument.create();
        const count = Number(per.value);
        const landscape = orientation.value === 'landscape';
        const sheetW = landscape ? 842 : 595;
        const sheetH = landscape ? 595 : 842;
        const cols = count === 2 ? 2 : 2;
        const rows = count === 2 ? 1 : 2;
        const cellW = sheetW / cols;
        const cellH = sheetH / rows;
        for (let index = 0; index < pages.length; index += count) {
          const sheet = outputDoc.addPage([sheetW, sheetH]);
          for (let slot = 0; slot < count; slot++) {
            const pageIndex = index + slot;
            if (pageIndex >= pages.length) break;
            const embedded = await outputDoc.embedPage(pages[pageIndex]);
            const scale = Math.min(cellW / embedded.width, cellH / embedded.height) * 0.94;
            const width = embedded.width * scale;
            const height = embedded.height * scale;
            const col = slot % cols;
            const row = Math.floor(slot / cols);
            sheet.drawPage(embedded, {
              x: col * cellW + (cellW - width) / 2,
              y: sheetH - (row + 1) * cellH + (cellH - height) / 2,
              width,
              height,
            });
          }
          setStatus('nup-status', `Building sheet ${Math.floor(index / count) + 1}…`);
        }
        output = await outputDoc.save();
        $('nup-result-info').textContent = `${formatBytes(output.length)} · ${outputDoc.getPageCount()} sheets`;
        const resultEl = $('nup-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(nupState.file?.name ?? 'document')}-nup.pdf` } : null),
        );
      } catch {
        showToolError('nup-error', 'Could not build the sheets from this PDF.');
      } finally {
        setStatus('nup-status', '');
      }
    });
  });
  $('nup-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(nupState.file?.name ?? 'document')}-nup.pdf`);
  });
}
}

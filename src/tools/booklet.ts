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

export function setupBooklet() {
  const state = setupSinglePdf('booklet');
  let output: Uint8Array | null = null;

  $('booklet-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('booklet-error');
      resetToolResult('booklet');
      setStatus('booklet-status', 'Arranging booklet pages…');
      try {
        const { PDFDocument } = await getPdfLib();
        const src = await loadPdf(state.bytes);
        const count = src.getPageCount();
        const totalSlots = Math.ceil(count / 4) * 4;
        const out = await PDFDocument.create();

        // A4 landscape sheet
        const sheetW = 841.89;
        const sheetH = 595.28;
        const halfW = sheetW / 2;

        const drawSlot = async (
          sheet: ReturnType<typeof out.addPage>,
          pageIdx: number,
          isRight: boolean,
        ) => {
          if (pageIdx >= count) return;
          const [embedded] = await out.embedPages([src.getPage(pageIdx)]);
          const scale = Math.min((halfW - 24) / embedded.width, (sheetH - 24) / embedded.height);
          const dw = embedded.width * scale;
          const dh = embedded.height * scale;
          const slotX = isRight ? halfW : 0;
          sheet.drawPage(embedded, {
            x: slotX + (halfW - dw) / 2,
            y: (sheetH - dh) / 2,
            width: dw,
            height: dh,
          });
        };

        for (let i = 0; i < totalSlots / 4; i++) {
          const lowA = 2 * i;
          const highA = totalSlots - 1 - 2 * i;
          const frontSheet = out.addPage([sheetW, sheetH]);
          await drawSlot(frontSheet, highA, false);
          await drawSlot(frontSheet, lowA, true);

          const lowB = 2 * i + 1;
          const highB = totalSlots - 2 - 2 * i;
          const backSheet = out.addPage([sheetW, sheetH]);
          await drawSlot(backSheet, lowB, false);
          await drawSlot(backSheet, highB, true);
        }

        output = new Uint8Array(await out.save());
        $('booklet-result-info').textContent = `${out.getPageCount()} booklet sides (${count} source pages) · ${formatBytes(output.length)}`;
        $('booklet-result').classList.remove('hidden');
        attachToolChain(
          $('booklet-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-booklet.pdf` } : null),
        );
      } catch {
        showToolError('booklet-error', 'Could not create booklet PDF. Ensure the file is a valid unencrypted PDF.');
      } finally {
        setStatus('booklet-status', '');
      }
    })();
  });

  $('booklet-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-booklet.pdf`);
  });
}

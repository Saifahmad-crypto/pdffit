import { $, attachToolChain, downloadBlob, formatBytes, getPdfLib, hideToolError, pdfBlob, setStatus, showToolError } from './shared';

export function setupPhotoSheet() {
  const input = $<HTMLInputElement>('photosheet-input');
  const layoutSelect = $<HTMLSelectElement>('photosheet-layout');
  const cutLines = $<HTMLInputElement>('photosheet-cutlines');
  const btn = $<HTMLButtonElement>('photosheet-btn');
  const resultEl = $('photosheet-result');
  const resultInfo = $('photosheet-result-info');
  const downloadPdf = $<HTMLButtonElement>('photosheet-download-pdf');
  const downloadJpg = $<HTMLButtonElement>('photosheet-download-jpg');
  let pdfOutput: Uint8Array | null = null;
  let jpgOutput: Blob | null = null;

  input.addEventListener('change', () => {
    btn.disabled = !(input.files && input.files.length > 0);
  });

  btn.addEventListener('click', () => {
    void (async () => {
      const file = input.files?.[0];
      if (!file) return;
      hideToolError('photosheet-error');
      resultEl.classList.add('hidden');
      setStatus('photosheet-status', 'Generating printable photo sheet…');
      btn.disabled = true;
      try {
        const bmp = await createImageBitmap(file);
        const mode = layoutSelect.value; // '4x6-8' | 'a4-12' | 'a4-24'
        const is4x6 = mode === '4x6-8';
        const dpi = 300;
        const sheetWIn = is4x6 ? 6 : 8.27;
        const sheetHIn = is4x6 ? 4 : 11.69;
        const cols = is4x6 ? 4 : 4;
        const rows = is4x6 ? 2 : mode === 'a4-24' ? 6 : 3;
        const count = cols * rows;

        const canvasW = Math.round(sheetWIn * dpi);
        const canvasH = Math.round(sheetHIn * dpi);
        const canvas = document.createElement('canvas');
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvasW, canvasH);

        const margin = Math.round(0.25 * dpi);
        const gap = Math.round(0.12 * dpi);
        const cellW = Math.floor((canvasW - margin * 2 - gap * (cols - 1)) / cols);
        const cellH = Math.floor((canvasH - margin * 2 - gap * (rows - 1)) / rows);

        // Preserve passport 35:45 aspect ratio inside cell
        const aspect = 35 / 45;
        let photoW = cellW;
        let photoH = Math.round(photoW / aspect);
        if (photoH > cellH) {
          photoH = cellH;
          photoW = Math.round(photoH * aspect);
        }

        const totalGridW = cols * photoW + (cols - 1) * gap;
        const totalGridH = rows * photoH + (rows - 1) * gap;
        const startX = Math.round((canvasW - totalGridW) / 2);
        const startY = Math.round((canvasH - totalGridH) / 2);

        const fitScale = Math.min(photoW / bmp.width, photoH / bmp.height);
        const dw = Math.round(bmp.width * fitScale);
        const dh = Math.round(bmp.height * fitScale);

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = startX + c * (photoW + gap);
            const y = startY + r * (photoH + gap);
            ctx.drawImage(bmp, x + Math.round((photoW - dw) / 2), y + Math.round((photoH - dh) / 2), dw, dh);
            if (cutLines.checked) {
              ctx.strokeStyle = '#cbd5e1';
              ctx.lineWidth = 2;
              ctx.strokeRect(x, y, photoW, photoH);
            }
          }
        }
        bmp.close();

        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.94));
        if (!blob) throw new Error('Could not encode photo sheet');
        jpgOutput = blob;

        const { PDFDocument } = await getPdfLib();
        const doc = await PDFDocument.create();
        const ptW = sheetWIn * 72;
        const ptH = sheetHIn * 72;
        const page = doc.addPage([ptW, ptH]);
        const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        page.drawImage(img, { x: 0, y: 0, width: ptW, height: ptH });
        pdfOutput = new Uint8Array(await doc.save());

        resultInfo.textContent = `${count} photos (${is4x6 ? '4×6 in' : 'A4'}) · ${formatBytes(pdfOutput.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (pdfOutput ? { bytes: pdfOutput, name: 'pdffit-passport-sheet.pdf' } : null),
        );
      } catch {
        showToolError('photosheet-error', 'Could not create photo sheet. Use a valid JPG, PNG, or WebP image.');
      } finally {
        setStatus('photosheet-status', '');
        btn.disabled = !(input.files && input.files.length > 0);
      }
    })();
  });

  downloadPdf.addEventListener('click', () => {
    if (pdfOutput) downloadBlob(pdfBlob(pdfOutput), 'pdffit-passport-sheet.pdf');
  });
  downloadJpg.addEventListener('click', () => {
    if (jpgOutput) downloadBlob(jpgOutput, 'pdffit-passport-sheet.jpg');
  });
}

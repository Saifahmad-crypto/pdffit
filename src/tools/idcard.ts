import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  setStatus,
  setupDrop,
  showToolError,
} from './shared';

async function imageToJpgBytes(file: File, grayscale: boolean): Promise<Uint8Array> {
  const bmp = await createImageBitmap(file);
  const maxW = 1200;
  const scale = Math.min(1, maxW / Math.max(bmp.width, bmp.height));
  const w = Math.max(64, Math.round(bmp.width * scale));
  const h = Math.max(64, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  if (grayscale) ctx.filter = 'grayscale(100%) contrast(108%)';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Could not encode card image');
  return new Uint8Array(await blob.arrayBuffer());
}

export function setupIdCard() {
  const frontDrop = $('idcard-front-drop');
  const backDrop = $('idcard-back-drop');
  const frontInput = $<HTMLInputElement>('idcard-front');
  const backInput = $<HTMLInputElement>('idcard-back');
  const frontName = $('idcard-front-name');
  const backName = $('idcard-back-name');
  const layoutSelect = $<HTMLSelectElement>('idcard-layout');
  const grayCheck = $<HTMLInputElement>('idcard-gray');
  const btn = $<HTMLButtonElement>('idcard-btn');
  const resultEl = $('idcard-result');
  const resultInfo = $('idcard-result-info');
  const downloadBtn = $<HTMLButtonElement>('idcard-download');
  let frontFile: File | null = null;
  let backFile: File | null = null;
  let output: Uint8Array | null = null;

  const updateBtn = () => {
    btn.disabled = !(frontFile && backFile);
  };
  setupDrop(frontDrop, frontInput, (files) => {
    frontFile = files[0];
    frontName.textContent = `${frontFile.name} (${formatBytes(frontFile.size)})`;
    updateBtn();
  });
  setupDrop(backDrop, backInput, (files) => {
    backFile = files[0];
    backName.textContent = `${backFile.name} (${formatBytes(backFile.size)})`;
    updateBtn();
  });

  btn.addEventListener('click', () => {
    void (async () => {
      if (!frontFile || !backFile) return;
      hideToolError('idcard-error');
      resultEl.classList.add('hidden');
      setStatus('idcard-status', 'Building A4 ID Card sheet…');
      btn.disabled = true;
      try {
        const [{ PDFDocument, rgb }, frontBytes, backBytes] = await Promise.all([
          getPdfLib(),
          imageToJpgBytes(frontFile, grayCheck.checked),
          imageToJpgBytes(backFile, grayCheck.checked),
        ]);
        const doc = await PDFDocument.create();
        const page = doc.addPage([595.28, 841.89]); // A4 portrait
        const [frontImg, backImg] = await Promise.all([
          doc.embedJpg(frontBytes),
          doc.embedJpg(backBytes),
        ]);

        // Standard CR80 ID card size: 85.6 × 54 mm -> 242.6 × 153.1 pt
        const cardW = 242.6;
        const cardH = 153.1;
        const drawCard = (img: typeof frontImg, x: number, y: number) => {
          page.drawRectangle({
            x,
            y,
            width: cardW,
            height: cardH,
            borderColor: rgb(0.82, 0.84, 0.87),
            borderWidth: 0.8,
          });
          const s = Math.min((cardW - 8) / img.width, (cardH - 8) / img.height);
          const dw = img.width * s;
          const dh = img.height * s;
          page.drawImage(img, {
            x: x + (cardW - dw) / 2,
            y: y + (cardH - dh) / 2,
            width: dw,
            height: dh,
          });
        };

        if (layoutSelect.value === 'side') {
          const gap = 24;
          const startX = (595.28 - (cardW * 2 + gap)) / 2;
          const y = 841.89 - 80 - cardH;
          drawCard(frontImg, startX, y);
          drawCard(backImg, startX + cardW + gap, y);
        } else {
          const x = (595.28 - cardW) / 2;
          const topY = 841.89 - 100 - cardH;
          drawCard(frontImg, x, topY);
          drawCard(backImg, x, topY - cardH - 28);
        }

        output = new Uint8Array(await doc.save());
        resultInfo.textContent = `A4 ID Card PDF · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: 'pdffit-id-card.pdf' } : null),
        );
      } catch {
        showToolError('idcard-error', 'Could not create ID Card PDF. Use JPG, PNG, or WebP images.');
      } finally {
        setStatus('idcard-status', '');
        updateBtn();
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'pdffit-id-card.pdf');
  });
}

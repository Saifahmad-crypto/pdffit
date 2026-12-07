import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  setStatus,
  showToolError,
} from './shared';

async function imageFileToJpgBytes(file: File): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(16, img.naturalWidth);
    canvas.height = Math.max(16, img.naturalHeight);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Encode failed');
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function setupCollage() {
  const drop = $('collage-drop');
  const input = $<HTMLInputElement>('collage-input');
  const meta = $('collage-meta');
  const gridSelect = $<HTMLSelectElement>('collage-grid');
  const sizeSelect = $<HTMLSelectElement>('collage-size');
  const borderCheck = $<HTMLInputElement>('collage-border');
  const btn = $<HTMLButtonElement>('collage-btn');
  const resultEl = $('collage-result');
  const resultInfo = $('collage-result-info');
  const downloadBtn = $<HTMLButtonElement>('collage-download');
  let files: File[] = [];
  let output: Uint8Array | null = null;

  const setFiles = (list: FileList | null) => {
    files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
    meta.textContent = files.length > 0 ? `${files.length} image${files.length === 1 ? '' : 's'} selected` : 'No images chosen';
    btn.disabled = files.length === 0;
    resultEl.classList.add('hidden');
    hideToolError('collage-error');
  };

  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('dragging');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('dragging');
    if (e.dataTransfer?.files) setFiles(e.dataTransfer.files);
  });
  input.addEventListener('change', () => setFiles(input.files));

  btn.addEventListener('click', () => {
    void (async () => {
      if (files.length === 0) return;
      hideToolError('collage-error');
      resultEl.classList.add('hidden');
      setStatus('collage-status', 'Building collage PDF…');
      try {
        const { PDFDocument, rgb } = await getPdfLib();
        const out = await PDFDocument.create();
        const [cols, rows] = gridSelect.value.split('x').map((n) => parseInt(n, 10) || 2);
        const perPage = cols * rows;
        const pageDims: [number, number] = sizeSelect.value === 'letter' ? [612, 792] : [595.28, 841.89];
        const [pw, ph] = pageDims;
        const margin = 28;
        const gap = 14;
        const cellW = (pw - margin * 2 - gap * (cols - 1)) / cols;
        const cellH = (ph - margin * 2 - gap * (rows - 1)) / rows;

        for (let i = 0; i < files.length; i += perPage) {
          const page = out.addPage([pw, ph]);
          const slice = files.slice(i, i + perPage);
          for (let idx = 0; idx < slice.length; idx++) {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const cellX = margin + col * (cellW + gap);
            const cellY = ph - margin - (row + 1) * cellH - row * gap;

            if (borderCheck.checked) {
              page.drawRectangle({
                x: cellX,
                y: cellY,
                width: cellW,
                height: cellH,
                borderColor: rgb(0.82, 0.85, 0.9),
                borderWidth: 0.75,
              });
            }

            const imgData = await imageFileToJpgBytes(slice[idx]);
            const embedded = await out.embedJpg(imgData.bytes);
            const pad = 4;
            const availW = cellW - pad * 2;
            const availH = cellH - pad * 2;
            const scale = Math.min(availW / imgData.width, availH / imgData.height);
            const drawW = imgData.width * scale;
            const drawH = imgData.height * scale;
            page.drawImage(embedded, {
              x: cellX + (cellW - drawW) / 2,
              y: cellY + (cellH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
          }
        }

        output = new Uint8Array(await out.save());
        resultInfo.textContent = `${files.length} image${files.length === 1 ? '' : 's'} on ${out.getPageCount()} page${out.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: 'photo-collage.pdf' } : null),
        );
      } catch {
        showToolError('collage-error', 'Could not create collage PDF from these images.');
      } finally {
        setStatus('collage-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'photo-collage.pdf');
  });
}

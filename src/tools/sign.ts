import {
  $,
  MM_TO_PT,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  setupTapToPlace,
  showToast,
  showToolError,
} from './shared';

export function setupSign() {
  const pad = $<HTMLCanvasElement>('sign-pad');
  const clearPadBtn = $('sign-clear-pad');
  const uploadInput = $<HTMLInputElement>('sign-upload');
  const pageInput = $<HTMLInputElement>('sign-page');
  const posSelect = $<HTMLSelectElement>('sign-position');
  const sizeInput = $<HTMLInputElement>('sign-size');
  const btn = $<HTMLButtonElement>('sign-btn');

  let hasDrawn = false;
  let uploadedPng: Uint8Array | null = null;
  let output: Uint8Array | null = null;

  const tapPlace = setupTapToPlace('sign');
  const state = setupSinglePdf('sign', {
    onLoad: (loaded) => {
      pageInput.max = String(loaded.pages);
      if (Number(pageInput.value) > loaded.pages) pageInput.value = String(loaded.pages);
      if (loaded.bytes) tapPlace.loadPage(loaded.bytes, Number(pageInput.value) || 1);
    },
  });

  const ctx = pad.getContext('2d');
  const colorSelect = $<HTMLSelectElement>('sign-color');
  const typeInput = $<HTMLInputElement>('sign-type-input');
  const typeBtn = $<HTMLButtonElement>('sign-type-btn');
  const saveLocalBtn = $<HTMLButtonElement>('sign-save-local');
  const loadLocalBtn = $<HTMLButtonElement>('sign-load-local');
  const SAVED_SIGN_KEY = 'pdffit-saved-sign';

  if (ctx) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = colorSelect.value || '#111111';
  }
  colorSelect.addEventListener('change', () => {
    if (ctx) ctx.strokeStyle = colorSelect.value;
  });

  const refreshSavedBtn = () => {
    try {
      loadLocalBtn.classList.toggle('hidden', !localStorage.getItem(SAVED_SIGN_KEY));
    } catch {
      loadLocalBtn.classList.add('hidden');
    }
  };
  refreshSavedBtn();

  typeBtn.addEventListener('click', () => {
    const name = typeInput.value.trim();
    if (!name || !ctx) {
      showToolError('sign-error', 'Type a name first to generate signature.');
      return;
    }
    hideToolError('sign-error');
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.save();
    ctx.fillStyle = colorSelect.value || '#111111';
    ctx.font = 'italic 54px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, pad.width / 2, pad.height / 2, pad.width - 32);
    ctx.restore();
    uploadedPng = null;
    hasDrawn = true;
  });

  saveLocalBtn.addEventListener('click', () => {
    if (!hasDrawn && !uploadedPng) {
      showToolError('sign-error', 'Draw, type, or upload a signature first.');
      return;
    }
    try {
      const dataUrl = pad.toDataURL('image/png');
      localStorage.setItem(SAVED_SIGN_KEY, dataUrl);
      refreshSavedBtn();
      showToast('Signature saved for future PDFs!');
    } catch {
      showToolError('sign-error', 'Could not save signature locally.');
    }
  });

  loadLocalBtn.addEventListener('click', () => {
    try {
      const dataUrl = localStorage.getItem(SAVED_SIGN_KEY);
      if (!dataUrl || !ctx) return;
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, pad.width, pad.height);
        ctx.drawImage(img, 0, 0, pad.width, pad.height);
        uploadedPng = null;
        hasDrawn = true;
        showToast('Loaded saved signature');
      };
      img.src = dataUrl;
    } catch {
      // Ignore storage errors.
    }
  });

  let drawing = false;
  const point = (event: PointerEvent) => {
    const rect = pad.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * pad.width,
      y: ((event.clientY - rect.top) / rect.height) * pad.height,
    };
  };

  pad.addEventListener('pointerdown', (event) => {
    if (!ctx) return;
    drawing = true;
    uploadedPng = null;
    pad.setPointerCapture(event.pointerId);
    const pt = point(event);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  });

  pad.addEventListener('pointermove', (event) => {
    if (!drawing || !ctx) return;
    const pt = point(event);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    hasDrawn = true;
  });

  const stopDraw = () => {
    drawing = false;
  };
  pad.addEventListener('pointerup', stopDraw);
  pad.addEventListener('pointercancel', stopDraw);

  clearPadBtn.addEventListener('click', () => {
    if (ctx) ctx.clearRect(0, 0, pad.width, pad.height);
    hasDrawn = false;
    uploadedPng = null;
    uploadInput.value = '';
  });

  uploadInput.addEventListener('change', () => {
    const file = uploadInput.files?.[0];
    if (!file) return;
    void (async () => {
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Invalid image'));
          img.src = url;
        });
        const temp = document.createElement('canvas');
        temp.width = img.naturalWidth || 300;
        temp.height = img.naturalHeight || 120;
        temp.getContext('2d')?.drawImage(img, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => temp.toBlob(resolve, 'image/png'));
        if (blob) {
          uploadedPng = new Uint8Array(await blob.arrayBuffer());
          hasDrawn = false;
          if (ctx) {
            ctx.clearRect(0, 0, pad.width, pad.height);
            const scale = Math.min(pad.width / temp.width, pad.height / temp.height) * 0.85;
            const w = temp.width * scale;
            const h = temp.height * scale;
            ctx.drawImage(img, (pad.width - w) / 2, (pad.height - h) / 2, w, h);
          }
        }
      } catch {
        showToolError('sign-error', 'Could not read signature image.');
      } finally {
        URL.revokeObjectURL(url);
      }
    })();
  });

  btn.addEventListener('click', () => {
    void runBusy('sign-btn', async () => {
      if (!state.bytes) return;
      hideToolError('sign-error');
      resetToolResult('sign');

      let pngBytes = uploadedPng;
      if (!pngBytes) {
        if (!hasDrawn) {
          showToolError('sign-error', 'Draw a signature or upload a PNG first.');
          return;
        }
        const blob = await new Promise<Blob | null>((resolve) => pad.toBlob(resolve, 'image/png'));
        if (!blob) return;
        pngBytes = new Uint8Array(await blob.arrayBuffer());
      }

      setStatus('sign-status', 'Signing…');
      try {
        const doc = await loadPdf(state.bytes);
        const total = doc.getPageCount();
        const pageNum = Math.min(total, Math.max(1, Number(pageInput.value) || 1));
        const page = doc.getPage(pageNum - 1);
        const embedded = await doc.embedPng(pngBytes);

        const targetW = Math.min(140, Math.max(15, Number(sizeInput.value) || 45)) * MM_TO_PT;
        const targetH = (embedded.height / embedded.width) * targetW;
        const { width, height } = page.getSize();
        const margin = 16 * MM_TO_PT;

        let x = width - targetW - margin;
        let y = margin;
        const custom = tapPlace.getPosition();
        if (custom) {
          x = Math.max(4, Math.min(width - targetW - 4, custom.nx * width - targetW / 2));
          y = Math.max(4, Math.min(height - targetH - 4, (1 - custom.ny) * height - targetH / 2));
        } else if (posSelect.value === 'bottom-left') {
          x = margin;
        } else if (posSelect.value === 'bottom-center') {
          x = (width - targetW) / 2;
        } else if (posSelect.value === 'center') {
          x = (width - targetW) / 2;
          y = (height - targetH) / 2;
        }

        page.drawImage(embedded, { x, y, width: targetW, height: targetH });
        output = await doc.save();
        const resultEl = $('sign-result');
        $('sign-result-info').textContent = `${formatBytes(output.length)} · Page ${pageNum}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'flatten', label: 'Flatten' },
            { id: 'protect', label: 'Protect' },
            { id: 'compress', label: 'Compress PDF' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-signed.pdf` } : null),
        );
      } catch {
        showToolError('sign-error', 'Could not place signature on this PDF.');
      } finally {
        setStatus('sign-status', '');
      }
    });
  });

  $('sign-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-signed.pdf`);
    }
  });
}

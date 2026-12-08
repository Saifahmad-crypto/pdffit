import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  runBusy,
  setStatus,
  setupDrop,
  showToolError,
} from './shared';

interface SheetLayout {
  is4x6: boolean;
  sheetWIn: number;
  sheetHIn: number;
  cols: number;
  rows: number;
  count: number;
}

function getLayout(mode: string): SheetLayout {
  const is4x6 = mode === '4x6-8';
  const cols = 4;
  const rows = is4x6 ? 2 : mode === 'a4-24' ? 6 : 3;
  return {
    is4x6,
    sheetWIn: is4x6 ? 6 : 8.27,
    sheetHIn: is4x6 ? 4 : 11.69,
    cols,
    rows,
    count: cols * rows,
  };
}

function getGridGeometry(canvasW: number, canvasH: number, dpi: number, layout: SheetLayout) {
  const margin = Math.round(0.25 * dpi);
  const gap = Math.round(0.12 * dpi);
  const cellW = Math.floor((canvasW - margin * 2 - gap * (layout.cols - 1)) / layout.cols);
  const cellH = Math.floor((canvasH - margin * 2 - gap * (layout.rows - 1)) / layout.rows);
  const aspect = 35 / 45;
  let photoW = cellW;
  let photoH = Math.round(photoW / aspect);
  if (photoH > cellH) {
    photoH = cellH;
    photoW = Math.round(photoH * aspect);
  }
  const totalGridW = layout.cols * photoW + (layout.cols - 1) * gap;
  const totalGridH = layout.rows * photoH + (layout.rows - 1) * gap;
  const startX = Math.round((canvasW - totalGridW) / 2);
  const startY = Math.round((canvasH - totalGridH) / 2);
  return { gap, photoW, photoH, startX, startY };
}

function renderSheetCanvas(
  canvas: HTMLCanvasElement,
  bmp: ImageBitmap,
  dpi: number,
  layout: SheetLayout,
  options: {
    cutLines: boolean;
    zoom: number;
    panX: number;
    panY: number;
    disabledSlots: Set<number>;
    isPreview: boolean;
  },
) {
  const canvasW = Math.round(layout.sheetWIn * dpi);
  const canvasH = Math.round(layout.sheetHIn * dpi);
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const { gap, photoW, photoH, startX, startY } = getGridGeometry(canvasW, canvasH, dpi, layout);
  const baseScale = Math.max(photoW / bmp.width, photoH / bmp.height);
  const drawScale = baseScale * options.zoom;
  const dw = bmp.width * drawScale;
  const dh = bmp.height * drawScale;
  const maxOffsetX = Math.max(0, (dw - photoW) / 2);
  const maxOffsetY = Math.max(0, (dh - photoH) / 2);

  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const slotIndex = r * layout.cols + c;
      const x = startX + c * (photoW + gap);
      const y = startY + r * (photoH + gap);

      if (options.disabledSlots.has(slotIndex)) {
        if (options.isPreview) {
          ctx.save();
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(x, y, photoW, photoH);
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, photoW, photoH);
          ctx.fillStyle = '#64748b';
          ctx.font = `600 ${Math.max(10, Math.round(photoW * 0.16))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Skip', x + photoW / 2, y + photoH / 2);
          ctx.restore();
        }
        continue;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, photoW, photoH);
      ctx.clip();
      const dx = x + (photoW - dw) / 2 + options.panX * maxOffsetX;
      const dy = y + (photoH - dh) / 2 + options.panY * maxOffsetY;
      ctx.drawImage(bmp, dx, dy, dw, dh);
      ctx.restore();

      if (options.cutLines) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = Math.max(1, dpi / 150);
        ctx.strokeRect(x, y, photoW, photoH);
      }
    }
  }
}

export function setupPhotoSheet() {
  const drop = $('photosheet-drop');
  const input = $<HTMLInputElement>('photosheet-input');
  const fileName = $('photosheet-name');
  const layoutSelect = $<HTMLSelectElement>('photosheet-layout');
  const cutLines = $<HTMLInputElement>('photosheet-cutlines');
  const editor = $('photosheet-editor');
  const zoomInput = $<HTMLInputElement>('photosheet-zoom');
  const resetFrameBtn = $('photosheet-reset-frame');
  const resetSlotsBtn = $('photosheet-reset-slots');
  const previewCanvas = $<HTMLCanvasElement>('photosheet-preview');
  const btn = $<HTMLButtonElement>('photosheet-btn');
  const resultEl = $('photosheet-result');
  const resultInfo = $('photosheet-result-info');
  const downloadPdf = $<HTMLButtonElement>('photosheet-download-pdf');
  const downloadJpg = $<HTMLButtonElement>('photosheet-download-jpg');

  let currentFile: File | null = null;
  let previewBmp: ImageBitmap | null = null;
  let pdfOutput: Uint8Array | null = null;
  let jpgOutput: Blob | null = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  const disabledSlots = new Set<number>();

  const drawLivePreview = () => {
    if (!previewBmp) return;
    const layout = getLayout(layoutSelect.value);
    const previewDpi = layout.is4x6 ? 76 : 56;
    renderSheetCanvas(previewCanvas, previewBmp, previewDpi, layout, {
      cutLines: cutLines.checked,
      zoom,
      panX,
      panY,
      disabledSlots,
      isPreview: true,
    });
  };

  setupDrop(drop, input, (files) => {
    const file = files[0];
    if (!file) return;
    currentFile = file;
    fileName.textContent = `${file.name} (${formatBytes(file.size)})`;
    btn.disabled = false;
    hideToolError('photosheet-error');
    void createImageBitmap(file)
      .then((bmp) => {
        previewBmp?.close();
        previewBmp = bmp;
        zoom = 1;
        panX = 0;
        panY = 0;
        zoomInput.value = '1';
        disabledSlots.clear();
        editor.classList.remove('hidden');
        drawLivePreview();
      })
      .catch(() => {
        editor.classList.add('hidden');
      });
  });

  layoutSelect.addEventListener('change', () => {
    disabledSlots.clear();
    drawLivePreview();
  });
  cutLines.addEventListener('change', drawLivePreview);
  zoomInput.addEventListener('input', () => {
    zoom = Math.max(1, Math.min(2.5, Number(zoomInput.value) || 1));
    drawLivePreview();
  });
  resetFrameBtn.addEventListener('click', () => {
    zoom = 1;
    panX = 0;
    panY = 0;
    zoomInput.value = '1';
    drawLivePreview();
  });
  resetSlotsBtn.addEventListener('click', () => {
    disabledSlots.clear();
    drawLivePreview();
  });

  let dragActive = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let startPanX = 0;
  let startPanY = 0;

  previewCanvas.addEventListener('pointerdown', (e) => {
    if (!previewBmp) return;
    dragActive = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    startPanX = panX;
    startPanY = panY;
    previewCanvas.setPointerCapture(e.pointerId);
  });

  previewCanvas.addEventListener('pointermove', (e) => {
    if (!dragActive || !previewBmp) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
    if (!moved) return;
    panX = Math.max(-1, Math.min(1, startPanX + dx / 60));
    panY = Math.max(-1, Math.min(1, startPanY + dy / 60));
    drawLivePreview();
  });

  previewCanvas.addEventListener('pointerup', (e) => {
    if (!dragActive) return;
    dragActive = false;
    if (!moved && previewBmp) {
      const rect = previewCanvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * previewCanvas.width;
      const py = ((e.clientY - rect.top) / rect.height) * previewCanvas.height;
      const layout = getLayout(layoutSelect.value);
      const previewDpi = layout.is4x6 ? 76 : 56;
      const geom = getGridGeometry(previewCanvas.width, previewCanvas.height, previewDpi, layout);
      for (let r = 0; r < layout.rows; r++) {
        for (let c = 0; c < layout.cols; c++) {
          const sx = geom.startX + c * (geom.photoW + geom.gap);
          const sy = geom.startY + r * (geom.photoH + geom.gap);
          if (px >= sx && px <= sx + geom.photoW && py >= sy && py <= sy + geom.photoH) {
            const idx = r * layout.cols + c;
            if (disabledSlots.has(idx)) disabledSlots.delete(idx);
            else if (disabledSlots.size < layout.count - 1) disabledSlots.add(idx);
            drawLivePreview();
            return;
          }
        }
      }
    }
  });

  btn.addEventListener('click', () => {
    void runBusy('photosheet-btn', async () => {
      const file = currentFile;
      if (!file) return;
      hideToolError('photosheet-error');
      resultEl.classList.add('hidden');
      setStatus('photosheet-status', 'Generating printable photo sheet…');
      try {
        const bmp = await createImageBitmap(file);
        const layout = getLayout(layoutSelect.value);
        const canvas = document.createElement('canvas');
        renderSheetCanvas(canvas, bmp, 300, layout, {
          cutLines: cutLines.checked,
          zoom,
          panX,
          panY,
          disabledSlots,
          isPreview: false,
        });
        bmp.close();

        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.94));
        if (!blob) throw new Error('Could not encode photo sheet');
        jpgOutput = blob;

        const { PDFDocument } = await getPdfLib();
        const doc = await PDFDocument.create();
        const ptW = layout.sheetWIn * 72;
        const ptH = layout.sheetHIn * 72;
        const page = doc.addPage([ptW, ptH]);
        const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        page.drawImage(img, { x: 0, y: 0, width: ptW, height: ptH });
        pdfOutput = new Uint8Array(await doc.save());

        const activeCount = layout.count - disabledSlots.size;
        resultInfo.textContent = `${activeCount} photos (${layout.is4x6 ? '4×6 in' : 'A4'}) · ${formatBytes(pdfOutput.length)}`;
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
        btn.disabled = !currentFile;
      }
    });
  });

  downloadPdf.addEventListener('click', () => {
    if (pdfOutput) downloadBlob(pdfBlob(pdfOutput), 'pdffit-passport-sheet.pdf');
  });
  downloadJpg.addEventListener('click', () => {
    if (jpgOutput) downloadBlob(jpgOutput, 'pdffit-passport-sheet.jpg');
  });
}

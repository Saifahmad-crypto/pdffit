import {
  $,
  baseName,
  downloadBlob,
  formatBytes,
  hideToolError,
  runBusy,
  setStatus,
  setupDrop,
  showToast,
  showToolError,
} from './shared';

type EditorTab = 'crop' | 'transform' | 'adjust' | 'markup';
type MarkupKind = 'blur' | 'draw' | 'text';

interface RectNorm {
  x: number;
  y: number;
  w: number;
  h: number;
}

type MarkupOp =
  | { kind: 'blur'; rect: RectNorm }
  | { kind: 'draw'; points: Array<{ x: number; y: number }>; color: string; size: number }
  | { kind: 'text'; x: number; y: number; text: string; color: string; size: number };

const ASPECT_MAP: Record<string, number | null> = {
  free: null,
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '35:45': 35 / 45,
  a4: 210 / 297,
};

export function setupImgEditor() {
  const drop = $('imgeditor-drop');
  const input = $<HTMLInputElement>('imgeditor-input');
  const workspace = $('imgeditor-workspace');
  const canvas = $<HTMLCanvasElement>('imgeditor-canvas');
  const dimsEl = $('imgeditor-dims');
  const formatSelect = $<HTMLSelectElement>('imgeditor-format');
  const qualityInput = $<HTMLInputElement>('imgeditor-quality');
  const qualityVal = $('imgeditor-quality-val');
  const btn = $<HTMLButtonElement>('imgeditor-btn');
  const resultEl = $('imgeditor-result');
  const resultInfo = $('imgeditor-result-info');
  const downloadBtn = $<HTMLButtonElement>('imgeditor-download');

  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('#imgeditor-tabs [data-edtab]'));
  const tabPanels = Array.from(document.querySelectorAll<HTMLElement>('#tool-imgeditor [data-edpanel]'));
  const ratioBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('#imgeditor-ratios [data-ratio]'));

  const straightenInput = $<HTMLInputElement>('imgeditor-straighten');
  const straightenVal = $('imgeditor-straighten-val');
  const brightInput = $<HTMLInputElement>('imgeditor-bright');
  const contrastInput = $<HTMLInputElement>('imgeditor-contrast');
  const satInput = $<HTMLInputElement>('imgeditor-sat');
  const filterPreset = $<HTMLSelectElement>('imgeditor-preset');

  const markupKindSelect = $<HTMLSelectElement>('imgeditor-markup-kind');
  const markupText = $<HTMLInputElement>('imgeditor-markup-text');
  const markupColor = $<HTMLInputElement>('imgeditor-markup-color');
  const markupUndoBtn = $<HTMLButtonElement>('imgeditor-undo');
  const targetWInput = $<HTMLInputElement>('imgeditor-target-w');
  const targetHInput = $<HTMLInputElement>('imgeditor-target-h');
  const circleCheck = $<HTMLInputElement>('imgeditor-circle');

  let currentFile: File | null = null;
  let sourceBmp: ImageBitmap | null = null;
  let activeTab: EditorTab = 'crop';
  let aspectKey = 'free';
  let cropRect: RectNorm = { x: 0, y: 0, w: 1, h: 1 };
  let rotQuarter = 0; // 0, 1, 2, 3
  let flipH = false;
  let flipV = false;
  let straightenDeg = 0;
  let brightness = 100;
  let contrast = 100;
  let saturate = 100;
  let grayscale = 0;
  const markups: MarkupOp[] = [];
  let outputBlob: Blob | null = null;
  let outputExt = 'jpg';

  function getTransformedSize(w: number, h: number) {
    const swap = rotQuarter % 2 === 1;
    return { w: swap ? h : w, h: swap ? w : h };
  }

  function buildFilterString(): string {
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) grayscale(${grayscale}%)`;
  }

  function drawTransformedBase(
    target: HTMLCanvasElement,
    maxDim: number | null,
    withFilter: boolean,
  ) {
    if (!sourceBmp) return;
    const base = getTransformedSize(sourceBmp.width, sourceBmp.height);
    const scale = maxDim ? Math.min(1, maxDim / Math.max(base.w, base.h)) : 1;
    target.width = Math.max(1, Math.round(base.w * scale));
    target.height = Math.max(1, Math.round(base.h * scale));
    const ctx = target.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, target.width, target.height);
    if (withFilter) ctx.filter = buildFilterString();
    ctx.translate(target.width / 2, target.height / 2);
    ctx.rotate(((rotQuarter * 90 + straightenDeg) * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    const drawW = sourceBmp.width * scale;
    const drawH = sourceBmp.height * scale;
    ctx.drawImage(sourceBmp, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  function applyMarkupsToCanvas(target: HTMLCanvasElement, scaleFactor: number) {
    const ctx = target.getContext('2d');
    if (!ctx) return;
    for (const op of markups) {
      if (op.kind === 'blur') {
        const rx = Math.max(0, Math.round(op.rect.x * target.width));
        const ry = Math.max(0, Math.round(op.rect.y * target.height));
        const rw = Math.max(4, Math.round(op.rect.w * target.width));
        const rh = Math.max(4, Math.round(op.rect.h * target.height));
        const block = Math.max(6, Math.round(Math.min(rw, rh) / 8));
        const sw = Math.max(1, Math.floor(rw / block));
        const sh = Math.max(1, Math.floor(rh / block));
        const tmp = document.createElement('canvas');
        tmp.width = sw;
        tmp.height = sh;
        const tctx = tmp.getContext('2d');
        if (tctx) {
          tctx.drawImage(target, rx, ry, rw, rh, 0, 0, sw, sh);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, 0, 0, sw, sh, rx, ry, rw, rh);
          ctx.restore();
        }
      } else if (op.kind === 'draw' && op.points.length > 1) {
        ctx.save();
        ctx.strokeStyle = op.color;
        ctx.lineWidth = Math.max(2, op.size * scaleFactor);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(op.points[0].x * target.width, op.points[0].y * target.height);
        for (let i = 1; i < op.points.length; i++) {
          ctx.lineTo(op.points[i].x * target.width, op.points[i].y * target.height);
        }
        ctx.stroke();
        ctx.restore();
      } else if (op.kind === 'text' && op.text) {
        ctx.save();
        ctx.fillStyle = op.color;
        const px = Math.max(14, Math.round(op.size * scaleFactor));
        ctx.font = `700 ${px}px system-ui, sans-serif`;
        ctx.fillText(op.text, op.x * target.width, op.y * target.height);
        ctx.restore();
      }
    }
  }

  function renderPreview() {
    if (!sourceBmp) return;
    drawTransformedBase(canvas, 680, true);
    const base = getTransformedSize(sourceBmp.width, sourceBmp.height);
    const previewScale = canvas.width / Math.max(1, base.w);
    applyMarkupsToCanvas(canvas, previewScale);

    const ctx = canvas.getContext('2d');
    if (ctx && (cropRect.x > 0 || cropRect.y > 0 || cropRect.w < 1 || cropRect.h < 1 || activeTab === 'crop' || circleCheck.checked)) {
      const cx = cropRect.x * canvas.width;
      const cy = cropRect.y * canvas.height;
      const cw = cropRect.w * canvas.width;
      const ch = cropRect.h * canvas.height;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      if (circleCheck.checked) {
        ctx.ellipse(cx + cw / 2, cy + ch / 2, Math.max(1, cw / 2), Math.max(1, ch / 2), 0, 0, Math.PI * 2);
      } else {
        ctx.rect(cx, cy, cw, ch);
      }
      ctx.fill('evenodd');

      // 3x3 Rule-of-Thirds grid inside crop area
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        const gx = cx + (cw * i) / 3;
        const gy = cy + (ch * i) / 3;
        ctx.beginPath();
        ctx.moveTo(gx, cy);
        ctx.lineTo(gx, cy + ch);
        ctx.moveTo(cx, gy);
        ctx.lineTo(cx + cw, gy);
        ctx.stroke();
      }

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      if (circleCheck.checked) {
        ctx.beginPath();
        ctx.ellipse(cx + cw / 2, cy + ch / 2, Math.max(1, cw / 2), Math.max(1, ch / 2), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(cx, cy, cw, ch);
      }

      // Corner resize handles
      const hs = 8;
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      for (const [hx, hy] of [
        [cx, cy],
        [cx + cw, cy],
        [cx, cy + ch],
        [cx + cw, cy + ch],
      ]) {
        ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
      ctx.restore();
    }

    const rawW = Math.max(1, Math.round(base.w * cropRect.w));
    const rawH = Math.max(1, Math.round(base.h * cropRect.h));
    const reqW = Number(targetWInput.value) || 0;
    const reqH = Number(targetHInput.value) || 0;
    const outW = reqW >= 16 ? Math.round(reqW) : reqH >= 16 ? Math.round((rawW / rawH) * reqH) : rawW;
    const outH = reqH >= 16 ? Math.round(reqH) : reqW >= 16 ? Math.round((rawH / rawW) * reqW) : rawH;
    dimsEl.textContent = `${outW} × ${outH} px`;
    markupUndoBtn.disabled = markups.length === 0;
  }

  function resetAll() {
    cropRect = { x: 0, y: 0, w: 1, h: 1 };
    aspectKey = 'free';
    rotQuarter = 0;
    flipH = false;
    flipV = false;
    straightenDeg = 0;
    brightness = 100;
    contrast = 100;
    saturate = 100;
    grayscale = 0;
    markups.length = 0;
    straightenInput.value = '0';
    straightenVal.textContent = '0°';
    brightInput.value = '100';
    contrastInput.value = '100';
    satInput.value = '100';
    filterPreset.value = 'original';
    targetWInput.value = '';
    targetHInput.value = '';
    circleCheck.checked = false;
    ratioBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === 'free'));
  }

  targetWInput.addEventListener('input', renderPreview);
  targetHInput.addEventListener('input', renderPreview);
  circleCheck.addEventListener('change', () => {
    if (circleCheck.checked) {
      formatSelect.value = 'png';
      aspectKey = '1:1';
      ratioBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === '1:1'));
      if (sourceBmp) {
        const base = getTransformedSize(sourceBmp.width, sourceBmp.height);
        const imgAspect = base.w / base.h;
        let nw = 0.84;
        let nh = nw * imgAspect;
        if (nh > 0.84) {
          nh = 0.84;
          nw = nh / imgAspect;
        }
        cropRect = { x: (1 - nw) / 2, y: (1 - nh) / 2, w: nw, h: nh };
      }
    }
    renderPreview();
  });

  setupDrop(drop, input, (files) => {
    const file = files[0];
    if (!file || (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp)$/i.test(file.name))) {
      showToolError('imgeditor-error', 'Please choose a JPG, PNG, or WebP image.');
      return;
    }
    hideToolError('imgeditor-error');
    resultEl.classList.add('hidden');
    outputBlob = null;
    currentFile = file;
    void createImageBitmap(file)
      .then((bmp) => {
        sourceBmp?.close();
        sourceBmp = bmp;
        resetAll();
        workspace.classList.remove('hidden');
        btn.disabled = false;
        renderPreview();
      })
      .catch(() => {
        showToolError('imgeditor-error', 'Could not decode this image file.');
      });
  });

  tabBtns.forEach((tbtn) => {
    tbtn.addEventListener('click', () => {
      activeTab = (tbtn.dataset.edtab as EditorTab) || 'crop';
      tabBtns.forEach((b) => b.classList.toggle('active', b === tbtn));
      tabPanels.forEach((p) => p.classList.toggle('hidden', p.dataset.edpanel !== activeTab));
      renderPreview();
    });
  });

  ratioBtns.forEach((rbtn) => {
    rbtn.addEventListener('click', () => {
      aspectKey = rbtn.dataset.ratio || 'free';
      ratioBtns.forEach((b) => b.classList.toggle('active', b === rbtn));
      const ratio = ASPECT_MAP[aspectKey];
      if (ratio && sourceBmp) {
        const base = getTransformedSize(sourceBmp.width, sourceBmp.height);
        const imgAspect = base.w / base.h;
        let nw = 0.86;
        let nh = (nw * imgAspect) / ratio;
        if (nh > 0.86) {
          nh = 0.86;
          nw = (nh * ratio) / imgAspect;
        }
        cropRect = { x: (1 - nw) / 2, y: (1 - nh) / 2, w: nw, h: nh };
      } else {
        cropRect = { x: 0, y: 0, w: 1, h: 1 };
      }
      renderPreview();
    });
  });

  $('imgeditor-crop-reset').addEventListener('click', () => {
    cropRect = { x: 0, y: 0, w: 1, h: 1 };
    aspectKey = 'free';
    ratioBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === 'free'));
    renderPreview();
  });

  $('imgeditor-rot-left').addEventListener('click', () => {
    rotQuarter = (rotQuarter + 3) % 4;
    renderPreview();
  });
  $('imgeditor-rot-right').addEventListener('click', () => {
    rotQuarter = (rotQuarter + 1) % 4;
    renderPreview();
  });
  $('imgeditor-flip-h').addEventListener('click', () => {
    flipH = !flipH;
    renderPreview();
  });
  $('imgeditor-flip-v').addEventListener('click', () => {
    flipV = !flipV;
    renderPreview();
  });
  straightenInput.addEventListener('input', () => {
    straightenDeg = Number(straightenInput.value) || 0;
    straightenVal.textContent = `${straightenDeg}°`;
    renderPreview();
  });

  const syncAdjust = () => {
    brightness = Number(brightInput.value) || 100;
    contrast = Number(contrastInput.value) || 100;
    saturate = Number(satInput.value) || 100;
    renderPreview();
  };
  brightInput.addEventListener('input', syncAdjust);
  contrastInput.addEventListener('input', syncAdjust);
  satInput.addEventListener('input', syncAdjust);

  filterPreset.addEventListener('change', () => {
    const p = filterPreset.value;
    grayscale = 0;
    if (p === 'original') {
      brightness = 100;
      contrast = 100;
      saturate = 100;
    } else if (p === 'enhance') {
      brightness = 106;
      contrast = 116;
      saturate = 114;
    } else if (p === 'bw') {
      brightness = 108;
      contrast = 135;
      saturate = 0;
      grayscale = 100;
    } else if (p === 'vivid') {
      brightness = 104;
      contrast = 112;
      saturate = 145;
    } else if (p === 'warm') {
      brightness = 105;
      contrast = 105;
      saturate = 122;
    }
    brightInput.value = String(brightness);
    contrastInput.value = String(contrast);
    satInput.value = String(saturate);
    renderPreview();
  });

  $('imgeditor-adjust-reset').addEventListener('click', () => {
    filterPreset.value = 'original';
    brightness = 100;
    contrast = 100;
    saturate = 100;
    grayscale = 0;
    brightInput.value = '100';
    contrastInput.value = '100';
    satInput.value = '100';
    renderPreview();
  });

  markupUndoBtn.addEventListener('click', () => {
    markups.pop();
    renderPreview();
  });

  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
    const panel = document.getElementById('tool-imgeditor');
    if (!panel || panel.classList.contains('hidden')) return;
    if ((event.target as HTMLElement)?.matches('input, textarea')) return;
    if (markups.length > 0) {
      event.preventDefault();
      markups.pop();
      renderPreview();
    }
  });

  qualityInput.addEventListener('input', () => {
    qualityVal.textContent = `${qualityInput.value}%`;
  });

  let dragStart: { x: number; y: number } | null = null;
  let cropDragMode: 'draw' | 'move' | 'nw' | 'ne' | 'sw' | 'se' | null = null;
  let cropStartRect: RectNorm | null = null;
  let activeDraw: Array<{ x: number; y: number }> | null = null;

  function detectCropHandle(nx: number, ny: number): 'nw' | 'ne' | 'sw' | 'se' | 'move' | 'draw' {
    const tol = 0.045;
    const x0 = cropRect.x;
    const y0 = cropRect.y;
    const x1 = cropRect.x + cropRect.w;
    const y1 = cropRect.y + cropRect.h;
    if (Math.hypot(nx - x0, ny - y0) <= tol) return 'nw';
    if (Math.hypot(nx - x1, ny - y0) <= tol) return 'ne';
    if (Math.hypot(nx - x0, ny - y1) <= tol) return 'sw';
    if (Math.hypot(nx - x1, ny - y1) <= tol) return 'se';
    if ((cropRect.w < 0.98 || cropRect.h < 0.98) && nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) {
      return 'move';
    }
    return 'draw';
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!sourceBmp) return;
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
      document.activeElement.blur();
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.setPointerCapture(e.pointerId);
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    dragStart = { x: nx, y: ny };
    if (activeTab === 'crop') {
      cropDragMode = detectCropHandle(nx, ny);
      cropStartRect = { ...cropRect };
    }

    if (activeTab === 'markup') {
      const mkind = markupKindSelect.value as MarkupKind;
      if (mkind === 'draw') {
        activeDraw = [{ x: nx, y: ny }];
        markups.push({ kind: 'draw', points: activeDraw, color: markupColor.value, size: 5 });
        renderPreview();
      } else if (mkind === 'text') {
        const txt = markupText.value.trim();
        if (!txt) {
          showToolError('imgeditor-error', 'Enter text first before clicking image.');
          dragStart = null;
          return;
        }
        hideToolError('imgeditor-error');
        markups.push({ kind: 'text', x: nx, y: ny, text: txt, color: markupColor.value, size: 28 });
        dragStart = null;
        renderPreview();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragStart || !sourceBmp) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (activeTab === 'crop') {
      if (cropDragMode === 'move' && cropStartRect) {
        const dx = nx - dragStart.x;
        const dy = ny - dragStart.y;
        cropRect = {
          x: Math.max(0, Math.min(1 - cropStartRect.w, cropStartRect.x + dx)),
          y: Math.max(0, Math.min(1 - cropStartRect.h, cropStartRect.y + dy)),
          w: cropStartRect.w,
          h: cropStartRect.h,
        };
        renderPreview();
      } else {
        const anchorX =
          cropDragMode === 'nw' || cropDragMode === 'sw'
            ? (cropStartRect?.x ?? 0) + (cropStartRect?.w ?? 0)
            : cropDragMode === 'ne' || cropDragMode === 'se'
              ? (cropStartRect?.x ?? 0)
              : dragStart.x;
        const anchorY =
          cropDragMode === 'nw' || cropDragMode === 'ne'
            ? (cropStartRect?.y ?? 0) + (cropStartRect?.h ?? 0)
            : cropDragMode === 'sw' || cropDragMode === 'se'
              ? (cropStartRect?.y ?? 0)
              : dragStart.y;
        let w = Math.abs(nx - anchorX);
        let h = Math.abs(ny - anchorY);
        const ratio = ASPECT_MAP[aspectKey];
        if (ratio) {
          const base = getTransformedSize(sourceBmp.width, sourceBmp.height);
          const imgAspect = base.w / base.h;
          h = (w * imgAspect) / ratio;
        }
        const x = nx >= anchorX ? anchorX : Math.max(0, anchorX - w);
        const y = ny >= anchorY ? anchorY : Math.max(0, anchorY - h);
        if (w > 0.02 && h > 0.02) {
          cropRect = {
            x: Math.max(0, Math.min(0.98, x)),
            y: Math.max(0, Math.min(0.98, y)),
            w: Math.min(1 - x, Math.max(0.02, w)),
            h: Math.min(1 - y, Math.max(0.02, h)),
          };
          renderPreview();
        }
      }
    } else if (activeTab === 'markup' && activeDraw) {
      activeDraw.push({ x: nx, y: ny });
      renderPreview();
    }
  });

  const endPointer = (e: PointerEvent) => {
    if (!dragStart || !sourceBmp) {
      activeDraw = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (activeTab === 'markup' && markupKindSelect.value === 'blur') {
      const rw = Math.abs(nx - dragStart.x);
      const rh = Math.abs(ny - dragStart.y);
      if (rw > 0.015 && rh > 0.015) {
        markups.push({
          kind: 'blur',
          rect: {
            x: Math.min(dragStart.x, nx),
            y: Math.min(dragStart.y, ny),
            w: rw,
            h: rh,
          },
        });
        renderPreview();
      }
    }
    dragStart = null;
    cropDragMode = null;
    cropStartRect = null;
    activeDraw = null;
  };

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => {
    dragStart = null;
    cropDragMode = null;
    cropStartRect = null;
    activeDraw = null;
  });

  btn.addEventListener('click', () => {
    void runBusy('imgeditor-btn', async () => {
      if (!sourceBmp || !currentFile) return;
      hideToolError('imgeditor-error');
      resultEl.classList.add('hidden');
      setStatus('imgeditor-status', 'Rendering full-resolution image…');
      try {
        const fullCanvas = document.createElement('canvas');
        drawTransformedBase(fullCanvas, null, true);
        applyMarkupsToCanvas(fullCanvas, 1);

        const sx = Math.round(cropRect.x * fullCanvas.width);
        const sy = Math.round(cropRect.y * fullCanvas.height);
        const sw = Math.max(16, Math.round(cropRect.w * fullCanvas.width));
        const sh = Math.max(16, Math.round(cropRect.h * fullCanvas.height));

        const reqW = Number(targetWInput.value) || 0;
        const reqH = Number(targetHInput.value) || 0;
        const destW = reqW >= 16 ? Math.round(reqW) : reqH >= 16 ? Math.round((sw / sh) * reqH) : sw;
        const destH = reqH >= 16 ? Math.round(reqH) : reqW >= 16 ? Math.round((sh / sw) * reqW) : sh;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = destW;
        outCanvas.height = destH;
        const isCircle = circleCheck.checked;
        if (isCircle && formatSelect.value !== 'png') formatSelect.value = 'png';
        const octx = outCanvas.getContext('2d', { alpha: formatSelect.value === 'png' || isCircle });
        if (!octx) throw new Error('Canvas unavailable');
        if (isCircle) {
          octx.save();
          octx.beginPath();
          octx.ellipse(destW / 2, destH / 2, destW / 2, destH / 2, 0, 0, Math.PI * 2);
          octx.clip();
        } else if (formatSelect.value === 'jpg') {
          octx.fillStyle = '#ffffff';
          octx.fillRect(0, 0, destW, destH);
        }
        octx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, destW, destH);
        if (isCircle) octx.restore();

        outputExt = formatSelect.value;
        const mime =
          outputExt === 'png' ? 'image/png' : outputExt === 'webp' ? 'image/webp' : 'image/jpeg';
        const q = Math.min(1, Math.max(0.4, (Number(qualityInput.value) || 92) / 100));
        const blob = await new Promise<Blob | null>((r) =>
          outputExt === 'png' ? outCanvas.toBlob(r, mime) : outCanvas.toBlob(r, mime, q),
        );
        if (!blob) throw new Error('Could not encode image');
        outputBlob = blob;
        resultInfo.textContent = `${destW} × ${destH} px · ${formatBytes(blob.size)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('imgeditor-error', 'Could not export edited image.');
      } finally {
        setStatus('imgeditor-status', '');
        btn.disabled = !sourceBmp;
      }
    });
  });

  downloadBtn.addEventListener('click', () => {
    if (!outputBlob) return;
    downloadBlob(outputBlob, `${baseName(currentFile?.name ?? 'image')}-edited.${outputExt}`);
  });

  const sendToInput = (toolId: string, inputId: string) => {
    if (!outputBlob) return;
    const file = new File([outputBlob], `${baseName(currentFile?.name ?? 'image')}-edited.${outputExt}`, {
      type: outputBlob.type || 'image/jpeg',
    });
    window.location.hash = `#${toolId}`;
    const targetInput = document.getElementById(inputId) as HTMLInputElement | null;
    if (!targetInput) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    targetInput.files = transfer.files;
    targetInput.dispatchEvent(new Event('change', { bubbles: true }));
    showToast(`Sent to ${toolId}`);
  };

  $('imgeditor-to-photosheet').addEventListener('click', () =>
    sendToInput('photosheet', 'photosheet-input'),
  );
  $('imgeditor-to-img2pdf').addEventListener('click', () =>
    sendToInput('img2pdf', 'imgpdf-input'),
  );
  $('imgeditor-to-compress').addEventListener('click', () =>
    sendToInput('imgcompress', 'imgc-input'),
  );
}

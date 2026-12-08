import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  getPdfjs,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

interface RedactBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function setupRedact() {
  const boxesByPage = new Map<number, RedactBox[]>();
  let currentPage = 1;
  let totalPages = 0;
  let output: Uint8Array | null = null;
  let pageImage: ImageData | null = null;
  let dragStart: { x: number; y: number } | null = null;
  let dragCurrent: { x: number; y: number } | null = null;

  const canvas = $<HTMLCanvasElement>('redact-canvas');
  const ctx = canvas.getContext('2d');
  const stage = $('redact-stage');
  const pageInfo = $('redact-page-info');
  const colorSelect = $<HTMLSelectElement>('redact-color');
  const prevBtn = $<HTMLButtonElement>('redact-prev');
  const nextBtn = $<HTMLButtonElement>('redact-next');

  const drawOverlay = () => {
    if (!ctx || !pageImage) return;
    ctx.putImageData(pageImage, 0, 0);
    const fill = colorSelect.value === 'white' ? '#ffffff' : '#000000';
    const list = boxesByPage.get(currentPage) ?? [];
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    for (const b of list) {
      const rx = b.x * canvas.width;
      const ry = b.y * canvas.height;
      const rw = b.w * canvas.width;
      const rh = b.h * canvas.height;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }
    if (dragStart && dragCurrent) {
      const rx = Math.min(dragStart.x, dragCurrent.x);
      const ry = Math.min(dragStart.y, dragCurrent.y);
      const rw = Math.abs(dragCurrent.x - dragStart.x);
      const rh = Math.abs(dragCurrent.y - dragStart.y);
      ctx.fillStyle = fill === '#ffffff' ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.75)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }
    ctx.restore();
  };

  const renderPage = async (bytes: Uint8Array, pageNum: number) => {
    const pdfjs = await getPdfjs();
    const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    totalPages = doc.numPages;
    currentPage = Math.max(1, Math.min(pageNum, totalPages));
    const page = await doc.getPage(currentPage);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, 640 / baseVp.width);
    const vp = page.getViewport({ scale });
    canvas.width = Math.max(16, Math.round(vp.width));
    canvas.height = Math.max(16, Math.round(vp.height));
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      pageImage = ctx.getImageData(0, 0, canvas.width, canvas.height);
      drawOverlay();
    }
    await doc.cleanup();
    const boxCount = (boxesByPage.get(currentPage) ?? []).length;
    pageInfo.textContent = `Page ${currentPage} of ${totalPages} · ${boxCount} box${boxCount === 1 ? '' : 'es'}`;
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
  };

  const state = setupSinglePdf('redact', {
    onLoad: (s) => {
      boxesByPage.clear();
      output = null;
      stage.classList.remove('hidden');
      if (s.bytes) void renderPage(s.bytes, 1);
    },
  });

  const canvasCoords = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!state.bytes) return;
    canvas.setPointerCapture(e.pointerId);
    dragStart = canvasCoords(e);
    dragCurrent = dragStart;
    drawOverlay();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    dragCurrent = canvasCoords(e);
    drawOverlay();
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragStart || !dragCurrent) return;
    const rx = Math.min(dragStart.x, dragCurrent.x);
    const ry = Math.min(dragStart.y, dragCurrent.y);
    const rw = Math.abs(dragCurrent.x - dragStart.x);
    const rh = Math.abs(dragCurrent.y - dragStart.y);
    dragStart = null;
    dragCurrent = null;
    if (rw >= 6 && rh >= 6) {
      const list = boxesByPage.get(currentPage) ?? [];
      list.push({
        x: rx / canvas.width,
        y: ry / canvas.height,
        w: rw / canvas.width,
        h: rh / canvas.height,
      });
      boxesByPage.set(currentPage, list);
      const boxCount = list.length;
      pageInfo.textContent = `Page ${currentPage} of ${totalPages} · ${boxCount} box${boxCount === 1 ? '' : 'es'}`;
    }
    drawOverlay();
  });

  prevBtn.addEventListener('click', () => {
    if (state.bytes && currentPage > 1) void renderPage(state.bytes, currentPage - 1);
  });
  nextBtn.addEventListener('click', () => {
    if (state.bytes && currentPage < totalPages) void renderPage(state.bytes, currentPage + 1);
  });
  colorSelect.addEventListener('change', drawOverlay);

  $('redact-undo').addEventListener('click', () => {
    const list = boxesByPage.get(currentPage);
    if (list && list.length > 0) {
      list.pop();
      pageInfo.textContent = `Page ${currentPage} of ${totalPages} · ${list.length} box${list.length === 1 ? '' : 'es'}`;
      drawOverlay();
    }
  });

  $('redact-clear-boxes').addEventListener('click', () => {
    boxesByPage.delete(currentPage);
    pageInfo.textContent = `Page ${currentPage} of ${totalPages} · 0 boxes`;
    drawOverlay();
  });

  $('redact-btn').addEventListener('click', () => {
    void runBusy('redact-btn', async () => {
      if (!state.bytes) return;
      const totalBoxes = Array.from(boxesByPage.values()).reduce((acc, b) => acc + b.length, 0);
      if (totalBoxes === 0) {
        showToolError('redact-error', 'Draw at least one redaction box on the page preview first.');
        return;
      }
      hideToolError('redact-error');
      resetToolResult('redact');
      setStatus('redact-status', 'Applying permanent redactions…');
      try {
        const pdfjs = await getPdfjs();
        const { PDFDocument } = await getPdfLib();
        const srcVec = await loadPdf(state.bytes);
        const srcRender = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const out = await PDFDocument.create();
        const fill = colorSelect.value === 'white' ? '#ffffff' : '#000000';
        const scale = 150 / 72;

        for (let i = 1; i <= srcRender.numPages; i++) {
          const boxes = boxesByPage.get(i);
          if (!boxes || boxes.length === 0) {
            const [copied] = await out.copyPages(srcVec, [i - 1]);
            out.addPage(copied);
            continue;
          }
          setStatus('redact-status', `Redacting page ${i}/${srcRender.numPages}…`);
          const page = await srcRender.getPage(i);
          const vp = page.getViewport({ scale });
          const w = Math.max(16, Math.round(vp.width));
          const h = Math.max(16, Math.round(vp.height));
          const off = document.createElement('canvas');
          off.width = w;
          off.height = h;
          const offCtx = off.getContext('2d', { alpha: false });
          if (!offCtx) continue;
          offCtx.fillStyle = '#ffffff';
          offCtx.fillRect(0, 0, w, h);
          await page.render({ canvasContext: offCtx, viewport: vp, canvas: off }).promise;
          offCtx.fillStyle = fill;
          for (const b of boxes) {
            offCtx.fillRect(b.x * w, b.y * h, b.w * w, b.h * h);
          }
          const blob = await new Promise<Blob | null>((r) => off.toBlob(r, 'image/jpeg', 0.92));
          if (!blob) continue;
          const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const origVp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }
        await srcRender.cleanup();

        output = new Uint8Array(await out.save());
        $('redact-result-info').textContent = `Permanently redacted ${totalBoxes} region${totalBoxes === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('redact-result').classList.remove('hidden');
        attachToolChain(
          $('redact-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-redacted.pdf` } : null),
        );
      } catch {
        showToolError('redact-error', 'Could not redact this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('redact-status', '');
      }
    });
  });

  $('redact-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-redacted.pdf`);
  });
}

import type { PDFDocumentProxy } from 'pdfjs-dist';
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
  setStatus,
  setupDrop,
  showToolError,
  validatePdfFile,
} from './shared';

interface Annotation {
  page: number; // 0-based
  kind: 'text' | 'highlight' | 'redact' | 'erase' | 'box';
  nx: number; // normalized 0..1 from left
  ny: number; // normalized 0..1 from top
  nw?: number; // optional normalized width
  nh?: number; // optional normalized height
  text?: string;
  size?: number;
  bg?: [number, number, number];
}

export function setupEditPdf() {
  let file: File | null = null;
  let bytes: Uint8Array | null = null;
  let docProxy: PDFDocumentProxy | null = null;
  let currentPage = 1;
  let totalPages = 0;
  let output: Uint8Array | null = null;
  const annotations: Annotation[] = [];

  const drop = $('edit-drop');
  const input = $<HTMLInputElement>('edit-input');
  const fileRow = $('edit-file');
  const fileName = $('edit-file-name');
  const filePages = $('edit-file-pages');
  const clearBtn = $('edit-clear');
  const workspace = $('edit-workspace');
  const canvas = $<HTMLCanvasElement>('edit-canvas');
  const pageInput = $<HTMLInputElement>('edit-page');
  const modeSelect = $<HTMLSelectElement>('edit-mode');
  const textInput = $<HTMLInputElement>('edit-text');
  const sizeInput = $<HTMLInputElement>('edit-size');
  const undoBtn = $<HTMLButtonElement>('edit-undo');
  const saveBtn = $<HTMLButtonElement>('edit-btn');

  async function renderPage() {
    if (!docProxy) return;
    const page = await docProxy.getPage(currentPage);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, 680 / base.width);
    const viewport = page.getViewport({ scale });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    page.cleanup();

    for (const ann of annotations) {
      if (ann.page !== currentPage - 1) continue;
      const x = ann.nx * canvas.width;
      const y = ann.ny * canvas.height;
      const rw = ann.nw ? ann.nw * canvas.width : 130 * scale;
      const rh = ann.nh ? ann.nh * canvas.height : (ann.kind === 'erase' ? 22 : 20) * scale;
      const ry = ann.nh ? y : y - 14 * scale;
      if (ann.kind === 'text' && ann.text) {
        const px = (ann.size ?? 14) * scale;
        ctx.fillStyle = '#111111';
        ctx.font = `${px}px Helvetica, Arial, sans-serif`;
        ctx.fillText(ann.text, x, y);
      } else if (ann.kind === 'highlight') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.fillRect(x, ry, rw, rh);
      } else if (ann.kind === 'redact') {
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(x, ry, rw, rh);
      } else if (ann.kind === 'erase') {
        const [r, g, b] = ann.bg ?? [1, 1, 1];
        ctx.fillStyle = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
        ctx.fillRect(x, ry, rw, rh);
      } else if (ann.kind === 'box') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(1.5, 2 * scale);
        ctx.strokeRect(x, ry, rw, rh);
      }
    }
  }

  async function load(f: File) {
    hideToolError('edit-error');
    resetToolResult('edit');
    output = null;
    annotations.length = 0;
    const invalid = validatePdfFile(f);
    if (invalid) {
      showToolError('edit-error', invalid);
      return;
    }
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      const pdfjs = await getPdfjs();
      docProxy = await pdfjs.getDocument({ data: buf.slice() }).promise;
      file = f;
      bytes = buf;
      totalPages = docProxy.numPages;
      currentPage = 1;
      pageInput.max = String(totalPages);
      pageInput.value = '1';
      fileName.textContent = f.name;
      filePages.textContent = `${totalPages} page${totalPages === 1 ? '' : 's'}`;
      fileRow.classList.remove('hidden');
      workspace.classList.remove('hidden');
      saveBtn.disabled = false;
      undoBtn.disabled = true;
      await renderPage();
    } catch {
      showToolError('edit-error', 'Could not open this PDF.');
    }
  }

  function clear() {
    file = null;
    bytes = null;
    docProxy = null;
    output = null;
    annotations.length = 0;
    fileRow.classList.add('hidden');
    workspace.classList.add('hidden');
    saveBtn.disabled = true;
    hideToolError('edit-error');
    resetToolResult('edit');
  }

  setupDrop(drop, input, (files) => void load(files[0]));
  clearBtn.addEventListener('click', clear);

  pageInput.addEventListener('change', () => {
    currentPage = Math.min(totalPages || 1, Math.max(1, Number(pageInput.value) || 1));
    pageInput.value = String(currentPage);
    void renderPage();
  });

  let dragStart: { nx: number; ny: number; clientX: number; clientY: number } | null = null;

  canvas.addEventListener('pointerdown', (event) => {
    if (!docProxy) return;
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
      document.activeElement.blur();
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.setPointerCapture(event.pointerId);
    dragStart = {
      nx: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      ny: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
      clientX: event.clientX,
      clientY: event.clientY,
    };
  });

  canvas.addEventListener('pointercancel', () => {
    dragStart = null;
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!docProxy || !dragStart) return;
    const rect = canvas.getBoundingClientRect();
    const endNx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const endNy = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const moved = Math.hypot(event.clientX - dragStart.clientX, event.clientY - dragStart.clientY) > 6;
    const nx = moved ? Math.min(dragStart.nx, endNx) : endNx;
    const ny = moved ? Math.min(dragStart.ny, endNy) : endNy;
    const nw = moved ? Math.max(0.02, Math.abs(endNx - dragStart.nx)) : undefined;
    const nh = moved ? Math.max(0.015, Math.abs(endNy - dragStart.ny)) : undefined;
    dragStart = null;

    const kind = modeSelect.value as Annotation['kind'];
    if (kind === 'text') {
      const text = textInput.value.trim();
      if (!text) {
        showToolError('edit-error', 'Enter text first before clicking on the page.');
        return;
      }
      hideToolError('edit-error');
      annotations.push({
        page: currentPage - 1,
        kind,
        nx,
        ny,
        text,
        size: Math.min(48, Math.max(8, Number(sizeInput.value) || 14)),
      });
    } else if (kind === 'erase') {
      hideToolError('edit-error');
      let bg: [number, number, number] = [1, 1, 1];
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round(nx * canvas.width)));
        const py = Math.max(2, Math.min(canvas.height - 3, Math.round(ny * canvas.height) - 16));
        const sample = ctx.getImageData(px, py, Math.min(20, canvas.width - px), 2).data;
        let rs = 0;
        let gs = 0;
        let bs = 0;
        let n = 0;
        for (let i = 0; i < sample.length; i += 4) {
          rs += sample[i];
          gs += sample[i + 1];
          bs += sample[i + 2];
          n++;
        }
        if (n > 0) bg = [rs / (n * 255), gs / (n * 255), bs / (n * 255)];
      }
      annotations.push({ page: currentPage - 1, kind, nx, ny, nw, nh, bg });
    } else {
      hideToolError('edit-error');
      annotations.push({ page: currentPage - 1, kind, nx, ny, nw, nh });
    }
    undoBtn.disabled = annotations.length === 0;
    resetToolResult('edit');
    void renderPage();
  });

  undoBtn.addEventListener('click', () => {
    annotations.pop();
    undoBtn.disabled = annotations.length === 0;
    resetToolResult('edit');
    void renderPage();
  });

  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
    const panel = document.getElementById('tool-edit');
    if (!panel || panel.classList.contains('hidden')) return;
    if ((event.target as HTMLElement)?.matches('input, textarea')) return;
    if (annotations.length > 0) {
      event.preventDefault();
      annotations.pop();
      undoBtn.disabled = annotations.length === 0;
      resetToolResult('edit');
      void renderPage();
    }
  });

  saveBtn.addEventListener('click', () => {
    void (async () => {
      if (!bytes) return;
      hideToolError('edit-error');
      resetToolResult('edit');
      setStatus('edit-status', 'Saving…');
      try {
        const doc = await loadPdf(bytes);
        const { StandardFonts, rgb } = await getPdfLib();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        for (const ann of annotations) {
          const page = doc.getPage(ann.page);
          const { width, height } = page.getSize();
          const x = ann.nx * width;
          const y = height - ann.ny * height;
          const rw = ann.nw ? ann.nw * width : 130;
          const rh = ann.nh ? ann.nh * height : ann.kind === 'erase' ? 22 : 20;
          const ry = ann.nh ? y - rh : y - 4;
          if (ann.kind === 'text' && ann.text) {
            page.drawText(ann.text, {
              x,
              y,
              size: ann.size ?? 14,
              font,
              color: rgb(0.07, 0.07, 0.07),
            });
          } else if (ann.kind === 'highlight') {
            page.drawRectangle({
              x,
              y: ry,
              width: rw,
              height: rh,
              color: rgb(0.98, 0.8, 0.08),
              opacity: 0.42,
            });
          } else if (ann.kind === 'redact') {
            page.drawRectangle({
              x,
              y: ry,
              width: rw,
              height: rh,
              color: rgb(0.04, 0.04, 0.04),
            });
          } else if (ann.kind === 'erase') {
            const [r, g, b] = ann.bg ?? [1, 1, 1];
            page.drawRectangle({
              x,
              y: ry,
              width: rw,
              height: rh,
              color: rgb(r, g, b),
            });
          } else if (ann.kind === 'box') {
            page.drawRectangle({
              x,
              y: ry,
              width: rw,
              height: rh,
              borderColor: rgb(0.94, 0.27, 0.27),
              borderWidth: 1.8,
            });
          }
        }
        output = await doc.save();
        const resultEl = $('edit-result');
        $('edit-result-info').textContent = `${formatBytes(output.length)} · ${annotations.length} edit${annotations.length === 1 ? '' : 's'}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: `${baseName(file?.name ?? 'document')}-edited.pdf` } : null),
        );
      } catch {
        showToolError('edit-error', 'Could not save edits to this PDF.');
      } finally {
        setStatus('edit-status', '');
      }
    })();
  });

  $('edit-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(file?.name ?? 'document')}-edited.pdf`);
    }
  });
}

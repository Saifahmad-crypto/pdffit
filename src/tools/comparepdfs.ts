import type { PDFDocumentProxy } from 'pdfjs-dist';
import { $, getPdfjs, hideToolError, setupDrop, showToolError, validatePdfFile } from './shared';

export function setupComparePdfs() {
  let docA: PDFDocumentProxy | null = null;
  let docB: PDFDocumentProxy | null = null;
  let pageNum = 1;

  const dropA = $('cmp-drop-a');
  const inputA = $<HTMLInputElement>('cmp-input-a');
  const nameA = $('cmp-name-a');
  const dropB = $('cmp-drop-b');
  const inputB = $<HTMLInputElement>('cmp-input-b');
  const nameB = $('cmp-name-b');
  const view = $('cmp-view');
  const canvasA = $<HTMLCanvasElement>('cmp-canvas-a');
  const canvasB = $<HTMLCanvasElement>('cmp-canvas-b');
  const pageInput = $<HTMLInputElement>('cmp-page');
  const diffInfo = $('cmp-diff-info');

  async function renderComparison() {
    if (!docA || !docB) return;
    const maxPages = Math.max(docA.numPages, docB.numPages);
    pageNum = Math.min(maxPages, Math.max(1, pageNum));
    pageInput.max = String(maxPages);
    pageInput.value = String(pageNum);
    view.classList.remove('hidden');

    const renderDoc = async (doc: PDFDocumentProxy, canvas: HTMLCanvasElement, num: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (num > doc.numPages) {
        canvas.width = 400;
        canvas.height = 520;
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(0, 0, 400, 520);
        return;
      }
      const page = await doc.getPage(num);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(1.2, 460 / base.width);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      page.cleanup();
    };

    await Promise.all([renderDoc(docA, canvasA, pageNum), renderDoc(docB, canvasB, pageNum)]);

    const ctxA = canvasA.getContext('2d');
    const ctxB = canvasB.getContext('2d');
    if (ctxA && ctxB && canvasA.width === canvasB.width && canvasA.height === canvasB.height) {
      const a = ctxA.getImageData(0, 0, canvasA.width, canvasA.height).data;
      const b = ctxB.getImageData(0, 0, canvasB.width, canvasB.height).data;
      let diffPixels = 0;
      const totalPixels = canvasA.width * canvasA.height;
      for (let i = 0; i < a.length; i += 4) {
        if (
          Math.abs(a[i] - b[i]) > 24 ||
          Math.abs(a[i + 1] - b[i + 1]) > 24 ||
          Math.abs(a[i + 2] - b[i + 2]) > 24
        ) {
          diffPixels++;
        }
      }
      const pct = ((diffPixels / Math.max(1, totalPixels)) * 100).toFixed(1);
      diffInfo.textContent =
        diffPixels === 0
          ? `Page ${pageNum}: Identical visual layout`
          : `Page ${pageNum}: ${pct}% pixels differ (${docA.numPages}p vs ${docB.numPages}p)`;
    } else {
      diffInfo.textContent = `Page ${pageNum}: Dimensions or page counts differ (${docA.numPages}p vs ${docB.numPages}p)`;
    }
  }

  async function loadSide(side: 'a' | 'b', file: File) {
    hideToolError('cmp-error');
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('cmp-error', invalid);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfjs = await getPdfjs();
      const doc = await pdfjs.getDocument({ data: bytes }).promise;
      if (side === 'a') {
        docA = doc;
        nameA.textContent = `${file.name} (${doc.numPages}p)`;
      } else {
        docB = doc;
        nameB.textContent = `${file.name} (${doc.numPages}p)`;
      }
      if (docA && docB) {
        pageNum = 1;
        await renderComparison();
      }
    } catch {
      showToolError('cmp-error', 'Could not read one of the PDFs.');
    }
  }

  setupDrop(dropA, inputA, (files) => void loadSide('a', files[0]));
  setupDrop(dropB, inputB, (files) => void loadSide('b', files[0]));
  pageInput.addEventListener('change', () => {
    pageNum = Number(pageInput.value) || 1;
    void renderComparison();
  });
}

import { $, formatBytes, hideToolError, resetToolResult, setStatus, getPdfjs, showToolError, downloadBlob, baseName, setupSinglePdf } from './shared';

export function setupPdfToLong() {
const pdfToLongState = setupSinglePdf('pdf2long');
{
  const format = $<HTMLSelectElement>('pdf2long-format');
  const dpi = $<HTMLSelectElement>('pdf2long-dpi');
  const preview = $<HTMLImageElement>('pdf2long-preview');
  let blob: Blob | null = null;
  let name = 'pdffit-long.png';
  $('pdf2long-btn').addEventListener('click', () => {
    void (async () => {
      if (!pdfToLongState.bytes) return;
      hideToolError('pdf2long-error');
      resetToolResult('pdf2long');
      preview.classList.add('hidden');
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: pdfToLongState.bytes.slice() });
      try {
        const doc = await task.promise;
        // Measure first so the stacked image never exceeds browser canvas limits.
        let totalHeight = 0;
        let maxWidth = 0;
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          totalHeight += base.height;
          maxWidth = Math.max(maxWidth, base.width);
          page.cleanup();
        }
        const requested = Number(dpi.value) / 72;
        const scale = Math.min(requested, 30000 / Math.max(1, totalHeight), 8000 / Math.max(1, maxWidth));
        const canvases: HTMLCanvasElement[] = [];
        let width = 0;
        let height = 0;
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          setStatus('pdf2long-status', `Rendering ${pageNumber}/${doc.numPages}…`);
          const page = await doc.getPage(pageNumber);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const context = canvas.getContext('2d', { alpha: false });
          if (!context) throw new Error('Canvas is unavailable');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvas, canvasContext: context, viewport }).promise;
          canvases.push(canvas);
          width = Math.max(width, canvas.width);
          height += canvas.height;
          page.cleanup();
        }
        setStatus('pdf2long-status', 'Composing…');
        const output = document.createElement('canvas');
        output.width = Math.max(1, width);
        output.height = Math.max(1, height);
        const context = output.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas is unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, output.width, output.height);
        let y = 0;
        for (const canvas of canvases) {
          context.drawImage(canvas, 0, y);
          y += canvas.height;
        }
        const type = format.value === 'png' ? 'image/png' : 'image/jpeg';
        blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, type, 0.9));
        if (!blob) throw new Error('Could not encode the image');
        name = `${baseName(pdfToLongState.file?.name ?? 'document')}.${format.value === 'png' ? 'png' : 'jpg'}`;
        preview.src = URL.createObjectURL(blob);
        preview.classList.remove('hidden');
        $('pdf2long-result-info').textContent = `${formatBytes(blob.size)} · ${output.width}×${output.height}`;
        $('pdf2long-result').classList.remove('hidden');
      } catch {
        showToolError('pdf2long-error', 'Could not build a long image from this PDF.');
      } finally {
        void task.destroy();
        setStatus('pdf2long-status', '');
      }
    })();
  });
  $('pdf2long-download').addEventListener('click', () => {
    if (blob) downloadBlob(blob, name);
  });
}
}

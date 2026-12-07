import { $, MAX_FILE_BYTES, formatBytes, isPdf, getPageCount, getPdfjs, pdfErrorKey, setupDrop, hideToolError, showToolError, setStatus, baseName, copyText, downloadText } from './shared';
import { t } from '../i18n';

export function setupOcr() {
{
  const drop = $('ocr-drop');
  const input = $<HTMLInputElement>('ocr-input');
  const fileRow = $('ocr-file');
  const nameEl = $('ocr-file-name');
  const pagesEl = $('ocr-file-pages');
  const button = $<HTMLButtonElement>('ocr-btn');
  const outputEl = $<HTMLTextAreaElement>('ocr-output');
  const actions = $('ocr-actions');
  let file: File | null = null;
  let isPdfFile = false;
  let text = '';

  async function loadOcrFile(next: File) {
    hideToolError('ocr-error');
    outputEl.classList.add('hidden');
    actions.classList.add('hidden');
    const looksPdf = isPdf(next);
    const looksImage = next.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(next.name);
    if (!looksPdf && !looksImage) {
      showToolError('ocr-error', 'Choose a PDF or an image.');
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      showToolError('ocr-error', `That file is ${formatBytes(next.size)}. The limit is 100 MB.`);
      return;
    }
    file = next;
    isPdfFile = looksPdf;
    nameEl.textContent = next.name;
    if (looksPdf) {
      try {
        pagesEl.textContent = `${await getPageCount(new Uint8Array(await next.arrayBuffer()))} pages`;
      } catch (error) {
        showToolError('ocr-error', t(pdfErrorKey(error)));
        return;
      }
    } else {
      pagesEl.textContent = 'Image';
    }
    fileRow.classList.remove('hidden');
    button.disabled = false;
  }

  setupDrop(drop, input, (files) => void loadOcrFile(files[0]));
  $('ocr-clear').addEventListener('click', () => {
    file = null;
    isPdfFile = false;
    fileRow.classList.add('hidden');
    button.disabled = true;
    hideToolError('ocr-error');
    outputEl.classList.add('hidden');
    actions.classList.add('hidden');
  });

  $('ocr-btn').addEventListener('click', () => {
    void (async () => {
      if (!file) return;
      hideToolError('ocr-error');
      outputEl.classList.add('hidden');
      actions.classList.add('hidden');
      button.disabled = true;
      text = '';
      let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | null = null;
      try {
        const language = $<HTMLSelectElement>('ocr-language').value;
        setStatus('ocr-status', 'Loading OCR engine…');
        const { createWorker } = await import('tesseract.js');
        worker = await createWorker(language, 1, {
          logger: (message: { status?: string; progress?: number }) => {
            if (!message.status) return;
            const percent = message.progress ? ` ${Math.round(message.progress * 100)}%` : '';
            setStatus('ocr-status', `${message.status}${percent}`);
          },
        });
        const parts: string[] = [];
        if (isPdfFile) {
          const pdfjs = await getPdfjs();
          const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
          try {
            const doc = await task.promise;
            for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
              setStatus('ocr-status', `Reading page ${pageNumber}/${doc.numPages}…`);
              const page = await doc.getPage(pageNumber);
              const viewport = page.getViewport({ scale: 2 });
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(viewport.width));
              canvas.height = Math.max(1, Math.round(viewport.height));
              const context = canvas.getContext('2d', { alpha: false });
              if (!context) throw new Error('Canvas is unavailable');
              context.fillStyle = '#ffffff';
              context.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvas, canvasContext: context, viewport }).promise;
              const result = await worker!.recognize(canvas);
              parts.push(result.data.text);
              page.cleanup();
            }
          } finally {
            void task.destroy();
          }
        } else {
          const result = await worker.recognize(file);
          parts.push(result.data.text);
        }
        text = parts.join('\n\n').trim();
        outputEl.value = text || 'No text was detected.';
        outputEl.classList.remove('hidden');
        actions.classList.remove('hidden');
        setStatus('ocr-status', `${text.length.toLocaleString()} characters`);
      } catch {
        showToolError('ocr-error', 'OCR failed. Check your connection for the first run and try again.');
      } finally {
        if (worker) await worker.terminate();
        button.disabled = false;
      }
    })();
  });
  $('ocr-copy').addEventListener('click', () => void copyText(text));
  $('ocr-download').addEventListener('click', () =>
    downloadText(text, `${baseName(file?.name ?? 'document')}-ocr.txt`),
  );
}
}

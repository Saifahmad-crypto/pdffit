import { $, hideToolError, setStatus, getPdfjs, pdfErrorKey, showToolError, baseName, copyText, downloadText, setupSinglePdf } from './shared';
import { t } from '../i18n';

export function setupPdfToText() {
const pdfToTextState = setupSinglePdf('pdf2text');
{
  const outputEl = $<HTMLTextAreaElement>('pdf2text-output');
  const actions = $('pdf2text-actions');
  let text = '';
  $('pdf2text-btn').addEventListener('click', () => {
    void (async () => {
      if (!pdfToTextState.bytes) return;
      hideToolError('pdf2text-error');
      outputEl.classList.add('hidden');
      actions.classList.add('hidden');
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: pdfToTextState.bytes.slice() });
      try {
        const doc = await task.promise;
        const lines: string[] = [];
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          setStatus('pdf2text-status', `Reading ${pageNumber}/${doc.numPages}…`);
          const page = await doc.getPage(pageNumber);
          const content = await page.getTextContent();
          let line = '';
          for (const item of content.items) {
            if (!('str' in item)) continue;
            line += item.str;
            if (item.hasEOL) {
              lines.push(line);
              line = '';
            } else {
              line += ' ';
            }
          }
          if (line.trim()) lines.push(line);
          lines.push('');
          page.cleanup();
        }
        text = lines.join('\n').trim();
        outputEl.value = text || 'No selectable text found. Try the OCR tool for scanned pages.';
        outputEl.classList.remove('hidden');
        actions.classList.remove('hidden');
        setStatus('pdf2text-status', `${text.length.toLocaleString()} characters`);
      } catch (error) {
        showToolError('pdf2text-error', t(pdfErrorKey(error)));
      } finally {
        void task.destroy();
        if (!text) setStatus('pdf2text-status', '');
      }
    })();
  });
  $('pdf2text-copy').addEventListener('click', () => void copyText(text));
  $('pdf2text-download').addEventListener('click', () =>
    downloadText(text, `${baseName(pdfToTextState.file?.name ?? 'document')}.txt`),
  );
}
}

import {
  $,
  baseName,
  downloadBlob,
  getPdfjs,
  hideToolError,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupPdf2Json() {
  const state = setupSinglePdf('pdf2json');
  const preview = $<HTMLTextAreaElement>('pdf2json-preview');
  const copyBtn = $<HTMLButtonElement>('pdf2json-copy');
  let jsonText = '';

  $('pdf2json-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('pdf2json-error');
      resetToolResult('pdf2json');
      setStatus('pdf2json-status', 'Extracting structured JSON…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const meta = await doc.getMetadata().catch(() => null);
        const pages: Array<{ page: number; wordCount: number; text: string }> = [];

        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const text = content.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          const wordCount = text ? text.split(/\s+/).length : 0;
          pages.push({ page: i, wordCount, text });
        }
        await doc.cleanup();

        const payload = {
          fileName: state.file?.name ?? 'document.pdf',
          pageCount: doc.numPages,
          metadata: meta?.info ?? {},
          pages,
        };
        jsonText = JSON.stringify(payload, null, 2);
        preview.value = jsonText;
        preview.classList.remove('hidden');
        $('pdf2json-result-info').textContent = `Exported ${doc.numPages} page${doc.numPages === 1 ? '' : 's'} as JSON`;
        $('pdf2json-result').classList.remove('hidden');
      } catch {
        showToolError('pdf2json-error', 'Could not extract JSON from this PDF.');
      } finally {
        setStatus('pdf2json-status', '');
      }
    })();
  });

  copyBtn.addEventListener('click', () => {
    if (!jsonText) return;
    void navigator.clipboard?.writeText(jsonText).then(() => {
      setStatus('pdf2json-status', 'Copied JSON!');
      setTimeout(() => setStatus('pdf2json-status', ''), 2000);
    });
  });

  $('pdf2json-download').addEventListener('click', () => {
    if (jsonText) {
      downloadBlob(
        new Blob([jsonText], { type: 'application/json;charset=utf-8' }),
        `${baseName(state.file?.name ?? 'document')}.json`,
      );
    }
  });
}

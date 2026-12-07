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

export function setupWordCount() {
  const state = setupSinglePdf('wordcount');
  const statsEl = $('wordcount-stats');
  let reportText = '';

  $('wordcount-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('wordcount-error');
      resetToolResult('wordcount');
      statsEl.classList.add('hidden');
      setStatus('wordcount-status', 'Counting words & characters…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        let totalWords = 0;
        let totalChars = 0;
        let totalCharsNoSpace = 0;
        const perPage: Array<{ page: number; words: number; chars: number }> = [];

        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const text = content.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          const words = text ? text.split(/\s+/).length : 0;
          const chars = text.length;
          const charsNoSpace = text.replace(/\s+/g, '').length;
          totalWords += words;
          totalChars += chars;
          totalCharsNoSpace += charsNoSpace;
          perPage.push({ page: i, words, chars });
        }
        await doc.cleanup();

        const readMins = Math.max(1, Math.ceil(totalWords / 200));
        statsEl.innerHTML = '';
        const summary = document.createElement('p');
        summary.style.margin = '0 0 8px';
        summary.innerHTML = `<strong>${totalWords.toLocaleString()}</strong> words · <strong>${totalChars.toLocaleString()}</strong> chars (${totalCharsNoSpace.toLocaleString()} without spaces) · ~<strong>${readMins} min</strong> read`;
        statsEl.appendChild(summary);

        const list = document.createElement('div');
        list.style.fontSize = '13px';
        list.style.opacity = '0.85';
        list.textContent = perPage.map((p) => `Page ${p.page}: ${p.words} words`).join(' · ');
        statsEl.appendChild(list);
        statsEl.classList.remove('hidden');

        reportText = [
          `File: ${state.file?.name ?? 'document.pdf'}`,
          `Pages: ${doc.numPages}`,
          `Total Words: ${totalWords}`,
          `Total Characters: ${totalChars} (${totalCharsNoSpace} without spaces)`,
          `Estimated Reading Time: ~${readMins} min`,
          '',
          ...perPage.map((p) => `Page ${p.page}: ${p.words} words, ${p.chars} chars`),
        ].join('\n');

        $('wordcount-result-info').textContent = `${totalWords.toLocaleString()} words across ${doc.numPages} page${doc.numPages === 1 ? '' : 's'}`;
        $('wordcount-result').classList.remove('hidden');
      } catch {
        showToolError('wordcount-error', 'Could not read text from this PDF. It may be scanned or encrypted.');
      } finally {
        setStatus('wordcount-status', '');
      }
    })();
  });

  $('wordcount-download').addEventListener('click', () => {
    if (reportText) {
      downloadBlob(
        new Blob([reportText], { type: 'text/plain;charset=utf-8' }),
        `${baseName(state.file?.name ?? 'document')}-word-count.txt`,
      );
    }
  });
}

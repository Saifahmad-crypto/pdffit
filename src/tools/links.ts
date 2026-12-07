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

export function setupLinks() {
  const state = setupSinglePdf('links');
  const listEl = $('links-list');
  let csvText = '';

  $('links-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('links-error');
      resetToolResult('links');
      listEl.classList.add('hidden');
      setStatus('links-status', 'Scanning links & emails…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const found = new Map<string, { page: number; type: string; value: string }>();

        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const annots = await page.getAnnotations();
          for (const a of annots) {
            if (a.url && typeof a.url === 'string') {
              const key = `URL:${a.url}`;
              if (!found.has(key)) found.set(key, { page: i, type: 'Hyperlink', value: a.url });
            }
          }
          const textContent = await page.getTextContent();
          const text = textContent.items.map((it) => ('str' in it ? it.str : '')).join(' ');
          for (const m of text.matchAll(/https?:\/\/[^\s)>\]"']+/gi)) {
            const key = `URL:${m[0]}`;
            if (!found.has(key)) found.set(key, { page: i, type: 'Text URL', value: m[0] });
          }
          for (const m of text.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)) {
            const key = `EMAIL:${m[0]}`;
            if (!found.has(key)) found.set(key, { page: i, type: 'Email', value: m[0] });
          }
        }
        await doc.cleanup();

        const rows = Array.from(found.values());
        listEl.innerHTML = '';
        if (rows.length === 0) {
          listEl.textContent = 'No URLs or email addresses found in this PDF.';
        } else {
          for (const r of rows) {
            const div = document.createElement('div');
            div.style.padding = '4px 8px';
            div.style.fontSize = '13px';
            div.textContent = `[Page ${r.page} · ${r.type}] ${r.value}`;
            listEl.appendChild(div);
          }
        }
        listEl.classList.remove('hidden');

        csvText = ['Page,Type,Value', ...rows.map((r) => `${r.page},"${r.type}","${r.value.replace(/"/g, '""')}"`)].join('\n');
        $('links-result-info').textContent = `Found ${rows.length} unique link${rows.length === 1 ? '' : 's'} / email${rows.length === 1 ? '' : 's'}`;
        $('links-result').classList.remove('hidden');
      } catch {
        showToolError('links-error', 'Could not scan links in this PDF.');
      } finally {
        setStatus('links-status', '');
      }
    })();
  });

  $('links-download').addEventListener('click', () => {
    if (csvText) {
      downloadBlob(
        new Blob([csvText], { type: 'text/csv;charset=utf-8' }),
        `${baseName(state.file?.name ?? 'document')}-links.csv`,
      );
    }
  });
}

import {
  $,
  copyText,
  downloadBlob,
  getPdfjs,
  hideToolError,
  setStatus,
  setupSinglePdf,
  showToolError,
  baseName,
} from './shared';

function csvEscape(cell: string): string {
  const clean = cell.replace(/\s+/g, ' ').trim();
  if (/[",\n\r]/.test(clean)) return `"${clean.replace(/"/g, '""')}"`;
  return clean;
}

export function setupPdfToCsv() {
  const state = setupSinglePdf('csv');
  const outputArea = $<HTMLTextAreaElement>('csv-output');
  const actionsEl = $('csv-actions');
  let csvText = '';

  $('csv-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('csv-error');
      actionsEl.classList.add('hidden');
      outputArea.classList.add('hidden');
      setStatus('csv-status', 'Extracting table rows…');
      try {
        const pdfjs = await getPdfjs();
        const proxy = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const allRows: string[] = [];

        for (let p = 1; p <= proxy.numPages; p++) {
          setStatus('csv-status', `Reading page ${p}/${proxy.numPages}…`);
          const page = await proxy.getPage(p);
          const tc = await page.getTextContent();
          const items: Array<{ str: string; x: number; y: number }> = [];
          for (const it of tc.items) {
            if (!('str' in it) || !it.str.trim()) continue;
            const x = Array.isArray(it.transform) ? Number(it.transform[4]) : 0;
            const y = Array.isArray(it.transform) ? Number(it.transform[5]) : 0;
            items.push({ str: it.str, x, y });
          }

          // Cluster items by Y coordinate (±4pt) into rows, sorted top-to-bottom.
          const rows: Array<{ y: number; cells: Array<{ x: number; str: string }> }> = [];
          items.sort((a, b) => b.y - a.y || a.x - b.x);
          for (const item of items) {
            const row = rows.find((r) => Math.abs(r.y - item.y) <= 4);
            if (row) {
              row.cells.push({ x: item.x, str: item.str });
            } else {
              rows.push({ y: item.y, cells: [{ x: item.x, str: item.str }] });
            }
          }
          for (const row of rows) {
            row.cells.sort((a, b) => a.x - b.x);
            allRows.push(row.cells.map((c) => csvEscape(c.str)).join(','));
          }
        }
        await proxy.cleanup();

        if (!allRows.length) {
          showToolError('csv-error', 'No text rows found. For scanned tables, run OCR first.');
          return;
        }
        csvText = allRows.join('\r\n');
        outputArea.value = csvText;
        outputArea.classList.remove('hidden');
        actionsEl.classList.remove('hidden');
      } catch {
        showToolError('csv-error', 'Could not extract table rows from this PDF.');
      } finally {
        setStatus('csv-status', '');
      }
    })();
  });

  $('csv-copy').addEventListener('click', () => {
    if (csvText) void copyText(csvText);
  });

  $('csv-download').addEventListener('click', () => {
    if (!csvText) return;
    // UTF-8 BOM ensures Excel opens Unicode cleanly.
    const blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${baseName(state.file?.name ?? 'table')}.csv`);
  });
}

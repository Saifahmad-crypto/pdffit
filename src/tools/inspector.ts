import { $, formatBytes, getPdfjs, hideToolError, setStatus, setupSinglePdf, showToolError } from './shared';

function labelPaperSize(wPt: number, hPt: number): string {
  const min = Math.min(wPt, hPt);
  const max = Math.max(wPt, hPt);
  if (Math.abs(min - 595.28) < 6 && Math.abs(max - 841.89) < 6) return 'A4';
  if (Math.abs(min - 612) < 6 && Math.abs(max - 792) < 6) return 'Letter';
  if (Math.abs(min - 612) < 6 && Math.abs(max - 1008) < 6) return 'Legal';
  return `${Math.round(wPt)}×${Math.round(hPt)} pt`;
}

export function setupInspector() {
  const state = setupSinglePdf('inspect');
  const resultsEl = $('inspect-results');
  const gridEl = $('inspect-grid');

  $('inspect-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('inspect-error');
      resultsEl.classList.add('hidden');
      gridEl.textContent = '';
      setStatus('inspect-status', 'Inspecting PDF…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const sizes = new Set<string>();
        const fonts = new Set<string>();
        let wordCount = 0;

        for (let i = 1; i <= doc.numPages; i++) {
          setStatus('inspect-status', `Scanning page ${i}/${doc.numPages}…`);
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          sizes.add(labelPaperSize(vp.width, vp.height));
          const tc = await page.getTextContent();
          for (const item of tc.items) {
            if ('str' in item && item.str.trim()) {
              wordCount += item.str.trim().split(/\s+/).length;
            }
            if ('fontName' in item && item.fontName) {
              fonts.add(item.fontName);
            }
          }
          if (tc.styles) {
            Object.values(tc.styles).forEach((s) => {
              if (s.fontFamily) fonts.add(s.fontFamily);
            });
          }
        }
        await doc.cleanup();

        const readingMins = Math.max(1, Math.ceil(wordCount / 200));
        const isScanned = wordCount < Math.max(5, doc.numPages * 2);
        const rows: Array<[string, string]> = [
          ['File size', formatBytes(state.bytes.length)],
          ['Pages', String(doc.numPages)],
          ['Page dimensions', Array.from(sizes).join(', ') || 'Unknown'],
          ['Word count', wordCount.toLocaleString()],
          ['Estimated reading time', wordCount > 0 ? `~${readingMins} min` : '—'],
          ['Document type', isScanned ? 'Scanned / Image-only (try OCR)' : 'Digital / Searchable text'],
          ['Detected fonts', fonts.size ? `${fonts.size} (${Array.from(fonts).slice(0, 4).join(', ')})` : 'None (scanned)'],
        ];

        for (const [label, value] of rows) {
          const card = document.createElement('div');
          card.className = 'faq-item';
          card.style.padding = '12px 14px';
          const k = document.createElement('strong');
          k.textContent = label;
          const v = document.createElement('p');
          v.textContent = value;
          v.style.marginTop = '4px';
          card.append(k, v);
          gridEl.append(card);
        }
        resultsEl.classList.remove('hidden');
      } catch {
        showToolError('inspect-error', 'Could not inspect this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('inspect-status', '');
      }
    })();
  });
}

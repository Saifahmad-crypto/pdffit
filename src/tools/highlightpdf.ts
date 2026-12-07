import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfjs,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';
import { getPdfLib } from './shared';

export function setupHighlightPdf() {
  const state = setupSinglePdf('highlightpdf');
  const queryEl = $<HTMLInputElement>('highlightpdf-query');
  const colorSelect = $<HTMLSelectElement>('highlightpdf-color');
  let output: Uint8Array | null = null;

  $('highlightpdf-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      const rawTerms = queryEl.value
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (rawTerms.length === 0) {
        showToolError('highlightpdf-error', 'Enter at least one keyword to highlight.');
        return;
      }
      hideToolError('highlightpdf-error');
      resetToolResult('highlightpdf');
      setStatus('highlightpdf-status', 'Searching & highlighting keywords…');
      try {
        const pdfjs = await getPdfjs();
        const { rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const searchDoc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const palette: Record<string, [number, number, number]> = {
          yellow: [1, 0.92, 0.25],
          green: [0.55, 0.95, 0.55],
          pink: [1, 0.65, 0.8],
        };
        const [r, g, b] = palette[colorSelect.value] ?? palette.yellow;
        const color = rgb(r, g, b);
        let hits = 0;

        for (let i = 1; i <= searchDoc.numPages; i++) {
          const sPage = await searchDoc.getPage(i);
          const content = await sPage.getTextContent();
          const pdfPage = doc.getPage(i - 1);
          for (const item of content.items) {
            if (!('str' in item) || !item.str.trim()) continue;
            const lower = item.str.toLowerCase();
            if (rawTerms.some((term) => lower.includes(term))) {
              const x = item.transform[4];
              const y = item.transform[5];
              const w = Math.max(8, item.width || item.str.length * 5);
              const h = Math.max(10, Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 12);
              pdfPage.drawRectangle({
                x: x - 1,
                y: y - 2,
                width: w + 2,
                height: h + 3,
                color,
                opacity: 0.38,
              });
              hits++;
            }
          }
        }
        await searchDoc.cleanup();

        output = new Uint8Array(await doc.save());
        $('highlightpdf-result-info').textContent = `Highlighted ${hits} match${hits === 1 ? '' : 'es'} · ${formatBytes(output.length)}`;
        $('highlightpdf-result').classList.remove('hidden');
        attachToolChain(
          $('highlightpdf-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-highlighted.pdf` } : null),
        );
      } catch {
        showToolError('highlightpdf-error', 'Could not highlight keywords in this PDF.');
      } finally {
        setStatus('highlightpdf-status', '');
      }
    })();
  });

  $('highlightpdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-highlighted.pdf`);
  });
}

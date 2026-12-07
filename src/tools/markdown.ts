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

interface TextSpan {
  str: string;
  height: number;
  y: number;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function setupMarkdown() {
  const state = setupSinglePdf('md');
  const formatSelect = $<HTMLSelectElement>('md-format');
  const preview = $<HTMLTextAreaElement>('md-preview');
  const copyBtn = $<HTMLButtonElement>('md-copy');
  let outputText = '';
  let ext = 'md';

  $('md-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('md-error');
      resetToolResult('md');
      setStatus('md-status', 'Extracting structured text…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const pageBlocks: Array<{ kind: 'h1' | 'h2' | 'p'; text: string }> = [];
        const allHeights: number[] = [];

        const rawPages: TextSpan[][] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const spans: TextSpan[] = [];
          for (const item of content.items) {
            if (!('str' in item) || !item.str.trim()) continue;
            const h = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 11;
            const y = item.transform[5];
            allHeights.push(h);
            spans.push({ str: item.str, height: h, y });
          }
          rawPages.push(spans);
        }
        await doc.cleanup();

        allHeights.sort((a, b) => a - b);
        const medianH = allHeights[Math.floor(allHeights.length / 2)] || 11;

        for (let p = 0; p < rawPages.length; p++) {
          const spans = rawPages[p];
          if (spans.length === 0) continue;
          // Group spans into visual lines by y coordinate
          const lines: Array<{ text: string; maxH: number }> = [];
          let curY: number | null = null;
          let buf: string[] = [];
          let maxH = 0;

          for (const sp of spans) {
            if (curY !== null && Math.abs(sp.y - curY) > 4) {
              const joined = buf.join(' ').replace(/\s+/g, ' ').trim();
              if (joined) lines.push({ text: joined, maxH });
              buf = [];
              maxH = 0;
            }
            curY = sp.y;
            buf.push(sp.str);
            if (sp.height > maxH) maxH = sp.height;
          }
          if (buf.length > 0) {
            const joined = buf.join(' ').replace(/\s+/g, ' ').trim();
            if (joined) lines.push({ text: joined, maxH });
          }

          let paraBuf: string[] = [];
          const flushPara = () => {
            if (paraBuf.length > 0) {
              pageBlocks.push({ kind: 'p', text: paraBuf.join(' ') });
              paraBuf = [];
            }
          };

          for (const line of lines) {
            if (line.maxH >= medianH * 1.45 && line.text.length <= 120) {
              flushPara();
              pageBlocks.push({ kind: 'h1', text: line.text });
            } else if (line.maxH >= medianH * 1.2 && line.text.length <= 120) {
              flushPara();
              pageBlocks.push({ kind: 'h2', text: line.text });
            } else {
              paraBuf.push(line.text);
            }
          }
          flushPara();
        }

        ext = formatSelect.value === 'html' ? 'html' : 'md';
        if (ext === 'html') {
          const body = pageBlocks
            .map((b) => {
              const safe = escapeHtml(b.text);
              if (b.kind === 'h1') return `<h1>${safe}</h1>`;
              if (b.kind === 'h2') return `<h2>${safe}</h2>`;
              return `<p>${safe}</p>`;
            })
            .join('\n');
          outputText = `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><title>${escapeHtml(baseName(state.file?.name ?? 'document'))}</title></head>\n<body>\n${body}\n</body>\n</html>`;
        } else {
          outputText = pageBlocks
            .map((b) => {
              if (b.kind === 'h1') return `# ${b.text}`;
              if (b.kind === 'h2') return `## ${b.text}`;
              return b.text;
            })
            .join('\n\n');
        }

        preview.value = outputText;
        preview.classList.remove('hidden');
        $('md-result-info').textContent = `Extracted ${pageBlocks.length} block${pageBlocks.length === 1 ? '' : 's'} as .${ext}`;
        $('md-result').classList.remove('hidden');
      } catch {
        showToolError('md-error', 'Could not extract text from this PDF. It may be scanned or encrypted.');
      } finally {
        setStatus('md-status', '');
      }
    })();
  });

  copyBtn.addEventListener('click', () => {
    if (!outputText) return;
    void navigator.clipboard?.writeText(outputText).then(() => {
      setStatus('md-status', 'Copied to clipboard!');
      setTimeout(() => setStatus('md-status', ''), 2000);
    });
  });

  $('md-download').addEventListener('click', () => {
    if (!outputText) return;
    const mime = ext === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
    downloadBlob(new Blob([outputText], { type: mime }), `${baseName(state.file?.name ?? 'document')}.${ext}`);
  });
}

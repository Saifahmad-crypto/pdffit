import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  setStatus,
  showToolError,
} from './shared';

interface Block {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'hr';
  text: string;
}

function parseHtmlBlocks(html: string): Block[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: Block[] = [];
  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style') return;
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const t = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ kind: tag, text: t });
      return;
    }
    if (tag === 'li') {
      const t = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ kind: 'li', text: `• ${t}` });
      return;
    }
    if (tag === 'hr') {
      blocks.push({ kind: 'hr', text: '' });
      return;
    }
    if (tag === 'p' || tag === 'blockquote') {
      const t = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ kind: 'p', text: t });
      return;
    }
    if (tag === 'tr') {
      const cells = Array.from(node.querySelectorAll('th, td'))
        .map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (cells.length) blocks.push({ kind: 'p', text: cells.join('  |  ') });
      return;
    }
    for (const child of Array.from(node.children)) {
      walk(child);
    }
  };
  if (doc.body) walk(doc.body);
  if (blocks.length === 0) {
    const fallback = (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (fallback) blocks.push({ kind: 'p', text: fallback });
  }
  return blocks;
}

export function setupHtml2Pdf() {
  const codeEl = $<HTMLTextAreaElement>('html2pdf-code');
  const sizeSelect = $<HTMLSelectElement>('html2pdf-size');
  const btn = $<HTMLButtonElement>('html2pdf-btn');
  const resultEl = $('html2pdf-result');
  const resultInfo = $('html2pdf-result-info');
  const downloadBtn = $<HTMLButtonElement>('html2pdf-download');
  let output: Uint8Array | null = null;

  btn.addEventListener('click', () => {
    void (async () => {
      const raw = codeEl.value.trim();
      if (!raw) {
        showToolError('html2pdf-error', 'Paste some HTML markup first.');
        return;
      }
      hideToolError('html2pdf-error');
      resultEl.classList.add('hidden');
      setStatus('html2pdf-status', 'Rendering HTML to PDF…');
      try {
        const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
        const doc = await PDFDocument.create();
        const regular = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const [pw, ph]: [number, number] = sizeSelect.value === 'letter' ? [612, 792] : [595.28, 841.89];
        const margin = 52;
        const maxW = pw - margin * 2;
        let page = doc.addPage([pw, ph]);
        let y = ph - margin;

        const ensureSpace = (needed: number) => {
          if (y - needed < margin) {
            page = doc.addPage([pw, ph]);
            y = ph - margin;
          }
        };

        const wrapText = (text: string, font: typeof regular, size: number): string[] => {
          const words = text.split(/\s+/);
          const lines: string[] = [];
          let cur = '';
          for (const w of words) {
            const test = cur ? `${cur} ${w}` : w;
            if (font.widthOfTextAtSize(test, size) > maxW && cur) {
              lines.push(cur);
              cur = w;
            } else {
              cur = test;
            }
          }
          if (cur) lines.push(cur);
          return lines;
        };

        const blocks = parseHtmlBlocks(raw);
        for (const b of blocks) {
          if (b.kind === 'hr') {
            ensureSpace(16);
            page.drawLine({
              start: { x: margin, y },
              end: { x: pw - margin, y },
              thickness: 0.8,
              color: rgb(0.82, 0.84, 0.88),
            });
            y -= 16;
            continue;
          }
          const isHeading = b.kind === 'h1' || b.kind === 'h2' || b.kind === 'h3';
          const font = isHeading ? bold : regular;
          const size = b.kind === 'h1' ? 20 : b.kind === 'h2' ? 15 : b.kind === 'h3' ? 12.5 : 11;
          const lineH = size * 1.45;
          const lines = wrapText(b.text, font, size);
          for (const line of lines) {
            ensureSpace(lineH);
            page.drawText(line, {
              x: b.kind === 'li' ? margin + 10 : margin,
              y,
              size,
              font,
              color: rgb(0.09, 0.1, 0.13),
            });
            y -= lineH;
          }
          y -= isHeading ? 6 : 8;
        }

        output = new Uint8Array(await doc.save());
        resultInfo.textContent = `Rendered ${doc.getPageCount()} page${doc.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: 'html-document.pdf' } : null),
        );
      } catch {
        showToolError('html2pdf-error', 'Could not convert this HTML to PDF.');
      } finally {
        setStatus('html2pdf-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'html-document.pdf');
  });
}

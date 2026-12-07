import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  resetToolResult,
  setStatus,
  showToolError,
} from './shared';

function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const words = raw.split(/\s+/);
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (measure(next) <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines;
}

export function setupTextToPdf() {
  const input = $<HTMLTextAreaElement>('text2pdf-input');
  const fileInput = $<HTMLInputElement>('text2pdf-file');
  const sizeSelect = $<HTMLSelectElement>('text2pdf-page-size');
  const fontSizeInput = $<HTMLInputElement>('text2pdf-font-size');
  const btn = $<HTMLButtonElement>('text2pdf-btn');
  let output: Uint8Array | null = null;

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    void file.text().then((txt) => {
      input.value = txt;
      resetToolResult('text2pdf');
    });
    fileInput.value = '';
  });

  btn.addEventListener('click', () => {
    void (async () => {
      hideToolError('text2pdf-error');
      resetToolResult('text2pdf');
      const raw = input.value.trim();
      if (!raw) {
        showToolError('text2pdf-error', 'Enter text or upload a .txt / .md file first.');
        return;
      }
      setStatus('text2pdf-status', 'Building PDF…');
      try {
        const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
        const doc = await PDFDocument.create();
        const regular = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);

        const isLetter = sizeSelect.value === 'letter';
        const pageW = isLetter ? 612 : 595.28;
        const pageH = isLetter ? 792 : 841.89;
        const margin = 48;
        const maxW = pageW - margin * 2;
        const baseSize = Math.min(20, Math.max(9, Number(fontSizeInput.value) || 12));

        let page = doc.addPage([pageW, pageH]);
        let y = pageH - margin;

        for (const para of raw.split(/\r?\n/)) {
          const isH1 = para.startsWith('# ');
          const isH2 = para.startsWith('## ');
          const clean = isH1 ? para.slice(2) : isH2 ? para.slice(3) : para;
          const font = isH1 || isH2 ? bold : regular;
          const size = isH1 ? baseSize + 6 : isH2 ? baseSize + 3 : baseSize;
          const lineH = size * 1.45;
          const wrapped = wrapLines(clean, maxW, (s) => font.widthOfTextAtSize(s, size));

          for (const line of wrapped) {
            if (y - lineH < margin) {
              page = doc.addPage([pageW, pageH]);
              y = pageH - margin;
            }
            if (line) {
              page.drawText(line, { x: margin, y: y - size, size, font, color: rgb(0.1, 0.1, 0.1) });
            }
            y -= lineH;
          }
          if (isH1 || isH2) y -= 4;
        }

        output = await doc.save();
        const resultEl = $('text2pdf-result');
        $('text2pdf-result-info').textContent = `${formatBytes(output.length)} · ${doc.getPageCount()} pages`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'watermark', label: 'Add Watermark' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: 'pdffit-document.pdf' } : null),
        );
      } catch {
        showToolError('text2pdf-error', 'Could not create PDF from this text.');
      } finally {
        setStatus('text2pdf-status', '');
      }
    })();
  });

  $('text2pdf-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'pdffit-document.pdf');
  });
}

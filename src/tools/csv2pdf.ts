import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  pdfBlob,
  setStatus,
  setupDrop,
  showToolError,
} from './shared';

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < rawLine.length; i++) {
      const ch = rawLine[i];
      if (ch === '"') {
        if (inQuotes && rawLine[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  return rows;
}

export function setupCsv2Pdf() {
  const fileDrop = $('csv2pdf-file-drop');
  const fileInput = $<HTMLInputElement>('csv2pdf-file');
  const fileName = $('csv2pdf-file-name');
  const textEl = $<HTMLTextAreaElement>('csv2pdf-text');
  const sizeSelect = $<HTMLSelectElement>('csv2pdf-size');
  const btn = $<HTMLButtonElement>('csv2pdf-btn');
  const resultEl = $('csv2pdf-result');
  const resultInfo = $('csv2pdf-result-info');
  const downloadBtn = $<HTMLButtonElement>('csv2pdf-download');
  let output: Uint8Array | null = null;

  setupDrop(fileDrop, fileInput, (files) => {
    const f = files[0];
    if (!f) return;
    fileName.textContent = `${f.name} (${formatBytes(f.size)})`;
    void f.text().then((txt) => {
      textEl.value = txt;
    });
  });

  btn.addEventListener('click', () => {
    void (async () => {
      const rows = parseCsvRows(textEl.value);
      if (rows.length === 0) {
        showToolError('csv2pdf-error', 'Enter or upload at least one CSV row.');
        return;
      }
      hideToolError('csv2pdf-error');
      resultEl.classList.add('hidden');
      setStatus('csv2pdf-status', 'Generating PDF table…');
      try {
        const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
        const doc = await PDFDocument.create();
        const regular = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const [pw, ph]: [number, number] = sizeSelect.value === 'letter' ? [612, 792] : [595.28, 841.89];
        const margin = 40;
        const colCount = Math.max(...rows.map((r) => r.length));
        const colW = (pw - margin * 2) / Math.max(1, colCount);
        const rowH = 22;

        let page = doc.addPage([pw, ph]);
        let y = ph - margin;

        for (let r = 0; r < rows.length; r++) {
          if (y - rowH < margin) {
            page = doc.addPage([pw, ph]);
            y = ph - margin;
          }
          const isHeader = r === 0;
          const bg = isHeader ? rgb(0.14, 0.16, 0.22) : r % 2 === 1 ? rgb(0.96, 0.97, 0.99) : rgb(1, 1, 1);
          page.drawRectangle({
            x: margin,
            y: y - rowH,
            width: pw - margin * 2,
            height: rowH,
            color: bg,
            borderColor: rgb(0.84, 0.86, 0.9),
            borderWidth: 0.6,
          });

          const row = rows[r];
          for (let c = 0; c < colCount; c++) {
            const cellText = (row[c] ?? '').slice(0, Math.max(6, Math.floor(colW / 6)));
            page.drawText(cellText, {
              x: margin + c * colW + 6,
              y: y - rowH + 7,
              size: 9.5,
              font: isHeader ? bold : regular,
              color: isHeader ? rgb(1, 1, 1) : rgb(0.1, 0.12, 0.16),
            });
          }
          y -= rowH;
        }

        output = new Uint8Array(await doc.save());
        resultInfo.textContent = `Rendered ${rows.length} row${rows.length === 1 ? '' : 's'} across ${doc.getPageCount()} page${doc.getPageCount() === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: 'table-data.pdf' } : null),
        );
      } catch {
        showToolError('csv2pdf-error', 'Could not convert CSV data to PDF.');
      } finally {
        setStatus('csv2pdf-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'table-data.pdf');
  });
}

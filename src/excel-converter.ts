import './site';

const fileEl = document.getElementById('xc-file') as HTMLInputElement;
const statusEl = document.getElementById('xc-status') as HTMLElement;
const resultEl = document.getElementById('xc-result') as HTMLElement;
const actionsEl = document.getElementById('xc-actions') as HTMLElement;

function dlBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

fileEl.addEventListener('change', async () => {
  const file = fileEl.files?.[0];
  if (!file) return;
  actionsEl.innerHTML = '';
  resultEl.classList.add('hidden');
  const base = file.name.replace(/\.[^.]+$/, '') || 'sheet';
  const isCsv = file.name.toLowerCase().endsWith('.csv');

  try {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheet];

    if (isCsv) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn primary small';
      btn.textContent = 'Download Excel (.xlsx)';
      btn.addEventListener('click', () => {
        const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        dlBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${base}.xlsx`);
      });
      actionsEl.appendChild(btn);
    } else {
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className = 'btn primary small';
      csvBtn.textContent = 'Download CSV';
      csvBtn.addEventListener('click', () => {
        const csv = XLSX.utils.sheet_to_csv(ws);
        dlBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${base}.csv`);
      });

      const pdfBtn = document.createElement('button');
      pdfBtn.type = 'button';
      pdfBtn.className = 'btn ghost small';
      pdfBtn.textContent = 'Download PDF';
      pdfBtn.addEventListener('click', async () => {
        const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
        const csv = XLSX.utils.sheet_to_csv(ws);
        const doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.Courier);
        let page = doc.addPage([841.89, 595.28]); // Landscape A4
        let y = 555;
        for (const line of csv.split(/\r?\n/)) {
          if (y < 40) {
            page = doc.addPage([841.89, 595.28]);
            y = 555;
          }
          page.drawText(line.slice(0, 115), { x: 36, y, size: 9.5, font, color: rgb(0.1, 0.1, 0.12) });
          y -= 13;
        }
        const bytes = await doc.save();
        dlBlob(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), `${base}.pdf`);
      });

      actionsEl.append(csvBtn, pdfBtn);
    }

    statusEl.textContent = `Loaded "${firstSheet}" from ${file.name}.`;
    resultEl.classList.remove('hidden');
  } catch {
    statusEl.textContent = 'Could not read spreadsheet file.';
  }
});

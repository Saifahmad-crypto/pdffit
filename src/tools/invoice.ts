import { $, attachToolChain, downloadBlob, formatBytes, getPdfLib, hideToolError, pdfBlob, setStatus, setupDrop, showToolError } from './shared';

function safeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ').trim();
}

export function setupInvoice() {
  const fromInput = $<HTMLInputElement>('inv-from');
  const toInput = $<HTMLInputElement>('inv-to');
  const numInput = $<HTMLInputElement>('inv-number');
  const dateInput = $<HTMLInputElement>('inv-date');
  const currencySelect = $<HTMLSelectElement>('inv-currency');
  const taxInput = $<HTMLInputElement>('inv-tax');
  const itemsInput = $<HTMLTextAreaElement>('inv-items');
  const btn = $<HTMLButtonElement>('inv-btn');
  const resultEl = $('inv-result');
  const resultInfo = $('inv-result-info');
  const downloadBtn = $<HTMLButtonElement>('inv-download');
  const logoDrop = $('inv-logo-drop');
  const logoInput = $<HTMLInputElement>('inv-logo');
  const logoName = $('inv-logo-name');
  let logoFile: File | null = null;
  let output: Uint8Array | null = null;

  const INV_PREFS_KEY = 'pdffit-invoice-prefs';
  try {
    const saved = localStorage.getItem(INV_PREFS_KEY);
    if (saved) {
      const prefs = JSON.parse(saved) as { from?: string; currency?: string; tax?: string };
      if (prefs.from) fromInput.value = prefs.from;
      if (prefs.currency) currencySelect.value = prefs.currency;
      if (prefs.tax) taxInput.value = prefs.tax;
    }
  } catch {
    // Ignore storage errors.
  }

  const savePrefs = () => {
    try {
      localStorage.setItem(
        INV_PREFS_KEY,
        JSON.stringify({
          from: fromInput.value,
          currency: currencySelect.value,
          tax: taxInput.value,
        }),
      );
    } catch {
      // Ignore storage errors.
    }
  };
  fromInput.addEventListener('input', savePrefs);
  currencySelect.addEventListener('change', savePrefs);
  taxInput.addEventListener('input', savePrefs);

  setupDrop(logoDrop, logoInput, (files) => {
    logoFile = files[0];
    if (logoFile) logoName.textContent = `${logoFile.name} (${formatBytes(logoFile.size)})`;
  });

  if (!dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  btn.addEventListener('click', () => {
    void (async () => {
      hideToolError('inv-error');
      resultEl.classList.add('hidden');
      setStatus('inv-status', 'Generating invoice PDF…');
      btn.disabled = true;
      try {
        const lines = itemsInput.value
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
        if (!lines.length) {
          showToolError('inv-error', 'Add at least one item line (e.g. Web Design, 1, 5000).');
          return;
        }

        const parsed = lines.map((line) => {
          const parts = line.split(',').map((p) => p.trim());
          const desc = safeAscii(parts[0] || 'Service');
          const qty = Math.max(1, Number(parts[1] ?? 1) || 1);
          const rate = Math.max(0, Number(parts[2] ?? 0) || 0);
          return { desc, qty, rate, total: qty * rate };
        });

        const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
        const doc = await PDFDocument.create();
        const page = doc.addPage([595.28, 841.89]); // A4
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const cur = safeAscii(currencySelect.value || 'INR');

        const draw = (text: string, x: number, y: number, size = 11, isBold = false, color = rgb(0.1, 0.12, 0.16)) => {
          page.drawText(safeAscii(text), { x, y, size, font: isBold ? bold : font, color });
        };

        // Header
        draw('INVOICE', 48, 775, 22, true);
        draw(`#${safeAscii(numInput.value || 'INV-001')}`, 48, 754, 11, false, rgb(0.4, 0.45, 0.52));
        draw(`Date: ${safeAscii(dateInput.value)}`, 430, 775, 11, false);
        if (logoFile) {
          try {
            const lBytes = new Uint8Array(await logoFile.arrayBuffer());
            const isPng = logoFile.type === 'image/png' || /\.png$/i.test(logoFile.name);
            const emb = isPng ? await doc.embedPng(lBytes) : await doc.embedJpg(lBytes);
            const lh = Math.min(44, (emb.height / emb.width) * 90);
            const lw = (emb.width / emb.height) * lh;
            page.drawImage(emb, { x: 547 - lw, y: 742 - lh / 2, width: lw, height: lh });
          } catch {
            // Skip invalid logo cleanly.
          }
        }

        draw('From:', 48, 712, 10, true, rgb(0.4, 0.45, 0.52));
        draw(fromInput.value || 'Your Business', 48, 696, 12, true);
        draw('Bill To:', 320, 712, 10, true, rgb(0.4, 0.45, 0.52));
        draw(toInput.value || 'Client Name', 320, 696, 12, true);

        // Table Header
        let y = 640;
        page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: rgb(0.95, 0.96, 0.97) });
        draw('Description', 56, y + 2, 10, true);
        draw('Qty', 340, y + 2, 10, true);
        draw('Rate', 400, y + 2, 10, true);
        draw('Amount', 475, y + 2, 10, true);
        y -= 28;

        let subtotal = 0;
        for (const item of parsed) {
          subtotal += item.total;
          draw(item.desc.slice(0, 44), 56, y, 10.5);
          draw(String(item.qty), 340, y, 10.5);
          draw(`${cur} ${item.rate.toFixed(2)}`, 400, y, 10.5);
          draw(`${cur} ${item.total.toFixed(2)}`, 475, y, 10.5);
          y -= 22;
          if (y < 140) break;
        }

        page.drawLine({ start: { x: 48, y: y + 6 }, end: { x: 547, y: y + 6 }, thickness: 0.8, color: rgb(0.85, 0.87, 0.9) });
        y -= 18;

        const taxPct = Math.max(0, Number(taxInput.value) || 0);
        const taxAmt = subtotal * (taxPct / 100);
        const grandTotal = subtotal + taxAmt;

        draw('Subtotal:', 390, y, 10.5);
        draw(`${cur} ${subtotal.toFixed(2)}`, 475, y, 10.5);
        y -= 18;
        if (taxPct > 0) {
          draw(`Tax (${taxPct}%):`, 390, y, 10.5);
          draw(`${cur} ${taxAmt.toFixed(2)}`, 475, y, 10.5);
          y -= 18;
        }
        draw('Total:', 390, y, 12, true);
        draw(`${cur} ${grandTotal.toFixed(2)}`, 475, y, 12, true);

        output = new Uint8Array(await doc.save());
        resultInfo.textContent = `${safeAscii(numInput.value || 'INV-001')} · ${cur} ${grandTotal.toFixed(2)} · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => {
            if (!output) return null;
            const id = safeAscii(numInput.value || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
            return { bytes: output, name: `pdffit-${id}.pdf` };
          },
        );
      } catch {
        showToolError('inv-error', 'Could not generate invoice PDF. Check your inputs.');
      } finally {
        setStatus('inv-status', '');
        btn.disabled = false;
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (output) {
      const id = safeAscii(numInput.value || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '-');
      downloadBlob(pdfBlob(output), `pdffit-${id}.pdf`);
    }
  });
}

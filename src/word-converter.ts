import './site';

const fileEl = document.getElementById('wc-file') as HTMLInputElement;
const statusEl = document.getElementById('wc-status') as HTMLElement;
const resultEl = document.getElementById('wc-result') as HTMLElement;
const actionsEl = document.getElementById('wc-actions') as HTMLElement;

function dlBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function textToPdf(text: string): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 11;
  const left = 50;
  const maxWidth = 495;
  let page = doc.addPage([595.28, 841.89]);
  let y = 785;

  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      y -= 10;
      continue;
    }
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) > maxWidth) {
        if (y < 55) {
          page = doc.addPage([595.28, 841.89]);
          y = 785;
        }
        page.drawText(line, { x: left, y, size, font, color: rgb(0.1, 0.1, 0.12) });
        y -= 16;
        line = w;
      } else {
        line = test;
      }
    }
    if (line) {
      if (y < 55) {
        page = doc.addPage([595.28, 841.89]);
        y = 785;
      }
      page.drawText(line, { x: left, y, size, font, color: rgb(0.1, 0.1, 0.12) });
      y -= 16;
    }
  }
  return doc.save();
}

fileEl.addEventListener('change', async () => {
  const file = fileEl.files?.[0];
  if (!file) return;
  actionsEl.innerHTML = '';
  resultEl.classList.add('hidden');
  statusEl.textContent = 'Processing locally...';
  const base = file.name.replace(/\.[^.]+$/, '') || 'document';
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  try {
    if (isPdf) {
      const pdfjsLib = await import('pdfjs-dist');
      const { default: pdfjsWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let fullText = '';
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        fullText += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n\n';
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn primary small';
      btn.textContent = 'Download Word (.doc)';
      btn.addEventListener('click', () => {
        const html = `<html><head><meta charset="utf-8"></head><body><pre style="font-family:Calibri,sans-serif;white-space:pre-wrap;">${fullText.replace(/</g, '&lt;')}</pre></body></html>`;
        dlBlob(new Blob([html], { type: 'application/msword' }), `${base}.doc`);
      });
      actionsEl.appendChild(btn);
      statusEl.textContent = `Extracted ${pdf.numPages} PDF page(s). Ready to download as Word (.doc).`;
      resultEl.classList.remove('hidden');
    } else {
      const mammoth = (await import('mammoth')).default;
      const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      const text = res.value || '';

      const pdfBtn = document.createElement('button');
      pdfBtn.type = 'button';
      pdfBtn.className = 'btn primary small';
      pdfBtn.textContent = 'Download PDF';
      pdfBtn.addEventListener('click', async () => {
        const bytes = await textToPdf(text);
        dlBlob(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), `${base}.pdf`);
      });

      const txtBtn = document.createElement('button');
      txtBtn.type = 'button';
      txtBtn.className = 'btn ghost small';
      txtBtn.textContent = 'Download TXT';
      txtBtn.addEventListener('click', () => dlBlob(new Blob([text], { type: 'text/plain' }), `${base}.txt`));

      actionsEl.append(pdfBtn, txtBtn);
      statusEl.textContent = `Parsed ${file.name} (${text.length.toLocaleString()} chars).`;
      resultEl.classList.remove('hidden');
    }
  } catch {
    statusEl.textContent = 'Could not convert this file. Ensure it is a valid .docx or unencrypted .pdf.';
  }
});

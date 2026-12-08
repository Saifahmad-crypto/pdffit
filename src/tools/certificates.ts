import { $, downloadBlob, formatBytes, getPdfLib, hideToolError, setStatus, setupDrop, showToolError } from './shared';

function safeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ').trim();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.07, 0.09, 0.13];
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function setupCertificates() {
  const tplDrop = $('cert-template-drop');
  const tplInput = $<HTMLInputElement>('cert-template');
  const tplName = $('cert-template-name');
  const namesInput = $<HTMLTextAreaElement>('cert-names');
  const yInput = $<HTMLInputElement>('cert-y');
  const sizeInput = $<HTMLInputElement>('cert-size');
  const colorInput = $<HTMLInputElement>('cert-color');
  const btn = $<HTMLButtonElement>('cert-btn');
  const resultEl = $('cert-result');
  const resultInfo = $('cert-result-info');
  const downloadBtn = $<HTMLButtonElement>('cert-download');
  let tplFile: File | null = null;
  let zipBlob: Blob | null = null;

  setupDrop(tplDrop, tplInput, (files) => {
    tplFile = files[0];
    tplName.textContent = `${tplFile.name} (${formatBytes(tplFile.size)})`;
    btn.disabled = false;
  });

  btn.addEventListener('click', () => {
    void (async () => {
      if (!tplFile) return;
      const names = namesInput.value
        .split(/\r?\n/)
        .map((n) => safeAscii(n))
        .filter(Boolean);
      if (!names.length) {
        showToolError('cert-error', 'Enter at least one recipient name (one per line).');
        return;
      }
      hideToolError('cert-error');
      resultEl.classList.add('hidden');
      btn.disabled = true;
      setStatus('cert-status', `Generating 0/${names.length}…`);

      try {
        const [{ PDFDocument, StandardFonts, rgb }, JSZip] = await Promise.all([
          getPdfLib(),
          import('jszip').then((m) => m.default),
        ]);
        const tplBytes = new Uint8Array(await tplFile.arrayBuffer());
        const isPdf = tplFile.type === 'application/pdf' || tplFile.name.toLowerCase().endsWith('.pdf');
        const yPct = Math.min(95, Math.max(5, Number(yInput.value) || 52)) / 100;
        const fontSize = Math.min(72, Math.max(12, Number(sizeInput.value) || 28));
        const [r, g, b] = hexToRgb(colorInput.value || '#111827');

        let imgBytes: Uint8Array | null = null;
        let isPng = false;
        if (!isPdf) {
          isPng = tplFile.type === 'image/png' || tplFile.name.toLowerCase().endsWith('.png');
          imgBytes = tplBytes;
        }

        const zip = new JSZip();
        const used = new Set<string>();

        for (let i = 0; i < names.length; i++) {
          setStatus('cert-status', `Generating ${i + 1}/${names.length}…`);
          const name = names[i];
          const doc = isPdf
            ? await PDFDocument.load(tplBytes, { ignoreEncryption: true })
            : await PDFDocument.create();

          if (!isPdf && imgBytes) {
            const embedded = isPng ? await doc.embedPng(imgBytes) : await doc.embedJpg(imgBytes);
            const page = doc.addPage([embedded.width, embedded.height]);
            page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
          }

          const page = doc.getPage(0);
          const { width, height } = page.getSize();
          const font = await doc.embedFont(StandardFonts.HelveticaBold);
          const textW = font.widthOfTextAtSize(name, fontSize);
          page.drawText(name, {
            x: Math.max(12, (width - textW) / 2),
            y: height * (1 - yPct),
            size: fontSize,
            font,
            color: rgb(r, g, b),
          });

          const outBytes = await doc.save();
          let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cert-${i + 1}`;
          let fname = `${slug}.pdf`;
          let n = 2;
          while (used.has(fname)) {
            fname = `${slug}-${n}.pdf`;
            n++;
          }
          used.add(fname);
          zip.file(fname, outBytes);
        }

        zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        resultInfo.textContent = `${names.length} certificate${names.length === 1 ? '' : 's'} · ${formatBytes(zipBlob.size)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('cert-error', 'Could not generate certificates. Use a valid PDF, JPG, or PNG template.');
      } finally {
        setStatus('cert-status', '');
        btn.disabled = !(tplInput.files && tplInput.files.length > 0);
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (zipBlob) downloadBlob(zipBlob, 'pdffit-certificates.zip');
  });
}

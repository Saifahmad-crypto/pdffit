import {
  $,
  attachToolChain,
  baseName,
  createZipBlob,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupDrop,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupWatermark() {
  const state = setupSinglePdf('watermark');
  const modeSelect = $<HTMLSelectElement>('watermark-mode');
  const logoWrap = $('watermark-logo-wrap');
  const logoDrop = $('watermark-logo-drop');
  const logoInput = $<HTMLInputElement>('watermark-logo');
  const logoName = $('watermark-logo-name');
  let logoFile: File | null = null;
  let output: Uint8Array | null = null;
  let zipOutput: Blob | null = null;

  modeSelect.addEventListener('change', () => {
    logoWrap.classList.toggle('hidden', modeSelect.value !== 'logo');
  });
  setupDrop(logoDrop, logoInput, (files) => {
    logoFile = files[0];
    if (logoFile) logoName.textContent = `${logoFile.name} (${formatBytes(logoFile.size)})`;
  });

  $('watermark-btn').addEventListener('click', () => {
    void runBusy('watermark-btn', async () => {
      if (!state.bytes) return;
      hideToolError('watermark-error');
      resetToolResult('watermark');
      output = null;
      zipOutput = null;
      const mode = modeSelect.value;
      const text = $<HTMLInputElement>('watermark-text').value.trim();
      if (mode !== 'logo' && !text) {
        showToolError('watermark-error', 'Enter watermark text first.');
        return;
      }
      if (mode === 'logo' && !logoFile) {
        showToolError('watermark-error', 'Upload a PNG or JPG logo image first.');
        return;
      }
      const fontSize = Math.min(120, Math.max(12, Number($<HTMLInputElement>('watermark-size').value) || 48));
      const opacity = Math.min(0.9, Math.max(0.05, Number($<HTMLInputElement>('watermark-opacity').value) || 0.2));
      const angle = Math.min(90, Math.max(-90, Number($<HTMLInputElement>('watermark-angle').value) || 45));

      setStatus('watermark-status', 'Stamping…');
      try {
        const { StandardFonts, degrees, rgb } = await getPdfLib();
        const logoBytes = mode === 'logo' && logoFile ? new Uint8Array(await logoFile.arrayBuffer()) : null;
        const logoIsPng = logoFile ? logoFile.type === 'image/png' || /\.png$/i.test(logoFile.name) : false;

        const stampDoc = async (rawBytes: Uint8Array) => {
          const doc = await loadPdf(rawBytes);
          const pages = doc.getPages();
          if (mode === 'logo' && logoBytes) {
            const embedded = logoIsPng ? await doc.embedPng(logoBytes) : await doc.embedJpg(logoBytes);
            const targetW = fontSize * 2.8;
            const targetH = (embedded.height / embedded.width) * targetW;
            for (const page of pages) {
              const { width, height } = page.getSize();
              page.drawImage(embedded, {
                x: (width - targetW) / 2,
                y: (height - targetH) / 2,
                width: targetW,
                height: targetH,
                opacity,
                rotate: degrees(angle),
              });
            }
          } else {
            const font = await doc.embedFont(StandardFonts.HelveticaBold);
            const rad = (angle * Math.PI) / 180;
            for (const page of pages) {
              const { width, height } = page.getSize();
              if (mode === 'tiled') {
                const tileSize = Math.max(14, Math.round(fontSize * 0.55));
                const textWidth = font.widthOfTextAtSize(text, tileSize);
                for (let r = 0; r < 4; r++) {
                  for (let c = 0; c < 3; c++) {
                    const cx = ((c + 0.5) / 3) * width;
                    const cy = ((r + 0.5) / 4) * height;
                    page.drawText(text, {
                      x: cx - (textWidth / 2) * Math.cos(rad),
                      y: cy - (textWidth / 2) * Math.sin(rad),
                      size: tileSize,
                      font,
                      color: rgb(0.35, 0.35, 0.35),
                      opacity,
                      rotate: degrees(angle),
                    });
                  }
                }
              } else {
                const textWidth = font.widthOfTextAtSize(text, fontSize);
                const x = width / 2 - (textWidth / 2) * Math.cos(rad) + (fontSize / 3) * Math.sin(rad);
                const y = height / 2 - (textWidth / 2) * Math.sin(rad) - (fontSize / 3) * Math.cos(rad);
                page.drawText(text, {
                  x,
                  y,
                  size: fontSize,
                  font,
                  color: rgb(0.35, 0.35, 0.35),
                  opacity,
                  rotate: degrees(angle),
                });
              }
            }
          }
          return { bytes: await doc.save(), count: pages.length };
        };

        if (state.files.length > 1) {
          const entries: Array<{ name: string; bytes: Uint8Array }> = [];
          for (let i = 0; i < state.files.length; i++) {
            const f = state.files[i];
            setStatus('watermark-status', `Stamping ${i + 1}/${state.files.length}…`);
            const res = await stampDoc(new Uint8Array(await f.arrayBuffer()));
            entries.push({ name: `${baseName(f.name)}-watermarked.pdf`, bytes: res.bytes });
          }
          zipOutput = await createZipBlob(entries);
          $('watermark-result-info').textContent = `${entries.length} PDFs · ${formatBytes(zipOutput.size)} ZIP`;
          $('watermark-result').classList.remove('hidden');
          return;
        }

        const res = await stampDoc(state.bytes);
        output = res.bytes;
        const resultEl = $('watermark-result');
        $('watermark-result-info').textContent = `${formatBytes(output.length)} · ${res.count} pages`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'flatten', label: 'Flatten' },
            { id: 'protect', label: 'Protect' },
            { id: 'compress', label: 'Compress PDF' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-watermarked.pdf` } : null),
        );
      } catch {
        showToolError('watermark-error', 'Could not apply watermark to this PDF.');
      } finally {
        setStatus('watermark-status', '');
      }
    });
  });

  $('watermark-download').addEventListener('click', () => {
    if (zipOutput) {
      downloadBlob(zipOutput, 'pdffit-watermarked-batch.zip');
    } else if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-watermarked.pdf`);
    }
  });
}

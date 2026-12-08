import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  setupTapToPlace,
  showToolError,
} from './shared';

export function setupStamp() {
  const tapPlace = setupTapToPlace('stamp');
  const state = setupSinglePdf('stamp', {
    onLoad: (loaded) => {
      if (loaded.bytes) tapPlace.loadPage(loaded.bytes, 1);
    },
  });
  const presetSelect = $<HTMLSelectElement>('stamp-preset');
  const customInput = $<HTMLInputElement>('stamp-custom');
  const colorSelect = $<HTMLSelectElement>('stamp-color');
  const posSelect = $<HTMLSelectElement>('stamp-pos');
  const dateCheck = $<HTMLInputElement>('stamp-date');
  const pagesSelect = $<HTMLSelectElement>('stamp-pages');
  let output: Uint8Array | null = null;

  presetSelect.addEventListener('change', () => {
    if (presetSelect.value !== 'CUSTOM') customInput.value = presetSelect.value;
  });

  $('stamp-btn').addEventListener('click', () => {
    void runBusy('stamp-btn', async () => {
      if (!state.bytes) return;
      hideToolError('stamp-error');
      resetToolResult('stamp');
      setStatus('stamp-status', 'Stamping PDF…');
      try {
        const { StandardFonts, degrees, rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const rawLabel = (presetSelect.value === 'CUSTOM' ? customInput.value : presetSelect.value).trim() || 'APPROVED';
        const label = rawLabel.toUpperCase();
        const dateStr = dateCheck.checked ? new Date().toISOString().slice(0, 10) : '';
        const palette: Record<string, [number, number, number]> = {
          red: [0.82, 0.14, 0.14],
          green: [0.09, 0.56, 0.25],
          blue: [0.12, 0.36, 0.78],
          slate: [0.24, 0.28, 0.34],
        };
        const [r, g, b] = palette[colorSelect.value] ?? palette.red;
        const color = rgb(r, g, b);
        const pages = doc.getPages();
        const limit = pagesSelect.value === 'first' ? 1 : pages.length;

        for (let i = 0; i < limit; i++) {
          const page = pages[i];
          const { width, height } = page.getSize();
          const fontSize = posSelect.value === 'center' ? Math.max(24, Math.min(48, width * 0.075)) : 20;
          const textWidth = font.widthOfTextAtSize(label, fontSize);
          const dateWidth = dateStr ? font.widthOfTextAtSize(dateStr, fontSize * 0.42) : 0;
          const boxW = Math.max(textWidth, dateWidth) + 28;
          const boxH = dateStr ? fontSize * 1.85 + 16 : fontSize + 20;

          let cx = width / 2;
          let cy = height / 2;
          let angle = 25;
          const custom = tapPlace.getPosition();
          if (custom) {
            cx = custom.nx * width;
            cy = (1 - custom.ny) * height;
            angle = -8;
          } else if (posSelect.value === 'top-right') {
            cx = width - boxW / 2 - 36;
            cy = height - boxH / 2 - 36;
            angle = -8;
          } else if (posSelect.value === 'bottom-right') {
            cx = width - boxW / 2 - 36;
            cy = boxH / 2 + 36;
            angle = -8;
          }

          const rad = (angle * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const rot = (lx: number, ly: number) => ({
            x: cx + lx * cos - ly * sin,
            y: cy + lx * sin + ly * cos,
          });

          const bl = rot(-boxW / 2, -boxH / 2);
          page.drawRectangle({
            x: bl.x,
            y: bl.y,
            width: boxW,
            height: boxH,
            borderColor: color,
            borderWidth: 2.5,
            borderOpacity: 0.75,
            rotate: degrees(angle),
          });

          const textOrigin = rot(-textWidth / 2, dateStr ? 2 : -fontSize * 0.32);
          page.drawText(label, {
            x: textOrigin.x,
            y: textOrigin.y,
            size: fontSize,
            font,
            color,
            opacity: 0.75,
            rotate: degrees(angle),
          });

          if (dateStr) {
            const dateOrigin = rot(-dateWidth / 2, -boxH / 2 + 10);
            page.drawText(dateStr, {
              x: dateOrigin.x,
              y: dateOrigin.y,
              size: fontSize * 0.42,
              font,
              color,
              opacity: 0.75,
              rotate: degrees(angle),
            });
          }
        }

        output = new Uint8Array(await doc.save());
        $('stamp-result-info').textContent = `Stamped "${label}" on ${limit} page${limit === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('stamp-result').classList.remove('hidden');
        attachToolChain(
          $('stamp-result'),
          [
            { id: 'flatten', label: 'Flatten' },
            { id: 'protect', label: 'Protect' },
            { id: 'compress', label: 'Compress PDF' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-stamped.pdf` } : null),
        );
      } catch {
        showToolError('stamp-error', 'Could not stamp this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('stamp-status', '');
      }
    });
  });

  $('stamp-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-stamped.pdf`);
  });
}

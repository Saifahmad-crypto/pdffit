import QRCode from 'qrcode';
import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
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

export function setupQrCode() {
  const tapPlace = setupTapToPlace('qr');
  const state = setupSinglePdf('qr', {
    onLoad: (loaded) => {
      if (loaded.bytes) tapPlace.loadPage(loaded.bytes, 1);
    },
  });
  const contentInput = $<HTMLInputElement>('qr-content');
  const posSelect = $<HTMLSelectElement>('qr-position');
  const sizeInput = $<HTMLInputElement>('qr-size');
  const pageInput = $<HTMLInputElement>('qr-page');
  let output: Uint8Array | null = null;

  document.getElementById('qr-preset-chips')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-qr-mode]');
    if (!btn) return;
    document.querySelectorAll('#qr-preset-chips .chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    const mode = btn.dataset.qrMode;
    if (mode === 'wifi') {
      contentInput.value = 'WIFI:T:WPA;S:MyWiFi;P:password123;;';
    } else if (mode === 'upi') {
      contentInput.value = 'upi://pay?pa=name@upi&pn=Name&cu=INR';
    } else if (!contentInput.value.trim()) {
      contentInput.value = 'https://pdffit.vercel.app/';
    }
  });

  document.getElementById('qr-dl-png')?.addEventListener('click', () => {
    void (async () => {
      const text = contentInput.value.trim() || 'https://pdffit.vercel.app/';
      const dataUrl = await QRCode.toDataURL(text, { width: 512, margin: 2 });
      const res = await fetch(dataUrl);
      downloadBlob(await res.blob(), 'pdffit-qr.png');
    })();
  });

  document.getElementById('qr-dl-svg')?.addEventListener('click', () => {
    void (async () => {
      const text = contentInput.value.trim() || 'https://pdffit.vercel.app/';
      const svg = await QRCode.toString(text, { type: 'svg', margin: 2 });
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'pdffit-qr.svg');
    })();
  });

  $('qr-btn').addEventListener('click', () => {
    void runBusy('qr-btn', async () => {
      if (!state.bytes) return;
      const text = contentInput.value.trim();
      if (!text) {
        showToolError('qr-error', 'Enter a URL or text to encode in the QR code.');
        return;
      }
      hideToolError('qr-error');
      resetToolResult('qr');
      setStatus('qr-status', 'Generating QR stamp…');
      try {
        const dataUrl = await QRCode.toDataURL(text, {
          width: 320,
          margin: 1,
          color: { dark: '#111827', light: '#ffffff' },
        });
        const pngBytes = new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
        const doc = await loadPdf(state.bytes);
        const qrImg = await doc.embedPng(pngBytes);
        const pages = doc.getPages();
        const sizePt = Math.max(40, Math.min(240, Number(sizeInput.value) || 80));
        const margin = 24;
        const targetPage = Math.max(0, Number(pageInput.value) || 0);
        const targets = targetPage === 0 ? pages : pages[targetPage - 1] ? [pages[targetPage - 1]] : [pages[0]];

        const custom = tapPlace.getPosition();
        for (const page of targets) {
          const { width, height } = page.getSize();
          const pos = posSelect.value;
          const x = custom
            ? Math.max(4, Math.min(width - sizePt - 4, custom.nx * width - sizePt / 2))
            : pos.includes('right')
              ? width - sizePt - margin
              : margin;
          const y = custom
            ? Math.max(4, Math.min(height - sizePt - 4, (1 - custom.ny) * height - sizePt / 2))
            : pos.includes('top')
              ? height - sizePt - margin
              : margin;
          page.drawImage(qrImg, { x, y, width: sizePt, height: sizePt });
        }

        output = new Uint8Array(await doc.save());
        $('qr-result-info').textContent = `Stamped QR on ${targets.length} page${targets.length === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        $('qr-result').classList.remove('hidden');
        attachToolChain(
          $('qr-result'),
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'flatten', label: 'Flatten' },
          ],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-qr.pdf` } : null),
        );
      } catch {
        showToolError('qr-error', 'Could not stamp QR code on this PDF.');
      } finally {
        setStatus('qr-status', '');
      }
    });
  });

  $('qr-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-qr.pdf`);
  });
}

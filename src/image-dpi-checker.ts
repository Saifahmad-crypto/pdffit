import './site';

const fileInput = document.getElementById('dpi-file') as HTMLInputElement;
const outEl = document.getElementById('dpi-out') as HTMLElement;
const resultEl = document.getElementById('dpi-result') as HTMLElement;
const dlBtn = document.getElementById('dpi-dl') as HTMLButtonElement;
const printBtn = document.getElementById('dpi-print') as HTMLButtonElement;
const waBtn = document.getElementById('dpi-wa') as HTMLButtonElement;

let reportText = '';

function readJpegDpi(bytes: Uint8Array): string {
  if (bytes.length < 20 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return '72 DPI (browser / PNG default)';
  for (let i = 2; i < Math.min(bytes.length - 16, 4096); i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xe0 && bytes[i + 4] === 0x4a && bytes[i + 5] === 0x46) {
      const units = bytes[i + 11];
      const x = (bytes[i + 12] << 8) | bytes[i + 13];
      const y = (bytes[i + 14] << 8) | bytes[i + 15];
      if (units === 1 && x > 0) return `${x} × ${y} DPI`;
      if (units === 2 && x > 0) return `${Math.round(x * 2.54)} × ${Math.round(y * 2.54)} DPI`;
    }
  }
  return '72 DPI (no explicit JFIF DPI header)';
}

fileInput?.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const bmp = await createImageBitmap(file);
  const dpi = readJpegDpi(bytes);
  const kb = (file.size / 1024).toFixed(1);
  reportText = [
    `File: ${file.name}`,
    `Size: ${kb} KB (${file.size.toLocaleString()} bytes)`,
    `Dimensions: ${bmp.width} × ${bmp.height} px`,
    `Format: ${file.type || 'Unknown'}`,
    `DPI: ${dpi}`,
  ].join('\n');
  bmp.close();
  outEl.textContent = reportText;
  resultEl.classList.remove('hidden');
});

dlBtn?.addEventListener('click', () => {
  if (!reportText) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([reportText], { type: 'text/plain' }));
  a.download = 'image-dpi-report.txt';
  a.click();
});

printBtn?.addEventListener('click', () => window.print());

waBtn?.addEventListener('click', async () => {
  const text = `${reportText}\nChecked with PDFFit — https://pdffit.vercel.app/image-dpi-checker`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Image DPI Report', text, url: 'https://pdffit.vercel.app/image-dpi-checker' });
      return;
    } catch {}
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

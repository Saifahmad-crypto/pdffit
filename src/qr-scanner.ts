import './site';

const fileEl = document.getElementById('qs-file') as HTMLInputElement;
const outEl = document.getElementById('qs-out') as HTMLElement;
const copyBtn = document.getElementById('qs-copy') as HTMLButtonElement;

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  outEl.classList.remove('hidden');
  copyBtn.classList.add('hidden');

  if (!('BarcodeDetector' in window)) {
    outEl.textContent = 'BarcodeDetector API is not supported in this browser. Try Chrome, Edge, or Android Chrome.';
    return;
  }

  try {
    const bmp = await createImageBitmap(f);
    // @ts-expect-error BarcodeDetector is available in Chromium browsers
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    const codes = await detector.detect(bmp);
    if (!codes.length) {
      outEl.textContent = 'No QR code detected in this image.';
      return;
    }
    outEl.textContent = codes.map((c: { rawValue: string }) => c.rawValue).join('\n');
    copyBtn.classList.remove('hidden');
  } catch {
    outEl.textContent = 'Could not scan image.';
  }
});

copyBtn.addEventListener('click', () => {
  navigator.clipboard?.writeText(outEl.textContent || '');
});

import './site';

const fileInput = document.getElementById('ft-file') as HTMLInputElement;
const outEl = document.getElementById('ft-out') as HTMLElement;
const warnEl = document.getElementById('ft-warn') as HTMLElement;
const resultEl = document.getElementById('ft-result') as HTMLElement;
const dlBtn = document.getElementById('ft-dl') as HTMLButtonElement;
const printBtn = document.getElementById('ft-print') as HTMLButtonElement;
const waBtn = document.getElementById('ft-wa') as HTMLButtonElement;

let reportText = '';

function detectMagic(b: Uint8Array): { label: string; exts: string[] } {
  if (b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
    return { label: 'PDF Document (%PDF)', exts: ['pdf'] };
  }
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { label: 'PNG Image', exts: ['png'] };
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { label: 'JPEG Image', exts: ['jpg', 'jpeg'] };
  }
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    return { label: 'WebP Image', exts: ['webp'] };
  }
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { label: 'GIF Image', exts: ['gif'] };
  }
  if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    return { label: 'ZIP / Office Archive (PK)', exts: ['zip', 'docx', 'xlsx', 'pptx'] };
  }
  return { label: 'Unknown / Other binary', exts: [] };
}

fileInput?.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const detected = detectMagic(bytes);
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const mismatch = detected.exts.length > 0 && ext && !detected.exts.includes(ext);

  reportText = [
    `Filename: ${file.name}`,
    `Extension: .${ext || 'none'}`,
    `Real Magic Type: ${detected.label}`,
    `Declared MIME: ${file.type || 'none'}`,
    `Status: ${mismatch ? `⚠ Extension mismatch! File is actually ${detected.label}` : '✔ Extension matches real file type'}`,
  ].join('\n');

  outEl.textContent = reportText;
  warnEl.classList.toggle('hidden', !mismatch);
  if (mismatch) warnEl.textContent = `⚠ Warning: ".${ext}" does not match real type (${detected.label}).`;
  resultEl.classList.remove('hidden');
});

dlBtn?.addEventListener('click', () => {
  if (!reportText) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([reportText], { type: 'text/plain' }));
  a.download = 'file-type-report.txt';
  a.click();
});

printBtn?.addEventListener('click', () => window.print());

waBtn?.addEventListener('click', async () => {
  const text = `${reportText}\nChecked with PDFFit — https://pdffit.vercel.app/file-type-checker`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'File Type Report', text, url: 'https://pdffit.vercel.app/file-type-checker' });
      return;
    } catch {}
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

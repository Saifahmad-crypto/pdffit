import './site';
import JSZip from 'jszip';

const filesEl = document.getElementById('bw-files') as HTMLInputElement;
const fmtEl = document.getElementById('bw-fmt') as HTMLSelectElement;
const widthEl = document.getElementById('bw-width') as HTMLInputElement;
const qualEl = document.getElementById('bw-qual') as HTMLInputElement;
const statusEl = document.getElementById('bw-status') as HTMLElement;
const runBtn = document.getElementById('bw-run') as HTMLButtonElement;

let files: File[] = [];

filesEl.addEventListener('change', () => {
  files = filesEl.files ? Array.from(filesEl.files) : [];
  runBtn.disabled = files.length === 0;
  statusEl.textContent = files.length ? `${files.length} image(s) ready.` : 'No files selected.';
});

runBtn.addEventListener('click', async () => {
  if (!files.length) return;
  runBtn.disabled = true;
  const mime = fmtEl.value as 'image/jpeg' | 'image/png' | 'image/webp';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const maxW = Math.max(0, Number(widthEl.value) || 0);
  const q = Math.min(1, Math.max(0.1, (Number(qualEl.value) || 82) / 100));

  const zip = new JSZip();
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    statusEl.textContent = `Processing ${i + 1} / ${files.length}: ${f.name}...`;
    const url = URL.createObjectURL(f);
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    URL.revokeObjectURL(url);

    let w = img.naturalWidth;
    let h = img.naturalHeight;
    if (maxW > 0 && w > maxW) {
      h = Math.round((h * maxW) / w);
      w = maxW;
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), mime, q));
    const base = f.name.replace(/\.[^.]+$/, '') || `image-${i + 1}`;
    zip.file(`${base}.${ext}`, await blob.arrayBuffer());
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zipBlob);
  a.download = 'pdffit-bulk-output.zip';
  a.click();
  URL.revokeObjectURL(a.href);

  statusEl.textContent = `Done! Downloaded pdffit-bulk-output.zip (${files.length} files).`;
  runBtn.disabled = false;
});

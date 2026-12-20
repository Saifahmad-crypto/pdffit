import './site';
import JSZip from 'jszip';

const fileEl = document.getElementById('fg-file') as HTMLInputElement;
const statusEl = document.getElementById('fg-status') as HTMLElement;
const dlBtn = document.getElementById('fg-dl') as HTMLButtonElement;

let img: HTMLImageElement | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const loaded = new Image();
  loaded.onload = () => {
    img = loaded;
    URL.revokeObjectURL(url);
    dlBtn.disabled = false;
    statusEl.textContent = `Loaded ${f.name} (${img.naturalWidth} × ${img.naturalHeight} px).`;
  };
  loaded.src = url;
});

dlBtn.addEventListener('click', async () => {
  if (!img) return;
  const sizes = [16, 32, 180, 512];
  const zip = new JSZip();

  for (const s of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    canvas.getContext('2d')!.drawImage(img, 0, 0, s, s);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
    const name = s === 180 ? 'apple-touch-icon.png' : `favicon-${s}x${s}.png`;
    zip.file(name, await blob.arrayBuffer());
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zipBlob);
  a.download = 'favicons-pack.zip';
  a.click();
  URL.revokeObjectURL(a.href);
  statusEl.textContent = 'Downloaded favicons-pack.zip (16, 32, 180, 512 px).';
});

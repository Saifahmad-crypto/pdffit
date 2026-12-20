import './site';

const fileEl = document.getElementById('wb-file') as HTMLInputElement;
const threshEl = document.getElementById('wb-thresh') as HTMLInputElement;
const threshVal = document.getElementById('wb-thresh-val') as HTMLElement;
const rotEl = document.getElementById('wb-rot') as HTMLInputElement;
const rotVal = document.getElementById('wb-rot-val') as HTMLElement;
const resultEl = document.getElementById('wb-result') as HTMLElement;
const canvas = document.getElementById('wb-canvas') as HTMLCanvasElement;
const dlJpg = document.getElementById('wb-dl-jpg') as HTMLButtonElement;
const dlPng = document.getElementById('wb-dl-png') as HTMLButtonElement;
const toggleOrigBtn = document.getElementById('wb-toggle-orig') as HTMLButtonElement;

let img: HTMLImageElement | null = null;
let showOriginal = false;

function render() {
  if (!img) return;
  const thresh = Number(threshEl.value);
  const angle = (Number(rotEl.value) * Math.PI) / 180;
  threshVal.textContent = String(thresh);
  rotVal.textContent = rotEl.value;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();

  if (!showOriginal) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum >= thresh) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  resultEl.classList.remove('hidden');
}

fileEl.addEventListener('change', () => {
  const file = fileEl.files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const loaded = new Image();
  loaded.onload = () => {
    img = loaded;
    URL.revokeObjectURL(url);
    render();
  };
  loaded.src = url;
});

[threshEl, rotEl].forEach((el) => el.addEventListener('input', render));

toggleOrigBtn?.addEventListener('click', () => {
  showOriginal = !showOriginal;
  toggleOrigBtn.textContent = showOriginal ? 'Showing: Original (Click for Cleaned)' : 'Hold / Click: Show Original';
  render();
});

function download(mime: 'image/jpeg' | 'image/png', ext: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cleaned-photo.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, mime, 0.92);
}

dlJpg.addEventListener('click', () => download('image/jpeg', 'jpg'));
dlPng.addEventListener('click', () => download('image/png', 'png'));

import './site';

const fileEl = document.getElementById('ac2-file') as HTMLInputElement;
const ratioEl = document.getElementById('ac2-ratio') as HTMLSelectElement;
const posEl = document.getElementById('ac2-pos') as HTMLSelectElement;
const resultEl = document.getElementById('ac2-result') as HTMLElement;
const canvas = document.getElementById('ac2-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('ac2-dl') as HTMLButtonElement;

let img: HTMLImageElement | null = null;

function render() {
  if (!img) return;
  const [rw, rh] = ratioEl.value.split(':').map(Number);
  const targetRatio = rw / rh;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const imgRatio = iw / ih;

  let sx = 0, sy = 0, sw = iw, sh = ih;
  const pos = posEl?.value || 'center';
  if (imgRatio > targetRatio) {
    sw = Math.round(ih * targetRatio);
    sx = pos === 'start' ? 0 : pos === 'end' ? iw - sw : Math.round((iw - sw) / 2);
  } else {
    sh = Math.round(iw / targetRatio);
    sy = pos === 'start' ? 0 : pos === 'end' ? ih - sh : Math.round((ih - sh) / 2);
  }

  canvas.width = sw;
  canvas.height = sh;
  canvas.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  resultEl.classList.remove('hidden');
}

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const loaded = new Image();
  loaded.onload = () => {
    img = loaded;
    URL.revokeObjectURL(url);
    render();
  };
  loaded.src = url;
});

[ratioEl, posEl].forEach((el) => el?.addEventListener('change', render));

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cropped-${ratioEl.value.replace(':', 'x')}.jpg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/jpeg', 0.92);
});

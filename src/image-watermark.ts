import './site';

const fileEl = document.getElementById('iw-file') as HTMLInputElement;
const textEl = document.getElementById('iw-text') as HTMLInputElement;
const opEl = document.getElementById('iw-op') as HTMLInputElement;
const opVal = document.getElementById('iw-op-val') as HTMLElement;
const angEl = document.getElementById('iw-ang') as HTMLInputElement;
const angVal = document.getElementById('iw-ang-val') as HTMLElement;
const resultEl = document.getElementById('iw-result') as HTMLElement;
const canvas = document.getElementById('iw-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('iw-dl') as HTMLButtonElement;

let img: HTMLImageElement | null = null;

function render() {
  if (!img) return;
  const op = Number(opEl.value) / 100;
  const ang = (Number(angEl.value) * Math.PI) / 180;
  opVal.textContent = opEl.value;
  angVal.textContent = angEl.value;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  ctx.globalAlpha = op;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  const fs = Math.max(24, Math.round(w * 0.06));
  ctx.font = `700 ${fs}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const txt = textEl.value.trim() || 'WATERMARK';
  ctx.strokeText(txt, 0, 0);
  ctx.fillText(txt, 0, 0);
  ctx.restore();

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

[textEl, opEl, angEl].forEach((el) => el.addEventListener('input', render));

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'watermarked-image.jpg';
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/jpeg', 0.92);
});

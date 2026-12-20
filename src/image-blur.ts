import './site';

const fileEl = document.getElementById('ib-file') as HTMLInputElement;
const resultEl = document.getElementById('ib-result') as HTMLElement;
const canvas = document.getElementById('ib-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('ib-dl') as HTMLButtonElement;
const resetBtn = document.getElementById('ib-reset') as HTMLButtonElement;
const ctx = canvas.getContext('2d')!;

let img: HTMLImageElement | null = null;
let drawing = false;

function drawOriginal() {
  if (!img) return;
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  ctx.drawImage(img, 0, 0);
  resultEl.classList.remove('hidden');
}

function pixelateAt(x: number, y: number, radius = 24, block = 12) {
  const sx = Math.max(0, Math.floor(x - radius));
  const sy = Math.max(0, Math.floor(y - radius));
  const sw = Math.min(canvas.width - sx, radius * 2);
  const sh = Math.min(canvas.height - sy, radius * 2);
  if (sw <= 0 || sh <= 0) return;

  for (let py = sy; py < sy + sh; py += block) {
    for (let px = sx; px < sx + sw; px += block) {
      const p = ctx.getImageData(px, py, 1, 1).data;
      ctx.fillStyle = `rgb(${p[0]},${p[1]},${p[2]})`;
      ctx.fillRect(px, py, block, block);
    }
  }
}

function pos(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * canvas.width,
    y: ((e.clientY - r.top) / r.height) * canvas.height,
  };
}

const brushEl = document.getElementById('ib-brush') as HTMLInputElement;
canvas.addEventListener('pointerdown', (e) => {
  drawing = true;
  const p = pos(e);
  pixelateAt(p.x, p.y, Number(brushEl?.value || 24));
});

canvas.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  const p = pos(e);
  pixelateAt(p.x, p.y, Number(brushEl?.value || 24));
});

window.addEventListener('pointerup', () => { drawing = false; });

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const loaded = new Image();
  loaded.onload = () => {
    img = loaded;
    URL.revokeObjectURL(url);
    drawOriginal();
  };
  loaded.src = url;
});

resetBtn.addEventListener('click', drawOriginal);

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'blurred-image.png';
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/png');
});

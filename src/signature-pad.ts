import './site';

const canvas = document.getElementById('sp-canvas') as HTMLCanvasElement;
const colorEl = document.getElementById('sp-color') as HTMLInputElement;
const sizeEl = document.getElementById('sp-size') as HTMLInputElement;
const dlBtn = document.getElementById('sp-dl') as HTMLButtonElement;
const clearBtn = document.getElementById('sp-clear') as HTMLButtonElement;
const ctx = canvas.getContext('2d')!;

let drawing = false;

function pos(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * canvas.width,
    y: ((e.clientY - r.top) / r.height) * canvas.height,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  drawing = true;
  const p = pos(e);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
});

canvas.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  const p = pos(e);
  ctx.strokeStyle = colorEl.value;
  ctx.lineWidth = Number(sizeEl.value);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
});

window.addEventListener('pointerup', () => {
  drawing = false;
});

clearBtn.addEventListener('click', () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});

const whiteBgEl = document.getElementById('sp-white-bg') as HTMLInputElement;
dlBtn.addEventListener('click', () => {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const octx = out.getContext('2d')!;
  if (whiteBgEl?.checked) {
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, out.width, out.height);
  }
  octx.drawImage(canvas, 0, 0);
  out.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'signature.png';
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/png');
});

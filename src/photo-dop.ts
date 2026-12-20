import './site';

const fileEl = document.getElementById('dop-file') as HTMLInputElement;
const nameEl = document.getElementById('dop-name') as HTMLInputElement;
const dateEl = document.getElementById('dop-date') as HTMLInputElement;
const resultEl = document.getElementById('dop-result') as HTMLElement;
const canvas = document.getElementById('dop-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('dop-dl') as HTMLButtonElement;

dateEl.value = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
let img: HTMLImageElement | null = null;

function render() {
  if (!img) return;
  const w = 350;
  const h = 450;
  const stripH = 72;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h - stripH);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, h - stripH, w, stripH);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h - stripH);
  ctx.lineTo(w, h - stripH);
  ctx.stroke();

const fontEl = document.getElementById('dop-font') as HTMLInputElement;
  const fs = Number(fontEl?.value || 20);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = `700 ${fs}px system-ui, sans-serif`;
  ctx.fillText((nameEl.value.trim() || 'CANDIDATE NAME').toUpperCase(), w / 2, h - stripH + 28);
  ctx.font = `600 ${Math.max(12, fs - 2)}px system-ui, sans-serif`;
  ctx.fillText(`DOP: ${dateEl.value.trim()}`, w / 2, h - stripH + 55);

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

[nameEl, dateEl, document.getElementById('dop-font')].forEach((el) => el?.addEventListener('input', render));

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exam-photo-dop.jpg';
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/jpeg', 0.9);
});

import './site';

const fileEl = document.getElementById('sa-file') as HTMLInputElement;
const nameEl = document.getElementById('sa-name') as HTMLInputElement;
const dateEl = document.getElementById('sa-date') as HTMLInputElement;
const resultEl = document.getElementById('sa-result') as HTMLElement;
const canvas = document.getElementById('sa-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('sa-dl') as HTMLButtonElement;

dateEl.value = new Date().toLocaleDateString('en-IN');
let img: HTMLImageElement | null = null;

function render() {
  if (!img) return;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  const fontSize = Math.max(18, Math.round(w * 0.024));
  const pad = Math.round(w * 0.03);
  const boxW = Math.round(fontSize * 12);
  const boxH = Math.round(fontSize * 3.6);
  const x = w - boxW - pad;
  const y = h - boxH - pad;

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = Math.max(2, Math.round(w * 0.003));
  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.fillText('SELF ATTESTED', x + 12, y + fontSize + 6);
  ctx.font = `600 ${Math.round(fontSize * 0.85)}px system-ui, sans-serif`;
  ctx.fillText(nameEl.value.trim() || 'Signature', x + 12, y + fontSize * 2.1 + 6);
  ctx.fillText(`Date: ${dateEl.value.trim()}`, x + 12, y + fontSize * 3.1 + 6);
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

[nameEl, dateEl].forEach((el) => el.addEventListener('input', render));

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'self-attested-document.jpg';
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/jpeg', 0.92);
});

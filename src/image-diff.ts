import './site';

const aEl = document.getElementById('id-a') as HTMLInputElement;
const bEl = document.getElementById('id-b') as HTMLInputElement;
const runBtn = document.getElementById('id-run') as HTMLButtonElement;
const statusEl = document.getElementById('id-status') as HTMLElement;
const resultEl = document.getElementById('id-result') as HTMLElement;
const canvas = document.getElementById('id-canvas') as HTMLCanvasElement;

function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      res(img);
    };
    img.onerror = rej;
    img.src = url;
  });
}

runBtn.addEventListener('click', async () => {
  const fA = aEl.files?.[0];
  const fB = bEl.files?.[0];
  if (!fA || !fB) {
    statusEl.textContent = 'Please select both Image A and Image B.';
    return;
  }

  const [imgA, imgB] = await Promise.all([loadImg(fA), loadImg(fB)]);
  const w = Math.max(imgA.naturalWidth, imgB.naturalWidth);
  const h = Math.max(imgA.naturalHeight, imgB.naturalHeight);
  canvas.width = w;
  canvas.height = h;

  const cA = document.createElement('canvas');
  cA.width = w;
  cA.height = h;
  cA.getContext('2d')!.drawImage(imgA, 0, 0, w, h);

  const cB = document.createElement('canvas');
  cB.width = w;
  cB.height = h;
  cB.getContext('2d')!.drawImage(imgB, 0, 0, w, h);

  const dA = cA.getContext('2d')!.getImageData(0, 0, w, h).data;
  const dB = cB.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = canvas.getContext('2d')!.createImageData(w, h);
  let diffCount = 0;

  for (let i = 0; i < dA.length; i += 4) {
    const diff = Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]);
    if (diff > 45) {
      diffCount++;
      out.data[i] = 224;
      out.data[i + 1] = 62;
      out.data[i + 2] = 45;
      out.data[i + 3] = 255;
    } else {
      out.data[i] = dA[i];
      out.data[i + 1] = dA[i + 1];
      out.data[i + 2] = dA[i + 2];
      out.data[i + 3] = 90;
    }
  }

  canvas.getContext('2d')!.putImageData(out, 0, 0);
  const pct = ((diffCount / (w * h)) * 100).toFixed(2);
  statusEl.textContent = `Difference: ${pct}% pixels changed (${diffCount.toLocaleString()} px).`;
  resultEl.classList.remove('hidden');
});

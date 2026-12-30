import './site';

const CODE39: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw', 'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn',
  'F': 'nnwnwwnnn', 'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
  'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww', 'O': 'wnnnwnnwn',
  'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn', 'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn',
  'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw', 'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn',
  'Z': 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
};

const textEl = document.getElementById('bc-text') as HTMLInputElement;
const canvas = document.getElementById('bc-canvas') as HTMLCanvasElement;
const dlBtn = document.getElementById('bc-dl') as HTMLButtonElement;

function render() {
  const raw = (textEl.value.trim() || 'PDFFIT').toUpperCase().replace(/[^A-Z0-9\-. ]/g, '');
  const full = `*${raw}*`;
  const narrow = 3;
  const wide = 7;
  const gap = 3;
  let totalW = 24;
  for (const ch of full) {
    const pat = CODE39[ch] || CODE39[' '];
    for (const p of pat) totalW += p === 'w' ? wide : narrow;
    totalW += gap;
  }
  totalW += 24;

  canvas.width = totalW;
  canvas.height = 120;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  let x = 24;
  ctx.fillStyle = '#000000';
  for (const ch of full) {
    const pat = CODE39[ch] || CODE39[' '];
    for (let i = 0; i < pat.length; i++) {
      const w = pat[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) ctx.fillRect(x, 14, w, 76);
      x += w;
    }
    x += gap;
  }
  ctx.font = '600 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(raw, canvas.width / 2, 108);
}

textEl.addEventListener('input', render);
render();

dlBtn.addEventListener('click', () => {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `barcode-${textEl.value.trim() || 'code'}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/png');
});

import './site';

const fileEl = document.getElementById('cp-file') as HTMLInputElement;
const swatchesEl = document.getElementById('cp-swatches') as HTMLElement;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 64, 64);
    const d = ctx.getImageData(0, 0, 64, 64).data;
    const counts = new Map<string, number>();

    for (let i = 0; i < d.length; i += 4) {
      const r = Math.round(d[i] / 24) * 24;
      const g = Math.round(d[i + 1] / 24) * 24;
      const b = Math.round(d[i + 2] / 24) * 24;
      const hex = `#${[r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('')}`;
      counts.set(hex, (counts.get(hex) || 0) + 1);
    }

    const top6 = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([hex]) => hex);

    swatchesEl.innerHTML = '';
    for (const hex of top6) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--panel);cursor:pointer;';
      btn.innerHTML = `<span style="width:100%;height:48px;border-radius:6px;background:${hex};border:1px solid rgba(0,0,0,0.08);"></span><strong style="font-family:var(--mono);font-size:12.5px;">${hex.toUpperCase()}</strong><span style="font-size:11px;color:var(--muted);">rgb(${parseInt(hex.slice(1,3),16)}, ${parseInt(hex.slice(3,5),16)}, ${parseInt(hex.slice(5,7),16)})</span>`;
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(hex.toUpperCase());
        const s = btn.querySelector('strong')!;
        s.textContent = 'Copied!';
        setTimeout(() => { s.textContent = hex.toUpperCase(); }, 1000);
      });
      swatchesEl.appendChild(btn);
    }
    const cssBtn = document.getElementById('cp-css');
    if (cssBtn) {
      cssBtn.classList.remove('hidden');
      cssBtn.onclick = () => {
        const css = `:root {\n${top6.map((h, i) => `  --color-${i + 1}: ${h.toUpperCase()};`).join('\n')}\n}`;
        navigator.clipboard?.writeText(css);
      };
    }
  };
  img.src = url;
});

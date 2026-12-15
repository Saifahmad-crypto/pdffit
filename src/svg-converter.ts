import './site';
import { PDFDocument } from '@cantoo/pdf-lib';

const fileEl = document.getElementById('svg-file') as HTMLInputElement;
const statusEl = document.getElementById('svg-status') as HTMLElement;
const resultEl = document.getElementById('svg-result') as HTMLElement;
const actionsEl = document.getElementById('svg-actions') as HTMLElement;

function dlBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

fileEl.addEventListener('change', async () => {
  const file = fileEl.files?.[0];
  if (!file) return;
  actionsEl.innerHTML = '';
  resultEl.classList.add('hidden');
  const base = file.name.replace(/\.[^.]+$/, '') || 'converted';
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

  if (isSvg) {
    const svgText = await file.text();
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 600;
      const canvas = document.createElement('canvas');
      canvas.width = w * 2;
      canvas.height = h * 2;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);

      const mkBtn = (label: string, fn: () => void) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn primary small';
        b.textContent = label;
        b.addEventListener('click', fn);
        actionsEl.appendChild(b);
      };

      mkBtn('Download PNG', () => canvas.toBlob((b) => b && dlBlob(b, `${base}.png`), 'image/png'));
      mkBtn('Download JPG', () => {
        const c2 = document.createElement('canvas');
        c2.width = canvas.width;
        c2.height = canvas.height;
        const x2 = c2.getContext('2d')!;
        x2.fillStyle = '#ffffff';
        x2.fillRect(0, 0, c2.width, c2.height);
        x2.drawImage(canvas, 0, 0);
        c2.toBlob((b) => b && dlBlob(b, `${base}.jpg`), 'image/jpeg', 0.92);
      });
      mkBtn('Download PDF', async () => {
        const pngBlob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
        const doc = await PDFDocument.create();
        const pngImg = await doc.embedPng(await pngBlob.arrayBuffer());
        const page = doc.addPage([w, h]);
        page.drawImage(pngImg, { x: 0, y: 0, width: w, height: h });
        const bytes = await doc.save();
        dlBlob(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }), `${base}.pdf`);
      });

      statusEl.textContent = `Loaded SVG (${w} × ${h} px). Choose output format:`;
      resultEl.classList.remove('hidden');
    };
    img.src = url;
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const svgOut = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n  <image href="${dataUrl}" width="${w}" height="${h}" />\n</svg>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn primary small';
        btn.textContent = 'Download SVG';
        btn.addEventListener('click', () => dlBlob(new Blob([svgOut], { type: 'image/svg+xml' }), `${base}.svg`));
        actionsEl.appendChild(btn);
        statusEl.textContent = `Loaded image (${w} × ${h} px). Ready to export as SVG.`;
        resultEl.classList.remove('hidden');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }
});

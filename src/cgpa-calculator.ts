import './site';

const nameEl = document.getElementById('cg-name') as HTMLInputElement;
const multEl = document.getElementById('cg-mult') as HTMLInputElement;
const semsEl = document.getElementById('cg-sems') as HTMLTextAreaElement;
const outEl = document.getElementById('cg-out') as HTMLElement;
const dlBtn = document.getElementById('cg-dl') as HTMLButtonElement;

function calc() {
  const rawTokens = semsEl.value.split(/[\s,;|/]+/).filter(Boolean);
  const invalid = rawTokens.filter((t) => Number.isNaN(Number(t)) || Number(t) < 0 || Number(t) > 10);
  const vals = rawTokens.map(Number).filter((n) => !Number.isNaN(n) && n >= 0 && n <= 10);
  const mult = Number(multEl.value) || 9.5;
  const cgpa = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const pct = Math.min(100, cgpa * mult);
  outEl.textContent = invalid.length
    ? `Ignored invalid value(s): ${invalid.join(', ')} (enter 0–10). ` + (vals.length ? `CGPA: ${cgpa.toFixed(2)} · ${pct.toFixed(2)}%` : '')
    : vals.length
      ? `Semesters: ${vals.length} · CGPA: ${cgpa.toFixed(2)} · Percentage (${mult}×): ${pct.toFixed(2)}%`
      : 'Enter valid SGPA values (0–10).';
  return { vals, mult, cgpa, pct };
}

[multEl, semsEl].forEach((el) => el.addEventListener('input', calc));
document.getElementById('cg-preset')?.addEventListener('change', (e) => {
  multEl.value = (e.target as HTMLSelectElement).value;
  calc();
});
calc();
document.getElementById('cg-print')?.addEventListener('click', () => window.print());

dlBtn.addEventListener('click', async () => {
  const { vals, mult, cgpa, pct } = calc();
  if (!vals.length) return;
  const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);

  let y = 780;
  page.drawText('CGPA & Percentage Summary', { x: 50, y, size: 18, font: bold, color: rgb(0.1, 0.1, 0.12) });
  y -= 26;
  if (nameEl.value.trim()) {
    page.drawText(`Student: ${nameEl.value.trim()}`, { x: 50, y, size: 12, font: reg, color: rgb(0.2, 0.2, 0.25) });
    y -= 20;
  }
  page.drawText(`Overall CGPA: ${cgpa.toFixed(2)}   |   Percentage (${mult}x): ${pct.toFixed(2)}%`, {
    x: 50,
    y,
    size: 13,
    font: bold,
    color: rgb(0.85, 0.22, 0.16),
  });
  y -= 28;
  vals.forEach((v, i) => {
    page.drawText(`Semester ${i + 1}: ${v.toFixed(2)} SGPA`, { x: 50, y, size: 11, font: reg, color: rgb(0.15, 0.15, 0.18) });
    y -= 18;
  });

  const bytes = await doc.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }));
  a.download = 'cgpa-summary.pdf';
  a.click();
  URL.revokeObjectURL(a.href);
});

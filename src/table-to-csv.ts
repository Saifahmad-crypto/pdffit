import './site';

const inEl = document.getElementById('tc2-in') as HTMLTextAreaElement;
const outEl = document.getElementById('tc2-out') as HTMLElement;

function convert(): string {
  const raw = inEl.value.trim();
  const rows: string[][] = [];
  if (raw.includes('<table') || raw.includes('<tr')) {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('tr').forEach((tr) => {
      const cells = Array.from(tr.querySelectorAll('th,td')).map((c) => (c.textContent || '').trim());
      if (cells.length) rows.push(cells);
    });
  } else {
    raw.split(/\r?\n/).forEach((line) => {
      if (!line.includes('|') || /^\s*\|?[\s:-]+\|/.test(line)) return;
      const cells = line.replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
      if (cells.length) rows.push(cells);
    });
  }
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  outEl.textContent = csv;
  return csv;
}

inEl.addEventListener('input', convert);
convert();

document.getElementById('tc2-copy')?.addEventListener('click', () => navigator.clipboard?.writeText(convert()));
document.getElementById('tc2-dl')?.addEventListener('click', () => {
  const csv = convert();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'table.csv';
  a.click();
  URL.revokeObjectURL(a.href);
});

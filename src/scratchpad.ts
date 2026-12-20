import './site';

const KEY = 'pdffit-scratchpad';
const notesEl = document.getElementById('sp-notes') as HTMLTextAreaElement;
const dlBtn = document.getElementById('sp-dl') as HTMLButtonElement;
const clearBtn = document.getElementById('sp-clear') as HTMLButtonElement;

const countEl = document.getElementById('sp-count') as HTMLElement;
function updateCount() {
  const t = notesEl.value;
  const w = t.trim() ? t.trim().split(/\s+/).length : 0;
  if (countEl) countEl.textContent = `Words: ${w} · Characters: ${t.length}`;
}

notesEl.value = localStorage.getItem(KEY) || '';
updateCount();
notesEl.addEventListener('input', () => { localStorage.setItem(KEY, notesEl.value); updateCount(); });

clearBtn.addEventListener('click', () => {
  notesEl.value = '';
  localStorage.removeItem(KEY);
});

dlBtn.addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([notesEl.value], { type: 'text/plain;charset=utf-8' }));
  a.download = 'pdffit-notes.txt';
  a.click();
  URL.revokeObjectURL(a.href);
});

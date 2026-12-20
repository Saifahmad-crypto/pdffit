import './site';

const inEl = document.getElementById('tc-in') as HTMLTextAreaElement;
const statsEl = document.getElementById('tc-stats') as HTMLElement;

function update() {
  const t = inEl.value;
  const words = t.trim() ? t.trim().split(/\s+/).length : 0;
  const mins = Math.max(1, Math.ceil(words / 200));
  statsEl.textContent = `Words: ${words} · Characters: ${t.length} · Reading time: ${words ? mins : 0} min`;
}

inEl.addEventListener('input', update);
document.getElementById('tc-upper')?.addEventListener('click', () => { inEl.value = inEl.value.toUpperCase(); update(); });
document.getElementById('tc-lower')?.addEventListener('click', () => { inEl.value = inEl.value.toLowerCase(); update(); });
document.getElementById('tc-title')?.addEventListener('click', () => {
  inEl.value = inEl.value.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  update();
});
document.getElementById('tc-copy')?.addEventListener('click', () => navigator.clipboard?.writeText(inEl.value));

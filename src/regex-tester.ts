import './site';

const patEl = document.getElementById('rx-pat') as HTMLInputElement;
const flagsEl = document.getElementById('rx-flags') as HTMLInputElement;
const textEl = document.getElementById('rx-text') as HTMLTextAreaElement;
const statusEl = document.getElementById('rx-status') as HTMLElement;
const outEl = document.getElementById('rx-out') as HTMLElement;

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function run() {
  try {
    const rx = new RegExp(patEl.value, flagsEl.value);
    const text = textEl.value;
    let count = 0;
    const html = esc(text).replace(rx, (m) => {
      count++;
      return `<mark style="background:rgba(224,62,45,0.22);color:inherit;padding:0 2px;border-radius:3px;">${esc(m)}</mark>`;
    });
    outEl.innerHTML = html;
    statusEl.textContent = `${count} match(es) found.`;
  } catch (err: unknown) {
    statusEl.textContent = `Regex Error: ${err instanceof Error ? err.message : String(err)}`;
  }
}

[patEl, flagsEl, textEl].forEach((el) => el.addEventListener('input', run));
document.getElementById('rx-preset')?.addEventListener('change', (e) => {
  const v = (e.target as HTMLSelectElement).value;
  if (v) { patEl.value = v; run(); }
});
run();

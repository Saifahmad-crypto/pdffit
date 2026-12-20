import './site';

const fileEl = document.getElementById('b64-file') as HTMLInputElement;
const outEl = document.getElementById('b64-out') as HTMLTextAreaElement;
const copyBtn = document.getElementById('b64-copy') as HTMLButtonElement;
const dlBtn = document.getElementById('b64-dl') as HTMLButtonElement;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => { outEl.value = String(r.result || ''); };
  r.readAsDataURL(f);
});

copyBtn.addEventListener('click', () => {
  navigator.clipboard?.writeText(outEl.value);
});

dlBtn.addEventListener('click', () => {
  const val = outEl.value.trim();
  if (!val) return;
  const a = document.createElement('a');
  a.href = val.startsWith('data:') ? val : `data:application/octet-stream;base64,${val}`;
  a.download = 'decoded-file';
  a.click();
});

import './site';

const lenEl = document.getElementById('pg-len') as HTMLInputElement;
const lenVal = document.getElementById('pg-len-val') as HTMLElement;
const outEl = document.getElementById('pg-out') as HTMLInputElement;

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+';

function gen() {
  const len = Number(lenEl.value) || 16;
  lenVal.textContent = String(len);
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  outEl.value = Array.from(arr, (n) => CHARS[n % CHARS.length]).join('');
}

lenEl.addEventListener('input', gen);
document.getElementById('pg-gen')?.addEventListener('click', gen);
document.getElementById('pg-copy')?.addEventListener('click', () => navigator.clipboard?.writeText(outEl.value));
gen();

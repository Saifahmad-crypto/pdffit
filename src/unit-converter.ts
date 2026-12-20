import './site';

const kbEl = document.getElementById('uc-kb') as HTMLInputElement;
const mbEl = document.getElementById('uc-mb') as HTMLInputElement;
const cmEl = document.getElementById('uc-cm') as HTMLInputElement;
const dpiEl = document.getElementById('uc-dpi') as HTMLInputElement;
const pxEl = document.getElementById('uc-px') as HTMLInputElement;

kbEl.addEventListener('input', () => {
  mbEl.value = ((Number(kbEl.value) || 0) / 1024).toFixed(3);
});
mbEl.addEventListener('input', () => {
  kbEl.value = String(Math.round((Number(mbEl.value) || 0) * 1024));
});

function calcPx() {
  const cm = Number(cmEl.value) || 0;
  const dpi = Number(dpiEl.value) || 300;
  pxEl.value = String(Math.round((cm / 2.54) * dpi));
}
[cmEl, dpiEl].forEach((el) => el.addEventListener('input', calcPx));
calcPx();

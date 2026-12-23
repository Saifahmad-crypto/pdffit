import './site';

const dobEl = document.getElementById('ag-dob') as HTMLInputElement;
const cutEl = document.getElementById('ag-cut') as HTMLInputElement;
const outEl = document.getElementById('ag-out') as HTMLElement;

cutEl.value = new Date().toISOString().slice(0, 10);

function calc() {
  const d1 = new Date(dobEl.value);
  const d2 = new Date(cutEl.value);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) {
    outEl.textContent = 'Select a valid Date of Birth before Cutoff Date.';
    return;
  }
  let y = d2.getFullYear() - d1.getFullYear();
  let m = d2.getMonth() - d1.getMonth();
  let d = d2.getDate() - d1.getDate();
  if (d < 0) {
    m--;
    d += new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
  }
  if (m < 0) {
    y--;
    m += 12;
  }
  outEl.textContent = `Exact Age: ${y} Years, ${m} Months, ${d} Days`;
}

[dobEl, cutEl].forEach((el) => el.addEventListener('input', calc));
calc();

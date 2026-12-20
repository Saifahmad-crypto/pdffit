import './site';

const inEl = document.getElementById('jf-in') as HTMLTextAreaElement;
const prettyBtn = document.getElementById('jf-pretty') as HTMLButtonElement;
const minBtn = document.getElementById('jf-min') as HTMLButtonElement;
const copyBtn = document.getElementById('jf-copy') as HTMLButtonElement;
const statusEl = document.getElementById('jf-status') as HTMLElement;

function run(space?: number) {
  try {
    const parsed = JSON.parse(inEl.value);
    inEl.value = JSON.stringify(parsed, null, space);
    statusEl.textContent = 'Valid JSON.';
  } catch (err: unknown) {
    statusEl.textContent = `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`;
  }
}

prettyBtn.addEventListener('click', () => run(2));
minBtn.addEventListener('click', () => run(undefined));
document.getElementById('jf-sample')?.addEventListener('click', () => {
  inEl.value = '{"app":"PDFFit","privacy":"100% local","features":["compress","merge","ocr","zip"]}';
  run(2);
});
copyBtn.addEventListener('click', () => {
  navigator.clipboard?.writeText(inEl.value);
  statusEl.textContent = 'Copied to clipboard.';
});
document.getElementById('jf-csv')?.addEventListener('click', () => {
  try {
    const arr = JSON.parse(inEl.value);
    if (!Array.isArray(arr) || !arr.length) throw new Error('Provide a JSON array of objects');
    const keys = Object.keys(arr[0]);
    const csv = [keys.join(','), ...arr.map((row) => keys.map((k) => JSON.stringify(row[k] ?? '')).join(','))].join('\n');
    inEl.value = csv;
    statusEl.textContent = 'Converted JSON array to CSV.';
  } catch (err: unknown) {
    statusEl.textContent = `CSV Error: ${err instanceof Error ? err.message : String(err)}`;
  }
});

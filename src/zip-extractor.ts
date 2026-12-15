import './site';
import JSZip from 'jszip';

const fileInput = document.getElementById('ze-file') as HTMLInputElement;
const statusEl = document.getElementById('ze-status') as HTMLElement;
const resultEl = document.getElementById('ze-result') as HTMLElement;
const listEl = document.getElementById('ze-list') as HTMLUListElement;
const dlAllBtn = document.getElementById('ze-dl-all') as HTMLButtonElement;

let entries: { name: string; entry: JSZip.JSZipObject }[] = [];

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  statusEl.textContent = 'Reading ZIP archive...';
  resultEl.classList.add('hidden');
  listEl.innerHTML = '';
  entries = [];

  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    zip.forEach((relativePath, zipEntry) => {
      if (!zipEntry.dir) {
        entries.push({ name: relativePath, entry: zipEntry });
      }
    });

    if (!entries.length) {
      statusEl.textContent = 'No files found inside this ZIP archive.';
      return;
    }

    for (const item of entries) {
      const li = document.createElement('li');
      li.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:8px;background:var(--surface-soft);font-size:13px;';
      const label = document.createElement('span');
      label.textContent = item.name;
      label.style.wordBreak = 'break-all';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost small';
      btn.textContent = 'Download';
      btn.addEventListener('click', async () => {
        const blob = await item.entry.async('blob');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = item.name.split('/').pop() || 'file';
        a.click();
        URL.revokeObjectURL(a.href);
      });

      li.append(label, btn);
      listEl.appendChild(li);
    }

    statusEl.textContent = `Found ${entries.length} file(s) in ${file.name}.`;
    resultEl.classList.remove('hidden');
  } catch {
    statusEl.textContent = 'Could not read ZIP file. Make sure it is a valid .zip archive.';
  }
});

dlAllBtn.addEventListener('click', async () => {
  for (const item of entries) {
    const blob = await item.entry.async('blob');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = item.name.split('/').pop() || 'file';
    a.click();
    URL.revokeObjectURL(a.href);
  }
});

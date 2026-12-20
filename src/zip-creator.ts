import './site';
import JSZip from 'jszip';

const filesInput = document.getElementById('zc-files') as HTMLInputElement;
const nameInput = document.getElementById('zc-name') as HTMLInputElement;
const listEl = document.getElementById('zc-list') as HTMLElement;
const buildBtn = document.getElementById('zc-build') as HTMLButtonElement;
const clearBtn = document.getElementById('zc-clear') as HTMLButtonElement;

let selectedFiles: File[] = [];

function renderList() {
  if (!selectedFiles.length) {
    listEl.textContent = 'No files selected.';
    buildBtn.disabled = true;
    return;
  }
  const totalKB = (selectedFiles.reduce((s, f) => s + f.size, 0) / 1024).toFixed(1);
  listEl.innerHTML = `${selectedFiles.length} file(s) (${totalKB} KB): `;
  selectedFiles.forEach((f, idx) => {
    const chip = document.createElement('span');
    chip.style.cssText = 'display:inline-flex;align-items:center;gap:4px;padding:2px 8px;margin:2px 4px 2px 0;border-radius:999px;background:var(--surface-soft);font-size:12px;';
    chip.textContent = f.name;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.style.cssText = 'background:none;border:none;cursor:pointer;color:inherit;font-weight:700;padding:0 2px;';
    rm.addEventListener('click', () => {
      selectedFiles.splice(idx, 1);
      renderList();
    });
    chip.appendChild(rm);
    listEl.appendChild(chip);
  });
  buildBtn.disabled = false;
}

filesInput.addEventListener('change', () => {
  if (!filesInput.files) return;
  selectedFiles = [...selectedFiles, ...Array.from(filesInput.files)];
  filesInput.value = '';
  renderList();
});

clearBtn.addEventListener('click', () => {
  selectedFiles = [];
  filesInput.value = '';
  renderList();
});

buildBtn.addEventListener('click', async () => {
  if (!selectedFiles.length) return;
  buildBtn.disabled = true;
  listEl.textContent = 'Creating ZIP archive locally...';

  const zip = new JSZip();
  for (const file of selectedFiles) {
    zip.file(file.name, await file.arrayBuffer());
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });

  let outName = nameInput.value.trim() || 'archive.zip';
  if (!outName.toLowerCase().endsWith('.zip')) outName += '.zip';

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = outName;
  a.click();
  URL.revokeObjectURL(a.href);

  listEl.textContent = `Downloaded ${outName} (${(blob.size / 1024).toFixed(1)} KB).`;
  buildBtn.disabled = false;
});

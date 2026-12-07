import { $, downloadBlob, formatBytes, getPageCount, hideToolError, setStatus, showToolError } from './shared';

export function setupBatchCount() {
  const drop = $('batchcount-drop');
  const input = $<HTMLInputElement>('batchcount-input');
  const meta = $('batchcount-meta');
  const btn = $<HTMLButtonElement>('batchcount-btn');
  const tableEl = $('batchcount-table');
  const resultEl = $('batchcount-result');
  const resultInfo = $('batchcount-result-info');
  const downloadBtn = $<HTMLButtonElement>('batchcount-download');
  let files: File[] = [];
  let csvText = '';

  const setFiles = (list: FileList | null) => {
    files = Array.from(list ?? []).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    meta.textContent = files.length > 0 ? `${files.length} PDF${files.length === 1 ? '' : 's'} selected` : 'No PDFs chosen';
    btn.disabled = files.length === 0;
    resultEl.classList.add('hidden');
    tableEl.classList.add('hidden');
    hideToolError('batchcount-error');
  };

  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('dragging');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragging'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('dragging');
    if (e.dataTransfer?.files) setFiles(e.dataTransfer.files);
  });
  input.addEventListener('change', () => setFiles(input.files));

  btn.addEventListener('click', () => {
    void (async () => {
      if (files.length === 0) return;
      hideToolError('batchcount-error');
      resultEl.classList.add('hidden');
      setStatus('batchcount-status', 'Counting pages across PDFs…');
      try {
        let totalPages = 0;
        let totalBytes = 0;
        const rows: Array<{ name: string; pages: number; size: number }> = [];
        tableEl.innerHTML = '';

        for (const f of files) {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const pages = await getPageCount(bytes).catch(() => 0);
          totalPages += pages;
          totalBytes += f.size;
          rows.push({ name: f.name, pages, size: f.size });

          const rowDiv = document.createElement('div');
          rowDiv.style.padding = '4px 8px';
          rowDiv.style.fontSize = '13px';
          rowDiv.textContent = `${f.name} — ${pages} page${pages === 1 ? '' : 's'} (${formatBytes(f.size)})`;
          tableEl.appendChild(rowDiv);
        }

        tableEl.classList.remove('hidden');
        csvText = [
          'File,Pages,Size Bytes',
          ...rows.map((r) => `"${r.name.replace(/"/g, '""')}",${r.pages},${r.size}`),
          `TOTAL,${totalPages},${totalBytes}`,
        ].join('\n');

        resultInfo.textContent = `${files.length} PDFs · ${totalPages} total pages · ${formatBytes(totalBytes)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('batchcount-error', 'Could not count pages for one or more PDFs.');
      } finally {
        setStatus('batchcount-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (csvText) downloadBlob(new Blob([csvText], { type: 'text/csv;charset=utf-8' }), 'pdf-batch-summary.csv');
  });
}

import { $, downloadBlob, formatBytes, hideToolError, setStatus, showToolError } from './shared';

export function setupBatchRename() {
  const drop = $('batchrename-drop');
  const input = $<HTMLInputElement>('batchrename-input');
  const meta = $('batchrename-meta');
  const prefixEl = $<HTMLInputElement>('batchrename-prefix');
  const startEl = $<HTMLInputElement>('batchrename-start');
  const digitsEl = $<HTMLInputElement>('batchrename-digits');
  const btn = $<HTMLButtonElement>('batchrename-btn');
  const resultEl = $('batchrename-result');
  const resultInfo = $('batchrename-result-info');
  const downloadBtn = $<HTMLButtonElement>('batchrename-download');
  let files: File[] = [];
  let zipBlob: Blob | null = null;

  const setFiles = (list: FileList | null) => {
    files = Array.from(list ?? []).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    meta.textContent = files.length > 0 ? `${files.length} PDF${files.length === 1 ? '' : 's'} selected` : 'No PDFs chosen';
    btn.disabled = files.length === 0;
    resultEl.classList.add('hidden');
    hideToolError('batchrename-error');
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
      hideToolError('batchrename-error');
      resultEl.classList.add('hidden');
      setStatus('batchrename-status', 'Renaming PDFs into ZIP…');
      try {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const prefix = (prefixEl.value.trim() || 'Document-').replace(/[\\/:*?"<>|]/g, '-');
        let num = parseInt(startEl.value, 10);
        if (Number.isNaN(num) || num < 0) num = 1;
        const digits = Math.max(1, Math.min(6, parseInt(digitsEl.value, 10) || 3));

        for (const f of files) {
          const newName = `${prefix}${String(num).padStart(digits, '0')}.pdf`;
          zip.file(newName, await f.arrayBuffer());
          num++;
        }

        zipBlob = await zip.generateAsync({ type: 'blob' });
        resultInfo.textContent = `Renamed ${files.length} PDF${files.length === 1 ? '' : 's'} into ZIP · ${formatBytes(zipBlob.size)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('batchrename-error', 'Could not package renamed PDFs.');
      } finally {
        setStatus('batchrename-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (zipBlob) downloadBlob(zipBlob, 'renamed-pdfs.zip');
  });
}

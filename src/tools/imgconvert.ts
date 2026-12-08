import { $, baseName, downloadBlob, formatBytes, hideToolError, runBusy, setStatus, showToolError } from './shared';

async function convertImageFile(file: File, format: 'jpeg' | 'png' | 'webp'): Promise<{ name: string; blob: Blob }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, img.naturalWidth);
    canvas.height = Math.max(1, img.naturalHeight);
    const ctx = canvas.getContext('2d', { alpha: format !== 'jpeg' });
    if (!ctx) throw new Error('Canvas unavailable');
    if (format === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const mime = format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mime, 0.92));
    if (!blob) throw new Error('Encode failed');
    return { name: `${baseName(file.name)}.${ext}`, blob };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function setupImgConvert() {
  const drop = $('imgconvert-drop');
  const input = $<HTMLInputElement>('imgconvert-input');
  const meta = $('imgconvert-meta');
  const formatSelect = $<HTMLSelectElement>('imgconvert-format');
  const btn = $<HTMLButtonElement>('imgconvert-btn');
  const resultEl = $('imgconvert-result');
  const resultInfo = $('imgconvert-result-info');
  const downloadBtn = $<HTMLButtonElement>('imgconvert-download');
  let files: File[] = [];
  let outputBlob: Blob | null = null;
  let outputName = 'converted-images.zip';

  const setFiles = (list: FileList | null) => {
    files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
    meta.textContent = files.length > 0 ? `${files.length} image${files.length === 1 ? '' : 's'} selected` : 'No images chosen';
    btn.disabled = files.length === 0;
    resultEl.classList.add('hidden');
    hideToolError('imgconvert-error');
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
    void runBusy('imgconvert-btn', async () => {
      if (files.length === 0) return;
      hideToolError('imgconvert-error');
      resultEl.classList.add('hidden');
      setStatus('imgconvert-status', 'Converting images…');
      try {
        const format = (formatSelect.value as 'jpeg' | 'png' | 'webp') || 'jpeg';
        if (files.length === 1) {
          const single = await convertImageFile(files[0], format);
          outputBlob = single.blob;
          outputName = single.name;
        } else {
          const { default: JSZip } = await import('jszip');
          const zip = new JSZip();
          for (const f of files) {
            const converted = await convertImageFile(f, format);
            zip.file(converted.name, converted.blob);
          }
          outputBlob = await zip.generateAsync({ type: 'blob' });
          outputName = `converted-${format}.zip`;
        }
        if (!outputBlob) throw new Error('Failed');
        resultInfo.textContent = `Converted ${files.length} image${files.length === 1 ? '' : 's'} · ${formatBytes(outputBlob.size)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('imgconvert-error', 'Could not convert one or more images.');
      } finally {
        setStatus('imgconvert-status', '');
      }
    });
  });

  downloadBtn.addEventListener('click', () => {
    if (outputBlob) downloadBlob(outputBlob, outputName);
  });
}

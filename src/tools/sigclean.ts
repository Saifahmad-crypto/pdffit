import { $, baseName, downloadBlob, formatBytes, hideToolError, setStatus, showToolError } from './shared';

export function setupSigClean() {
  const drop = $('sigclean-drop');
  const input = $<HTMLInputElement>('sigclean-input');
  const meta = $('sigclean-meta');
  const thresholdInput = $<HTMLInputElement>('sigclean-threshold');
  const tintSelect = $<HTMLSelectElement>('sigclean-tint');
  const btn = $<HTMLButtonElement>('sigclean-btn');
  const preview = $<HTMLImageElement>('sigclean-preview');
  const resultEl = $('sigclean-result');
  const resultInfo = $('sigclean-result-info');
  const downloadBtn = $<HTMLButtonElement>('sigclean-download');
  let file: File | null = null;
  let pngBlob: Blob | null = null;

  const setFile = (f: File | null) => {
    if (!f || !f.type.startsWith('image/')) return;
    file = f;
    meta.textContent = `${f.name} · ${formatBytes(f.size)}`;
    btn.disabled = false;
    resultEl.classList.add('hidden');
    preview.classList.add('hidden');
    hideToolError('sigclean-error');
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
    if (e.dataTransfer?.files?.[0]) setFile(e.dataTransfer.files[0]);
  });
  input.addEventListener('change', () => setFile(input.files?.[0] ?? null));

  btn.addEventListener('click', () => {
    void (async () => {
      if (!file) return;
      hideToolError('sigclean-error');
      resultEl.classList.add('hidden');
      setStatus('sigclean-status', 'Removing background…');
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Invalid image'));
          el.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(16, img.naturalWidth);
        canvas.height = Math.max(16, img.naturalHeight);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0);

        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = data.data;
        const thresh = Number(thresholdInput.value) || 210;
        const tint = tintSelect.value;

        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (lum >= thresh) {
            d[i + 3] = 0;
          } else {
            if (lum > thresh - 28) {
              d[i + 3] = Math.round(((thresh - lum) / 28) * 255);
            }
            if (tint === 'black') {
              d[i] = 15;
              d[i + 1] = 18;
              d[i + 2] = 24;
            } else if (tint === 'blue') {
              d[i] = 18;
              d[i + 1] = 62;
              d[i + 2] = 148;
            }
          }
        }
        ctx.putImageData(data, 0, 0);

        pngBlob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (!pngBlob) throw new Error('PNG encode failed');
        if (preview.dataset.url) URL.revokeObjectURL(preview.dataset.url);
        const outUrl = URL.createObjectURL(pngBlob);
        preview.dataset.url = outUrl;
        preview.src = outUrl;
        preview.classList.remove('hidden');

        resultInfo.textContent = `Transparent PNG ready · ${formatBytes(pngBlob.size)}`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('sigclean-error', 'Could not process this image.');
      } finally {
        URL.revokeObjectURL(url);
        setStatus('sigclean-status', '');
      }
    })();
  });

  downloadBtn.addEventListener('click', () => {
    if (pngBlob) downloadBlob(pngBlob, `${baseName(file?.name ?? 'signature')}-transparent.png`);
  });
}

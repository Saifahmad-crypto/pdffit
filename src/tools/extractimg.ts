import {
  $,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfjs,
  hideToolError,
  resetToolResult,
  runBusy,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

async function imgObjToPng(obj: unknown): Promise<Blob | null> {
  if (!obj || typeof obj !== 'object') return null;
  const img = obj as {
    width?: number;
    height?: number;
    data?: Uint8ClampedArray | Uint8Array;
    kind?: number;
    bitmap?: ImageBitmap;
  };
  const canvas = document.createElement('canvas');
  if (img.bitmap) {
    canvas.width = img.bitmap.width;
    canvas.height = img.bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img.bitmap, 0, 0);
    return new Promise((r) => canvas.toBlob(r, 'image/png'));
  }
  if (!img.width || !img.height || !img.data) return null;
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imageData = ctx.createImageData(img.width, img.height);
  const src = img.data;
  const dst = imageData.data;
  const pixels = img.width * img.height;

  if (src.length === pixels * 4) {
    dst.set(src);
  } else if (src.length === pixels * 3) {
    for (let i = 0, j = 0; i < pixels; i++, j += 3) {
      const o = i * 4;
      dst[o] = src[j];
      dst[o + 1] = src[j + 1];
      dst[o + 2] = src[j + 2];
      dst[o + 3] = 255;
    }
  } else if (src.length === pixels) {
    for (let i = 0; i < pixels; i++) {
      const o = i * 4;
      const v = src[i];
      dst[o] = v;
      dst[o + 1] = v;
      dst[o + 2] = v;
      dst[o + 3] = 255;
    }
  } else {
    return null;
  }
  ctx.putImageData(imageData, 0, 0);
  return new Promise((r) => canvas.toBlob(r, 'image/png'));
}

export function setupExtractImages() {
  const state = setupSinglePdf('extractimg');
  let zipBlob: Blob | null = null;

  $('extractimg-btn').addEventListener('click', () => {
    void runBusy('extractimg-btn', async () => {
      if (!state.bytes) return;
      hideToolError('extractimg-error');
      resetToolResult('extractimg');
      setStatus('extractimg-status', 'Scanning PDF for embedded images…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        let count = 0;
        const seen = new Set<string>();

        for (let i = 1; i <= doc.numPages; i++) {
          setStatus('extractimg-status', `Scanning page ${i}/${doc.numPages}…`);
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 0.2 });
          const c = document.createElement('canvas');
          c.width = Math.max(4, Math.round(vp.width));
          c.height = Math.max(4, Math.round(vp.height));
          const cx = c.getContext('2d');
          if (cx) {
            await page.render({ canvasContext: cx, viewport: vp, canvas: c }).promise;
          }
          const ops = await page.getOperatorList();
          for (let k = 0; k < ops.fnArray.length; k++) {
            const fn = ops.fnArray[k];
            if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintImageXObjectRepeat) {
              const name = String(ops.argsArray[k]?.[0] ?? '');
              if (!name || seen.has(`${i}:${name}`)) continue;
              seen.add(`${i}:${name}`);
              const obj = await new Promise<unknown>((resolve) => {
                const timer = setTimeout(() => resolve(null), 1000);
                const done = (val: unknown) => {
                  clearTimeout(timer);
                  resolve(val);
                };
                try {
                  if (page.objs.has(name)) {
                    done(page.objs.get(name));
                  } else {
                    page.objs.get(name, done);
                  }
                } catch {
                  done(null);
                }
              });
              const png = await imgObjToPng(obj);
              if (png) {
                count++;
                zip.file(`page-${i}-img-${count}.png`, png);
              }
            }
          }
        }
        await doc.cleanup();

        if (count === 0) {
          zip.file('README.txt', 'No embedded raster images were found in this PDF (pages may be pure vector graphics or text).');
        }
        zipBlob = await zip.generateAsync({ type: 'blob' });
        $('extractimg-result-info').textContent =
          count > 0
            ? `Extracted ${count} embedded image${count === 1 ? '' : 's'} · ${formatBytes(zipBlob.size)}`
            : `No embedded raster images found (vector-only PDF) · ${formatBytes(zipBlob.size)}`;
        $('extractimg-result').classList.remove('hidden');
      } catch {
        showToolError('extractimg-error', 'Could not extract images from this PDF.');
      } finally {
        setStatus('extractimg-status', '');
      }
    });
  });

  $('extractimg-download').addEventListener('click', () => {
    if (zipBlob) downloadBlob(zipBlob, `${baseName(state.file?.name ?? 'document')}-images.zip`);
  });
}

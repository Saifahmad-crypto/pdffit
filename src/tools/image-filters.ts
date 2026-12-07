export type ImageFilterId =
  | 'original'
  | 'docs'
  | 'image'
  | 'super'
  | 'enhance'
  | 'bw'
  | 'grey'
  | 'invert';

export interface ImageFilterSpec {
  id: ImageFilterId;
  label: string;
}

export const IMAGE_FILTERS: ImageFilterSpec[] = [
  { id: 'original', label: 'Original' },
  { id: 'docs', label: 'Docs' },
  { id: 'image', label: 'Image' },
  { id: 'super', label: 'Super' },
  { id: 'enhance', label: 'Enhance' },
  { id: 'bw', label: 'B&W' },
  { id: 'grey', label: 'Grey' },
  { id: 'invert', label: 'Invert' },
];

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Applies the selected scanner/photo filter in-place on a 2D canvas context.
 */
export function applyImageFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: ImageFilterId,
): void {
  if (filter === 'original') return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (filter === 'grey') {
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = y;
    } else if (filter === 'bw') {
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const v = y >= 145 ? 255 : 0;
      r = g = b = v;
    } else if (filter === 'invert') {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    } else if (filter === 'docs') {
      // Lift paper background to white while keeping ink dark and crisp.
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      if (y > 165) {
        const t = Math.min(1, (y - 165) / 55);
        r = r + (255 - r) * t;
        g = g + (255 - g) * t;
        b = b + (255 - b) * t;
      } else {
        r = (r - 128) * 1.28 + 122;
        g = (g - 128) * 1.28 + 122;
        b = (b - 128) * 1.28 + 122;
      }
    } else if (filter === 'image') {
      const c = 1.12;
      r = (r - 128) * c + 128;
      g = (g - 128) * c + 128;
      b = (b - 128) * c + 128;
      const avg = (r + g + b) / 3;
      const s = 1.18;
      r = avg + (r - avg) * s;
      g = avg + (g - avg) * s;
      b = avg + (b - avg) * s;
    } else if (filter === 'super') {
      const c = 1.38;
      r = (r - 128) * c + 140;
      g = (g - 128) * c + 140;
      b = (b - 128) * c + 140;
      const avg = (r + g + b) / 3;
      const s = 1.15;
      r = avg + (r - avg) * s;
      g = avg + (g - avg) * s;
      b = avg + (b - avg) * s;
    } else if (filter === 'enhance') {
      const c = 1.22;
      r = (r - 128) * c + 142;
      g = (g - 128) * c + 142;
      b = (b - 128) * c + 142;
    }

    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Renders an image file with a filter into a target canvas (max width/height bounded).
 */
export async function renderFilteredToCanvas(
  url: string,
  canvas: HTMLCanvasElement,
  filter: ImageFilterId,
  maxEdge = 900,
): Promise<void> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, w, h);
  applyImageFilter(ctx, w, h, filter);
}

/**
 * Encodes an image file with the chosen filter to JPEG/PNG bytes for PDF embedding.
 */
export async function encodeFilteredImage(
  url: string,
  filter: ImageFilterId,
  isPng: boolean,
): Promise<Uint8Array> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
  const w = img.naturalWidth || 1;
  const h = img.naturalHeight || 1;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  if (!isPng) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  applyImageFilter(ctx, w, h, filter);
  const mime = isPng ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) =>
    isPng ? canvas.toBlob(resolve, mime) : canvas.toBlob(resolve, mime, 0.92),
  );
  if (!blob) throw new Error('Could not encode filtered image');
  return new Uint8Array(await blob.arrayBuffer());
}

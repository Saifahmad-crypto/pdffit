import { PDFDocument, PDFName } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type LevelId = 'light' | 'balanced' | 'strong' | 'extreme';

export interface CompressionResult {
  bytes: Uint8Array;
  blob: Blob;
  mode: 'lossless' | 'raster' | 'none';
  dpi?: number;
  quality?: number;
  targetBytes?: number;
  reachedTarget?: boolean;
  originalBytes: number;
}

export interface ProgressUpdate {
  message: string;
  percent: number;
}

export interface CompressRequest {
  bytes: Uint8Array;
  targetBytes?: number;
  level?: LevelId;
  onProgress?: (update: ProgressUpdate) => void;
  signal?: AbortSignal;
}

export const LEVELS: Record<
  Exclude<LevelId, 'light'>,
  { dpi: number; quality: number; name: string }
> = {
  balanced: { dpi: 150, quality: 0.82, name: 'Balanced' },
  strong: { dpi: 110, quality: 0.7, name: 'Strong' },
  extreme: { dpi: 72, quality: 0.55, name: 'Extreme' },
};

export class PdfFitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfFitError';
  }
}

const MAX_CANVAS_EDGE = 8192;
const MIN_QUALITY = 0.42;
const MAX_QUALITY = 0.9;
const MAX_DPI = 200;
const MIN_DPI = 48;

function abortIfNeeded(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Compression cancelled', 'AbortError');
}

function nextFrame() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

async function openDocument(
  bytes: Uint8Array,
): Promise<{ doc: PDFDocumentProxy; task: pdfjs.PDFDocumentLoadingTask }> {
  try {
    const task = pdfjs.getDocument({ data: bytes.slice() });
    const doc = await task.promise;
    return { doc, task };
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === 'PasswordException') {
      throw new PdfFitError('This PDF is password-protected. Remove the password, then try again.');
    }
    throw new PdfFitError('This file could not be read as a PDF. It may be damaged or unsupported.');
  }
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new PdfFitError('The browser could not encode one of the pages.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality,
    );
  });
}

interface RenderedPage {
  jpeg: Uint8Array;
  widthPt: number;
  heightPt: number;
}

async function renderPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  dpi: number,
  quality: number,
): Promise<RenderedPage> {
  const page = await doc.getPage(pageNumber);
  try {
    const base = page.getViewport({ scale: 1 });
    const wantedScale = dpi / 72;
    const longestEdge = Math.max(base.width, base.height) * wantedScale;
    const scale = longestEdge > MAX_CANVAS_EDGE ? wantedScale * (MAX_CANVAS_EDGE / longestEdge) : wantedScale;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new PdfFitError('Canvas rendering is not available in this browser.');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: context, viewport }).promise;

    const jpeg = await canvasToJpeg(canvas, quality);
    // Release the bitmap eagerly; long documents can hold a lot of pixels.
    canvas.width = 1;
    canvas.height = 1;

    return {
      jpeg,
      widthPt: viewport.width / scale,
      heightPt: viewport.height / scale,
    };
  } finally {
    page.cleanup();
  }
}

interface EncodedPdf {
  bytes: Uint8Array;
  blob: Blob;
}

async function rasterizeAll(
  doc: PDFDocumentProxy,
  dpi: number,
  quality: number,
  onPage: (page: number, total: number) => void,
  signal?: AbortSignal,
): Promise<EncodedPdf> {
  const output = await PDFDocument.create();
  output.setProducer('PDFFit');
  output.setCreator('PDFFit');

  const total = doc.numPages;
  for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
    abortIfNeeded(signal);
    const rendered = await renderPage(doc, pageNumber, dpi, quality);
    const image = await output.embedJpg(rendered.jpeg);
    const page = output.addPage([rendered.widthPt, rendered.heightPt]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: rendered.widthPt,
      height: rendered.heightPt,
    });
    onPage(pageNumber, total);
    await nextFrame();
  }

  const bytes = await output.save({ useObjectStreams: true });
  return {
    bytes,
    blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
  };
}

/**
 * Removes redundant document structure and metadata without touching page content.
 * Text stays selectable. Savings depend heavily on how the source was produced.
 */
async function losslessPass(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('PDFFit');
  doc.setProducer('PDFFit');
  try {
    doc.catalog.delete(PDFName.of('Metadata'));
  } catch {
    // Some PDFs have no XMP metadata block.
  }
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}

function pickStartDpi(ratio: number): number {
  if (ratio >= 0.6) return 170;
  if (ratio >= 0.4) return 150;
  if (ratio >= 0.25) return 130;
  if (ratio >= 0.15) return 112;
  if (ratio >= 0.08) return 96;
  if (ratio >= 0.04) return 80;
  return 64;
}

function toResult(
  encoded: { bytes: Uint8Array; blob: Blob },
  base: Omit<CompressionResult, 'bytes' | 'blob'>,
): CompressionResult {
  return { ...base, bytes: encoded.bytes, blob: encoded.blob };
}

export async function compressPdf(request: CompressRequest): Promise<CompressionResult> {
  const { bytes, targetBytes, level, onProgress, signal } = request;
  const originalBytes = bytes.length;
  abortIfNeeded(signal);

  const { doc, task } = await openDocument(bytes);

  try {
    // Nothing to do when the document already fits the requested budget.
    if (targetBytes && originalBytes <= targetBytes) {
      onProgress?.({ message: 'This PDF already fits your target.', percent: 1 });
      return {
        bytes,
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        mode: 'none',
        targetBytes,
        reachedTarget: true,
        originalBytes,
      };
    }

    onProgress?.({ message: 'Optimizing document structure…', percent: 0.04 });
    let lossless: Uint8Array | null = null;
    try {
      lossless = await losslessPass(bytes);
    } catch {
      if (level === 'light') {
        throw new PdfFitError(
          'This PDF could not be optimized structurally. Try one of the raster compression levels instead.',
        );
      }
    }
    abortIfNeeded(signal);

    const losslessResult =
      lossless && lossless.length < originalBytes
        ? {
            bytes: lossless,
            blob: new Blob([lossless as BlobPart], { type: 'application/pdf' }),
          }
        : null;

    if (level === 'light') {
      if (!losslessResult) {
        onProgress?.({ message: 'No structural savings were found.', percent: 1 });
        return {
          bytes,
          blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
          mode: 'none',
          originalBytes,
        };
      }
      onProgress?.({ message: 'Done.', percent: 1 });
      return toResult(losslessResult, { mode: 'lossless', originalBytes });
    }

    if (targetBytes && losslessResult && losslessResult.bytes.length <= targetBytes) {
      onProgress?.({ message: 'Target reached without rasterizing.', percent: 1 });
      return toResult(losslessResult, {
        mode: 'lossless',
        targetBytes,
        reachedTarget: true,
        originalBytes,
      });
    }

    let smallest: (EncodedPdf & { dpi: number; quality: number }) | null = null;

    if (targetBytes) {
      const ratio = targetBytes / originalBytes;
      let dpi = Math.min(MAX_DPI, pickStartDpi(ratio));
      const estimatedPasses = 9;
      let pass = 1;

      for (let attempt = 0; attempt < 5 && dpi >= MIN_DPI; attempt++) {
        let low = MIN_QUALITY;
        let high = MAX_QUALITY;
        let bestAtDpi: EncodedPdf | null = null;

        for (let step = 0; step < 4; step++) {
          abortIfNeeded(signal);
          const quality = Math.round(((low + high) / 2) * 100) / 100;
          const passIndex = pass;
          const encoded = await rasterizeAll(
            doc,
            dpi,
            quality,
            (page, total) => {
              const overall = Math.min(0.95, (passIndex - 1 + page / total) / estimatedPasses);
              onProgress?.({
                message: `Searching · ${dpi} DPI · quality ${Math.round(quality * 100)}% · page ${page}/${total}`,
                percent: overall,
              });
            },
            signal,
          );
          pass++;

          if (!smallest || encoded.bytes.length < smallest.bytes.length) {
            smallest = { ...encoded, dpi, quality };
          }
          if (encoded.bytes.length <= targetBytes!) {
            bestAtDpi = encoded;
            low = quality; // Try to spend the remaining budget on quality.
          } else {
            high = quality;
          }
          await nextFrame();
        }

        if (bestAtDpi) {
          onProgress?.({ message: 'Target reached.', percent: 1 });
          return toResult(bestAtDpi, {
            mode: 'raster',
            dpi,
            quality: low,
            targetBytes,
            reachedTarget: true,
            originalBytes,
          });
        }

        dpi = Math.floor(dpi * 0.78);
      }
    } else {
      const settings = LEVELS[(level ?? 'balanced') as Exclude<LevelId, 'light'>];
      const encoded = await rasterizeAll(
        doc,
        settings.dpi,
        settings.quality,
        (page, total) => {
          onProgress?.({
            message: `${settings.name} · ${settings.dpi} DPI · page ${page}/${total}`,
            percent: Math.min(0.95, page / total),
          });
        },
        signal,
      );
      smallest = { ...encoded, dpi: settings.dpi, quality: settings.quality };
    }

    // Never hand back something larger than what the user started with.
    const bestRaster = smallest;
    const candidates: Array<{ bytes: Uint8Array; blob: Blob; mode: CompressionResult['mode']; dpi?: number; quality?: number }> = [];
    if (losslessResult) candidates.push({ ...losslessResult, mode: 'lossless' });
    if (bestRaster) {
      candidates.push({
        bytes: bestRaster.bytes,
        blob: bestRaster.blob,
        mode: 'raster',
        dpi: bestRaster.dpi,
        quality: bestRaster.quality,
      });
    }
    candidates.push({
      bytes,
      blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      mode: 'none',
    });

    const best = candidates.reduce((a, b) => (b.bytes.length < a.bytes.length ? b : a));
    onProgress?.({ message: 'Done.', percent: 1 });
    return {
      bytes: best.bytes,
      blob: best.blob,
      mode: best.mode,
      dpi: best.dpi,
      quality: best.quality,
      targetBytes,
      reachedTarget: targetBytes ? best.bytes.length <= targetBytes : undefined,
      originalBytes,
    };
  } finally {
    void task.destroy();
  }
}

export function qualityLabel(result: CompressionResult): string {
  if (result.mode === 'none') return 'Unchanged';
  if (result.mode === 'lossless') return 'Text-preserving';
  const dpi = result.dpi ?? 0;
  if (dpi >= 170) return 'High quality';
  if (dpi >= 130) return 'Good quality';
  if (dpi >= 96) return 'Fair quality';
  return 'Low quality';
}

export function qualityNote(result: CompressionResult): string {
  const pages = result.dpi ? `Pages were re-rendered at ${result.dpi} DPI` : '';
  const quality = result.quality ? ` with JPEG quality ${Math.round(result.quality * 100)}%` : '';
  switch (result.mode) {
    case 'lossless':
      return 'Structure and metadata were cleaned up. Text stays sharp and selectable.';
    case 'raster':
      return `${pages}${quality}. Text, links and form fields are flattened into the page image and are no longer selectable.`;
    case 'none':
      return result.targetBytes && result.bytes.length <= result.targetBytes
        ? 'This file already fits your target, so it was left untouched.'
        : 'No smaller version was found. Your original file is unchanged.';
  }
}

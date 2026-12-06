import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type LevelId = 'light' | 'balanced' | 'strong' | 'extreme';

export type ColorMode = 'color' | 'gray' | 'bw';

export interface CompressionResult {
  bytes: Uint8Array;
  blob: Blob;
  mode: 'lossless' | 'recompressed' | 'raster' | 'none';
  dpi?: number;
  quality?: number;
  targetBytes?: number;
  reachedTarget?: boolean;
  originalBytes: number;
  textDetected?: boolean;
  colorMode?: ColorMode;
  threshold?: number;
}

export type ProgressUpdate =
  | { kind: 'preparing'; percent: number }
  | { kind: 'reading'; percent: number }
  | { kind: 'optimize'; percent: number }
  | { kind: 'recompress'; percent: number }
  | { kind: 'alreadyFits'; percent: number }
  | { kind: 'noSavings'; percent: number }
  | { kind: 'losslessTarget'; percent: number }
  | { kind: 'trying'; dpi: number; quality: number; percent: number }
  | { kind: 'rendering'; page: number; total: number; percent: number }
  | {
      kind: 'level';
      level: Exclude<LevelId, 'light'>;
      dpi: number;
      percent: number;
    }
  | { kind: 'targetReached'; percent: number }
  | { kind: 'done'; percent: number };

export interface CompressRequest {
  bytes: Uint8Array;
  targetBytes?: number;
  level?: LevelId;
  colorMode?: ColorMode;
  threshold?: number;
  password?: string;
  onProgress?: (update: ProgressUpdate) => void;
  signal?: AbortSignal;
}

function applyColorMode(canvas: WorkCanvas, mode: ColorMode, threshold: number) {
  if (mode === 'color') return;
  const context = get2dContext(canvas);
  if (!context) return;
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  for (let index = 0; index < data.length; index += 4) {
    const gray = (data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114) | 0;
    const value = mode === 'gray' ? gray : gray >= threshold ? 255 : 0;
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
  }
  context.putImageData(image, 0, 0);
}

export const LEVELS: Record<
  Exclude<LevelId, 'light'>,
  { dpi: number; quality: number; name: string }
> = {
  balanced: { dpi: 150, quality: 0.82, name: 'Balanced' },
  strong: { dpi: 110, quality: 0.7, name: 'Strong' },
  extreme: { dpi: 72, quality: 0.55, name: 'Extreme' },
};

export type PdfErrorCode = 'password' | 'unreadable' | 'canvas' | 'encode' | 'lossless';

export class PdfFitError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = 'PdfFitError';
    this.code = code;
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
  password?: string,
): Promise<{ doc: PDFDocumentProxy; task: pdfjs.PDFDocumentLoadingTask }> {
  try {
    const workerFactories =
      typeof document === 'undefined'
        ? { CanvasFactory: WorkerCanvasFactory, FilterFactory: WorkerFilterFactory }
        : {};
    const task = pdfjs.getDocument({ data: bytes.slice(), password, ...workerFactories });
    const doc = await task.promise;
    return { doc, task };
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === 'PasswordException') {
      throw new PdfFitError(
        'password',
        'This PDF is password-protected. Remove the password, then try again.',
      );
    }
    throw new PdfFitError(
      'unreadable',
      'This file could not be read as a PDF. It may be damaged or unsupported.',
    );
  }
}

type WorkCanvas = HTMLCanvasElement | OffscreenCanvas;
type WorkContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function createCanvas(width: number, height: number): WorkCanvas {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return new OffscreenCanvas(width, height);
}

function get2dContext(canvas: WorkCanvas): WorkContext | null {
  return (canvas as HTMLCanvasElement).getContext('2d', {
    alpha: false,
  }) as WorkContext | null;
}

async function canvasToJpeg(canvas: WorkCanvas, quality: number): Promise<Uint8Array> {
  if (typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    (canvas as unknown as HTMLCanvasElement).toBlob(
      async (blob) => {
        if (!blob) {
          reject(new PdfFitError('encode', 'The browser could not encode one of the pages.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality,
    );
  });
}

/*
 * pdf.js normally uses `document.createElement('canvas')` for its internal
 * scratch canvases, which does not exist inside a Web Worker. These factories
 * let the same rendering pipeline run against OffscreenCanvas instead.
 */
interface CanvasEntry {
  canvas: WorkCanvas;
  context: WorkContext | null;
}

class WorkerCanvasFactory {
  create(width: number, height: number): CanvasEntry {
    const canvas = new OffscreenCanvas(Math.max(1, width), Math.max(1, height));
    return { canvas, context: get2dContext(canvas) };
  }

  reset(entry: CanvasEntry, width: number, height: number) {
    entry.canvas.width = Math.max(1, width);
    entry.canvas.height = Math.max(1, height);
  }

  destroy(entry: CanvasEntry) {
    entry.canvas.width = 0;
    entry.canvas.height = 0;
    entry.context = null;
  }

  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext('2d', { alpha: false });
  }
}

class WorkerFilterFactory {
  addFilter() {
    return 'none';
  }
  addHCMFilter() {
    return 'none';
  }
  addAlphaFilter() {
    return 'none';
  }
  addLuminosityFilter() {
    return 'none';
  }
  addKnockoutFilter() {
    return 'none';
  }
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
  colorMode: ColorMode,
  threshold: number,
): Promise<RenderedPage> {
  const page = await doc.getPage(pageNumber);
  try {
    const base = page.getViewport({ scale: 1 });
    const wantedScale = dpi / 72;
    const longestEdge = Math.max(base.width, base.height) * wantedScale;
    const scale = longestEdge > MAX_CANVAS_EDGE ? wantedScale * (MAX_CANVAS_EDGE / longestEdge) : wantedScale;
    const viewport = page.getViewport({ scale });

    const canvas = createCanvas(
      Math.max(1, Math.round(viewport.width)),
      Math.max(1, Math.round(viewport.height)),
    );
    const context = get2dContext(canvas);
    if (!context) {
      throw new PdfFitError('canvas', 'Canvas rendering is not available in this browser.');
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas: canvas as unknown as HTMLCanvasElement,
      canvasContext: context as CanvasRenderingContext2D,
      viewport,
    }).promise;
    applyColorMode(canvas, colorMode, threshold);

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
  colorMode: ColorMode,
  threshold: number,
  onPage: (page: number, total: number) => void,
  signal?: AbortSignal,
): Promise<EncodedPdf> {
  const output = await PDFDocument.create();
  output.setProducer('PDFFit');
  output.setCreator('PDFFit');

  const total = doc.numPages;
  for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
    abortIfNeeded(signal);
    const rendered = await renderPage(doc, pageNumber, dpi, quality, colorMode, threshold);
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

function stripMetadata(doc: PDFDocument) {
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
}

/**
 * Removes redundant document structure and metadata without touching page content.
 * Text stays selectable. Savings depend heavily on how the source was produced.
 */
async function losslessPass(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  stripMetadata(doc);
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}

interface ImageRecompressOptions {
  quality: number;
  maxEdge: number;
  colorMode: ColorMode;
  threshold: number;
}

/**
 * Text-preserving pass: re-encodes embedded JPEG images at a smaller size or
 * lower quality while leaving page content streams, text and fonts untouched.
 * Returns null when there was nothing to recompress.
 */
async function recompressEmbeddedImages(
  bytes: Uint8Array,
  options: ImageRecompressOptions,
): Promise<Uint8Array | null> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  stripMetadata(doc);
  const context = doc.context;
  let replaced = 0;

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const dict = object.dict;
    if (dict.get(PDFName.of('Subtype'))?.toString() !== '/Image') continue;
    if (dict.get(PDFName.of('Filter'))?.toString() !== '/DCTDecode') continue;
    if (
      dict.has(PDFName.of('SMask')) ||
      dict.has(PDFName.of('Mask')) ||
      dict.has(PDFName.of('Decode')) ||
      dict.has(PDFName.of('DecodeParms'))
    ) {
      continue;
    }
    if (dict.get(PDFName.of('ImageMask'))?.toString() === 'true') continue;

    const widthObj = dict.get(PDFName.of('Width'));
    const heightObj = dict.get(PDFName.of('Height'));
    if (!(widthObj instanceof PDFNumber) || !(heightObj instanceof PDFNumber)) continue;
    const width = widthObj.asNumber();
    const height = heightObj.asNumber();
    if (!width || !height) continue;

    const jpeg = object.contents;
    if (jpeg.length < 2048) continue;

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(new Blob([jpeg as BlobPart], { type: 'image/jpeg' }));
    } catch {
      continue;
    }

    const scale = Math.min(1, options.maxEdge / Math.max(width, height));
    const newWidth = Math.max(1, Math.round(width * scale));
    const newHeight = Math.max(1, Math.round(height * scale));
    const canvas = createCanvas(newWidth, newHeight);
    const context2d = get2dContext(canvas);
    if (!context2d) {
      bitmap.close();
      continue;
    }
    context2d.fillStyle = '#ffffff';
    context2d.fillRect(0, 0, newWidth, newHeight);
    context2d.imageSmoothingQuality = 'high';
    context2d.drawImage(bitmap, 0, 0, newWidth, newHeight);
    bitmap.close();
    applyColorMode(canvas, options.colorMode, options.threshold);

    const data = await canvasToJpeg(canvas, options.quality);
    // Keep the original unless the re-encode really saves space.
    if (data.length >= jpeg.length * 0.92) continue;

    const newDict = dict.clone(context);
    newDict.set(PDFName.of('Width'), PDFNumber.of(newWidth));
    newDict.set(PDFName.of('Height'), PDFNumber.of(newHeight));
    newDict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
    newDict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
    newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
    newDict.delete(PDFName.of('DecodeParms'));
    newDict.delete(PDFName.of('Decode'));
    context.assign(ref, PDFRawStream.of(newDict, data));
    replaced++;

    // Yield so large documents do not block the interface.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  if (replaced === 0) return null;
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}

/**
 * Checks the first pages for a real text layer so the result message can be
 * accurate for scanned documents. Capped to keep huge scans fast.
 */
async function detectText(doc: PDFDocumentProxy, signal?: AbortSignal): Promise<boolean> {
  const limit = Math.min(doc.numPages, 20);
  for (let pageNumber = 1; pageNumber <= limit; pageNumber++) {
    abortIfNeeded(signal);
    const page = await doc.getPage(pageNumber);
    try {
      const content = await page.getTextContent();
      if (content.items.some((item) => 'str' in item && item.str.trim().length > 0)) {
        return true;
      }
    } finally {
      page.cleanup();
    }
  }
  return false;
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
  const { bytes, targetBytes, level, colorMode, threshold, password, onProgress, signal } =
    request;
  const pageColorMode: ColorMode = colorMode ?? 'color';
  const bwThreshold = threshold ?? 128;
  const originalBytes = bytes.length;
  abortIfNeeded(signal);
  onProgress?.({ kind: 'reading', percent: 0.01 });

  const { doc, task } = await openDocument(bytes, password);

  try {
    // Nothing to do when the document already fits the requested budget.
    if (targetBytes && originalBytes <= targetBytes) {
      onProgress?.({ kind: 'alreadyFits', percent: 1 });
      return {
        bytes,
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        mode: 'none',
        targetBytes,
        reachedTarget: true,
        originalBytes,
      };
    }

    onProgress?.({ kind: 'optimize', percent: 0.04 });
    let lossless: Uint8Array | null = null;
    try {
      lossless = await losslessPass(bytes);
    } catch {
      if (level === 'light') {
        throw new PdfFitError(
          'lossless',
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
        onProgress?.({ kind: 'noSavings', percent: 1 });
        return {
          bytes,
          blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
          mode: 'none',
          originalBytes,
        };
      }
      onProgress?.({ kind: 'done', percent: 1 });
      return toResult(losslessResult, { mode: 'lossless', originalBytes });
    }

    if (targetBytes && losslessResult && losslessResult.bytes.length <= targetBytes) {
      onProgress?.({ kind: 'losslessTarget', percent: 1 });
      return toResult(losslessResult, {
        mode: 'lossless',
        targetBytes,
        reachedTarget: true,
        originalBytes,
      });
    }

    // Text-preserving attempts: recompress embedded images before flattening pages.
    const textPreserving: Array<{ bytes: Uint8Array; blob: Blob; quality: number }> = [];
    if (targetBytes) {
      const base = losslessResult?.bytes ?? bytes;
      const attempts: ImageRecompressOptions[] = [
        { quality: 0.75, maxEdge: 2000, colorMode: pageColorMode, threshold: bwThreshold },
        { quality: 0.55, maxEdge: 1400, colorMode: pageColorMode, threshold: bwThreshold },
      ];
      for (const [index, attempt] of attempts.entries()) {
        abortIfNeeded(signal);
        onProgress?.({ kind: 'recompress', percent: 0.05 + index * 0.05 });
        const recompressed = await recompressEmbeddedImages(base, attempt).catch(() => null);
        if (!recompressed) break;
        const blob = new Blob([recompressed as BlobPart], { type: 'application/pdf' });
        textPreserving.push({ bytes: recompressed, blob, quality: attempt.quality });
        if (recompressed.length <= targetBytes) {
          onProgress?.({ kind: 'targetReached', percent: 1 });
          return {
            bytes: recompressed,
            blob,
            mode: 'recompressed',
            quality: attempt.quality,
            targetBytes,
            reachedTarget: true,
            originalBytes,
            textDetected: await detectText(doc, signal),
            colorMode: pageColorMode === 'color' ? undefined : pageColorMode,
            threshold: pageColorMode === 'bw' ? bwThreshold : undefined,
          };
        }
      }
    }

    let smallest: (EncodedPdf & { dpi: number; quality: number; colorMode: ColorMode }) | null =
      null;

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
          onProgress?.({
            kind: 'trying',
            dpi,
            quality,
            percent: Math.min(0.95, (passIndex - 1) / estimatedPasses),
          });
          const encoded = await rasterizeAll(
            doc,
            dpi,
            quality,
            pageColorMode,
            bwThreshold,
            (page, total) => {
              const overall = Math.min(0.95, (passIndex - 1 + page / total) / estimatedPasses);
              onProgress?.({ kind: 'rendering', page, total, percent: overall });
            },
            signal,
          );
          pass++;

          if (!smallest || encoded.bytes.length < smallest.bytes.length) {
            smallest = { ...encoded, dpi, quality, colorMode: pageColorMode };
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
          onProgress?.({ kind: 'targetReached', percent: 1 });
          return toResult(bestAtDpi, {
            mode: 'raster',
            dpi,
            quality: low,
            targetBytes,
            reachedTarget: true,
            originalBytes,
            colorMode: pageColorMode === 'color' ? undefined : pageColorMode,
            threshold: pageColorMode === 'bw' ? bwThreshold : undefined,
          });
        }

        dpi = Math.floor(dpi * 0.78);
      }

      // Automatic color fallback: if the target still cannot be reached, try
      // grayscale and then black & white at the smallest resolution found.
      if (smallest) {
        const fallbackModes: ColorMode[] =
          pageColorMode === 'bw' ? [] : pageColorMode === 'gray' ? ['bw'] : ['gray', 'bw'];
        const fallbackDpi = smallest.dpi;
        for (const mode of fallbackModes) {
          for (const quality of [0.85, 0.7, 0.55, 0.45]) {
            abortIfNeeded(signal);
            onProgress?.({ kind: 'trying', dpi: fallbackDpi, quality, percent: 0.95 });
            const encoded = await rasterizeAll(
              doc,
              fallbackDpi,
              quality,
              mode,
              bwThreshold,
              (page, total) => {
                onProgress?.({ kind: 'rendering', page, total, percent: 0.95 });
              },
              signal,
            );
            if (!smallest || encoded.bytes.length < smallest.bytes.length) {
              smallest = { ...encoded, dpi: fallbackDpi, quality, colorMode: mode };
            }
            if (encoded.bytes.length <= targetBytes) {
              onProgress?.({ kind: 'targetReached', percent: 1 });
              return {
                bytes: encoded.bytes,
                blob: encoded.blob,
                mode: 'raster',
                dpi: fallbackDpi,
                quality,
                targetBytes,
                reachedTarget: true,
                originalBytes,
                colorMode: mode,
                threshold: mode === 'bw' ? bwThreshold : undefined,
              };
            }
            await nextFrame();
          }
        }
      }
    } else {
      const settings = LEVELS[(level ?? 'balanced') as Exclude<LevelId, 'light'>];
      onProgress?.({
        kind: 'level',
        level: (level ?? 'balanced') as Exclude<LevelId, 'light'>,
        dpi: settings.dpi,
        percent: 0.02,
      });
      const encoded = await rasterizeAll(
        doc,
        settings.dpi,
        settings.quality,
        pageColorMode,
        bwThreshold,
        (page, total) => {
          onProgress?.({
            kind: 'rendering',
            page,
            total,
            percent: Math.min(0.95, page / total),
          });
        },
        signal,
      );
      smallest = {
        ...encoded,
        dpi: settings.dpi,
        quality: settings.quality,
        colorMode: pageColorMode,
      };
    }

    // Never hand back something larger than what the user started with.
    const bestRaster = smallest;
    const candidates: Array<{
      bytes: Uint8Array;
      blob: Blob;
      mode: CompressionResult['mode'];
      dpi?: number;
      quality?: number;
      colorMode?: ColorMode;
    }> = [];
    if (losslessResult) candidates.push({ ...losslessResult, mode: 'lossless' });
    for (const attempt of textPreserving) {
      candidates.push({
        bytes: attempt.bytes,
        blob: attempt.blob,
        mode: 'recompressed',
        quality: attempt.quality,
        colorMode: pageColorMode === 'color' ? undefined : pageColorMode,
      });
    }
    if (bestRaster) {
      candidates.push({
        bytes: bestRaster.bytes,
        blob: bestRaster.blob,
        mode: 'raster',
        dpi: bestRaster.dpi,
        quality: bestRaster.quality,
        colorMode: bestRaster.colorMode === 'color' ? undefined : bestRaster.colorMode,
      });
    }
    candidates.push({
      bytes,
      blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      mode: 'none',
    });

    const best = candidates.reduce((a, b) => (b.bytes.length < a.bytes.length ? b : a));
    onProgress?.({ kind: 'done', percent: 1 });
    return {
      bytes: best.bytes,
      blob: best.blob,
      mode: best.mode,
      dpi: best.dpi,
      quality: best.quality,
      targetBytes,
      reachedTarget: targetBytes ? best.bytes.length <= targetBytes : undefined,
      originalBytes,
      textDetected: best.mode === 'recompressed' ? await detectText(doc, signal) : undefined,
      colorMode: best.colorMode,
      threshold: best.colorMode === 'bw' ? bwThreshold : undefined,
    };
  } finally {
    void task.destroy();
  }
}



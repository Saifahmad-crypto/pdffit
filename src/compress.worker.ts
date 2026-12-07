import { compressPdf } from './compressor';
import type { CompressRequest } from './compressor';

interface JobMessage {
  channel: 'pdffit';
  id: number;
  request: Omit<CompressRequest, 'onProgress' | 'signal'>;
}

const scope = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<JobMessage>) => void) | null;
};

let pdfPort: Worker | null = null;

async function ensurePdfPort() {
  if (pdfPort || typeof Worker === 'undefined') return;
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  // pdf.js cannot create its own worker inside a worker, so hand it one.
  pdfPort = new Worker(workerUrl, { type: 'module' });
  pdfjs.GlobalWorkerOptions.workerPort = pdfPort;
}

scope.onmessage = async (event) => {
  const message = event.data;
  if (!message || message.channel !== 'pdffit') return;
  const { id, request } = message;
  try {
    await ensurePdfPort();
    const result = await compressPdf({
      ...request,
      onProgress: (update) => scope.postMessage({ channel: 'pdffit', id, type: 'progress', update }),
    });
    // Transfer the result buffer instead of cloning it back to the main thread.
    const bytes = result.bytes;
    scope.postMessage(
      {
        channel: 'pdffit',
        id,
        type: 'done',
        result: {
          bytes,
          mode: result.mode,
          dpi: result.dpi,
          quality: result.quality,
          targetBytes: result.targetBytes,
          reachedTarget: result.reachedTarget,
          originalBytes: result.originalBytes,
          textDetected: result.textDetected,
          colorMode: result.colorMode,
          threshold: result.threshold,
        },
      },
      [bytes.buffer],
    );
  } catch (error) {
    scope.postMessage({
      channel: 'pdffit',
      id,
      type: 'error',
      name: (error as { name?: string })?.name ?? 'Error',
      code: (error as { code?: string })?.code,
      message: (error as Error)?.message ?? String(error),
    });
  }
};

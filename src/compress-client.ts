import type { CompressionResult, CompressRequest, ProgressUpdate } from './compressor';

export interface CompressionJob {
  promise: Promise<CompressionResult>;
  cancel: () => void;
}

interface WorkerMessage {
  channel?: string;
  type?: string;
  update?: ProgressUpdate;
  result?: Omit<CompressionResult, 'blob'>;
  message?: string;
  name?: string;
  code?: string;
}

function startWorkerJob(
  request: CompressRequest,
  onProgress: (update: ProgressUpdate) => void,
): CompressionJob {
  const worker = new Worker(new URL('./compress.worker.ts', import.meta.url), {
    type: 'module',
  });
  let settled = false;
  let rejectJob: ((reason?: unknown) => void) | null = null;

  // Functions and abort signals cannot be cloned, so only send plain data.
  const { onProgress: _ignoredProgress, signal: _ignoredSignal, ...plainRequest } = request;
  worker.postMessage({ channel: 'pdffit', id: 1, request: plainRequest });

  const promise = new Promise<CompressionResult>((resolve, reject) => {
    rejectJob = reject;
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.channel !== 'pdffit') return;
      if (message.type === 'progress' && message.update) {
        onProgress(message.update);
        return;
      }
      if (settled) return;
      settled = true;
      worker.terminate();
      if (message.type === 'done' && message.result) {
        const bytes =
          message.result.bytes instanceof Uint8Array
            ? message.result.bytes
            : new Uint8Array(message.result.bytes as ArrayLike<number>);
        resolve({
          ...message.result,
          bytes,
          blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        });
      } else {
        const error = new Error(message.message || 'Compression failed');
        error.name = message.name || 'Error';
        (error as { code?: string }).code = message.code;
        reject(error);
      }
    };
    worker.onerror = (event: ErrorEvent) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(event.message || 'The compression worker failed to start'));
    };
  });

  return {
    promise,
    cancel: () => {
      if (settled) return;
      settled = true;
      // Terminating the worker stops processing immediately.
      worker.terminate();
      rejectJob?.(new DOMException('Compression cancelled', 'AbortError'));
    },
  };
}

function startInlineJob(
  request: CompressRequest,
  onProgress: (update: ProgressUpdate) => void,
): CompressionJob {
  const controller = new AbortController();
  const promise = (async () => {
    const { compressPdf } = await import('./compressor');
    return compressPdf({ ...request, onProgress, signal: controller.signal });
  })();
  return { promise, cancel: () => controller.abort() };
}

export function runCompression(
  request: CompressRequest,
  onProgress: (update: ProgressUpdate) => void,
): CompressionJob {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    return startInlineJob(request, onProgress);
  }
  return startWorkerJob(request, onProgress);
}

import type { CompressionResult, CompressRequest, ProgressUpdate } from './compressor';

export interface CompressionJob {
  promise: Promise<CompressionResult>;
  cancel: () => void;
}

interface WorkerMessage {
  channel?: string;
  id?: number;
  type?: string;
  update?: ProgressUpdate;
  result?: Omit<CompressionResult, 'blob'>;
  message?: string;
  name?: string;
  code?: string;
}

interface ActiveJob {
  id: number;
  onProgress: (update: ProgressUpdate) => void;
  resolve: (result: CompressionResult) => void;
  reject: (reason?: unknown) => void;
}

let worker: Worker | null = null;
let activeJob: ActiveJob | null = null;
let nextId = 1;

function settleActive(): ActiveJob | null {
  const job = activeJob;
  activeJob = null;
  return job;
}

function recycleWorker(): void {
  worker?.terminate();
  worker = null;
}

function ensureWorker(): Worker {
  if (worker) return worker;

  const instance = new Worker(new URL('./compress.worker.ts', import.meta.url), {
    type: 'module',
  });

  instance.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    if (message.channel !== 'pdffit') return;
    if (!activeJob || message.id !== activeJob.id) return;

    if (message.type === 'progress' && message.update) {
      activeJob.onProgress(message.update);
      return;
    }

    const job = settleActive();
    if (!job) return;
    if (message.type === 'done' && message.result) {
      const bytes =
        message.result.bytes instanceof Uint8Array
          ? message.result.bytes
          : new Uint8Array(message.result.bytes as ArrayLike<number>);
      job.resolve({
        ...message.result,
        bytes,
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      });
    } else {
      const error = new Error(message.message || 'Compression failed');
      error.name = message.name || 'Error';
      (error as { code?: string }).code = message.code;
      job.reject(error);
    }
  };

  instance.onerror = (event: ErrorEvent) => {
    const job = settleActive();
    recycleWorker();
    job?.reject(new Error(event.message || 'The compression worker failed to start'));
  };

  instance.onmessageerror = () => {
    const job = settleActive();
    recycleWorker();
    job?.reject(new Error('The compression worker sent an unreadable message'));
  };

  worker = instance;
  return instance;
}

function startWorkerJob(
  request: CompressRequest,
  onProgress: (update: ProgressUpdate) => void,
): CompressionJob {
  const instance = ensureWorker();
  const id = nextId++;
  let cancelled = false;

  // Functions and abort signals cannot be cloned, so only send plain data.
  const { onProgress: _ignoredProgress, signal: _ignoredSignal, ...plainRequest } = request;

  const promise = new Promise<CompressionResult>((resolve, reject) => {
    activeJob = { id, onProgress, resolve, reject };

    try {
      // Reuse the existing worker and transfer the bytes instead of cloning
      // them. The caller re-reads the file if it needs the buffer again.
      instance.postMessage({ channel: 'pdffit', id, request: plainRequest }, [
        plainRequest.bytes.buffer as ArrayBuffer,
      ]);
    } catch (error) {
      activeJob = null;
      reject(error);
    }
  });

  return {
    promise,
    cancel: () => {
      if (cancelled || !activeJob || activeJob.id !== id) return;
      cancelled = true;
      const job = settleActive();
      // Terminating is the only reliable way to stop pdf.js mid-render. The
      // next job lazily creates a fresh worker.
      recycleWorker();
      job?.reject(new DOMException('Compression cancelled', 'AbortError'));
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

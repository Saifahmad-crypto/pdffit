import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

let pdfjsReady: Promise<typeof import('pdfjs-dist')> | null = null;
let workerReady: Promise<void> | null = null;

// Load pdf.js and its worker only when a document is actually previewed.
function ensurePdfjs(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfjsReady) {
    pdfjsReady = import('pdfjs-dist').then(async (pdfjs) => {
      workerReady ??= import('pdfjs-dist/build/pdf.worker.min.mjs?url').then((module) => {
        pdfjs.GlobalWorkerOptions.workerSrc = module.default;
      });
      await workerReady;
      return pdfjs;
    });
  }
  return pdfjsReady;
}

export function warmPdfjs(): void {
  void ensurePdfjs();
}

export type PreviewView = 'original' | 'compressed' | 'compare';

/**
 * Render one page of a PDF into a canvas. Used for thumbnails and the
 * before/after comparison, where a full preview instance would be overkill.
 */
export async function renderPdfPage(
  bytes: Uint8Array,
  canvas: HTMLCanvasElement,
  options: { page?: number; width?: number; password?: string } = {},
): Promise<boolean> {
  const pdfjs = await ensurePdfjs();
  const task = pdfjs.getDocument({ data: bytes.slice(), password: options.password });
  try {
    const doc = await task.promise;
    const pageNumber = Math.min(Math.max(1, options.page ?? 1), doc.numPages);
    const page = await doc.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const cssWidth = options.width ?? 900;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return false;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    page.cleanup();
    return true;
  } catch {
    return false;
  } finally {
    void task.destroy();
  }
}

interface PreviewElements {
  canvas: HTMLCanvasElement;
  compareCanvas?: HTMLCanvasElement;
  compareSplit?: HTMLElement;
  stage: HTMLElement;
  loading: HTMLElement;
  pageIndicator: HTMLElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
}

export interface PreviewLabels {
  rendering: string;
  failed: string;
}

export class Previewer {
  private elements: PreviewElements;
  private labels: PreviewLabels;
  private docs = new Map<PreviewView, { doc: PDFDocumentProxy; task: PDFDocumentLoadingTask }>();
  private active: PreviewView = 'original';
  private page = 1;
  private task: RenderTask | null = null;
  private token = 0;
  private resizeTimer: number | undefined;

  constructor(elements: PreviewElements, labels: PreviewLabels) {
    this.elements = elements;
    this.labels = labels;
    elements.prev.addEventListener('click', () => void this.go(-1));
    elements.next.addEventListener('click', () => void this.go(1));

    const observer = new ResizeObserver(() => {
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => void this.render(), 160);
    });
    observer.observe(elements.stage);
  }

  get hasDoc() {
    return this.docs.size > 0;
  }

  setLabels(labels: PreviewLabels) {
    this.labels = labels;
  }

  async load(view: PreviewView, bytes: Uint8Array, password?: string): Promise<number> {
    const pdfjs = await ensurePdfjs();
    const previous = this.docs.get(view);
    if (previous) {
      this.docs.delete(view);
      void previous.task.destroy();
    }
    const task = pdfjs.getDocument({ data: bytes.slice(), password });
    const doc = await task.promise;
    this.docs.set(view, { doc, task });
    if (view === this.active) {
      this.page = 1;
      await this.render();
    }
    return doc.numPages;
  }

  has(view: PreviewView) {
    return this.docs.has(view);
  }

  async inspectContent(): Promise<{ images: number; hasText: boolean; sampledPages: number } | null> {
    const doc = this.docs.get('original')?.doc;
    if (!doc) return null;
    const pdfjs = await ensurePdfjs();
    const sampleCount = Math.min(doc.numPages, 10);
    let images = 0;
    let hasText = false;
    const imageOps = new Set<number>([
      pdfjs.OPS.paintImageXObject,
      pdfjs.OPS.paintInlineImageXObject,
      pdfjs.OPS.paintImageMaskXObject,
    ]);
    for (let i = 1; i <= sampleCount; i++) {
      const page = await doc.getPage(i);
      const ops = await page.getOperatorList();
      for (const fn of ops.fnArray) {
        if (imageOps.has(fn)) images++;
      }
      if (!hasText) {
        const text = await page.getTextContent();
        hasText = text.items.some((item) => 'str' in item && item.str.trim().length > 0);
      }
      page.cleanup();
    }
    return { images, hasText, sampledPages: sampleCount };
  }

  async setView(view: PreviewView) {
    if (view === 'compare') {
      if (!this.docs.has('original') || !this.docs.has('compressed') || view === this.active) return;
    } else if (!this.docs.has(view) || view === this.active) {
      return;
    }
    this.active = view;
    this.page = 1;
    await this.render();
  }

  private activeDoc(): PDFDocumentProxy | undefined {
    const key = this.active === 'compare' ? 'compressed' : this.active;
    return this.docs.get(key)?.doc;
  }

  async go(delta: number) {
    const doc = this.activeDoc();
    if (!doc) return;
    const next = this.page + delta;
    if (next < 1 || next > doc.numPages) return;
    this.page = next;
    await this.render();
  }

  private updateNav() {
    const doc = this.activeDoc();
    const total = doc?.numPages ?? 1;
    this.elements.pageIndicator.textContent = `${this.page} / ${total}`;
    this.elements.prev.disabled = !doc || this.page <= 1;
    this.elements.next.disabled = !doc || this.page >= total;
  }

  private async renderPageToCanvas(
    doc: PDFDocumentProxy,
    pageNum: number,
    canvas: HTMLCanvasElement,
    token: number,
  ): Promise<boolean> {
    const page = await doc.getPage(pageNum);
    if (token !== this.token) return false;

    const base = page.getViewport({ scale: 1 });
    const available = Math.max(220, this.elements.stage.clientWidth - 48);
    const scale = available / base.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: scale * dpr });

    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
    canvas.style.height = `${Math.round(viewport.height / dpr)}px`;

    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return false;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    this.task = page.render({ canvas, canvasContext: context, viewport });
    await this.task.promise;
    page.cleanup();
    return token === this.token;
  }

  async render() {
    const doc = this.activeDoc();
    if (!doc) return;

    const token = ++this.token;
    this.task?.cancel();
    this.elements.loading.textContent = this.labels.rendering;
    this.elements.loading.classList.remove('hidden');
    this.elements.stage.classList.add('is-loading');
    this.elements.stage.setAttribute('aria-busy', 'true');
    const isCompare =
      this.active === 'compare' &&
      this.docs.has('original') &&
      this.docs.has('compressed') &&
      !!this.elements.compareCanvas &&
      !!this.elements.compareSplit;
    this.elements.compareSplit?.classList.toggle('hidden', !isCompare);

    try {
      const ok = await this.renderPageToCanvas(doc, this.page, this.elements.canvas, token);
      if (!ok) return;
      if (isCompare) {
        const origDoc = this.docs.get('original')!.doc;
        const origPage = Math.min(this.page, origDoc.numPages);
        const okOrig = await this.renderPageToCanvas(
          origDoc,
          origPage,
          this.elements.compareCanvas!,
          token,
        );
        if (!okOrig) return;
      }
      if (token === this.token) {
        this.elements.loading.classList.add('hidden');
        this.elements.stage.classList.remove('is-loading');
        this.elements.stage.setAttribute('aria-busy', 'false');
        this.updateNav();
      }
    } catch (error) {
      const name = (error as { name?: string })?.name;
      if (name !== 'RenderingCancelledException' && token === this.token) {
        this.elements.loading.textContent = this.labels.failed;
        this.elements.stage.classList.remove('is-loading');
        this.elements.stage.setAttribute('aria-busy', 'false');
      }
    }
  }

  destroy() {
    this.task?.cancel();
    for (const entry of this.docs.values()) void entry.task.destroy();
    this.docs.clear();
    this.token++;
    this.elements.stage.classList.remove('is-loading');
    this.elements.stage.setAttribute('aria-busy', 'false');
    this.elements.loading.classList.add('hidden');
    this.elements.compareSplit?.classList.add('hidden');
  }
}

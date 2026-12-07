import {
  $,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  getPdfjs,
  hideToolError,
  loadPdf,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupChapters() {
  const state = setupSinglePdf('chapters');
  const fallbackInput = $<HTMLInputElement>('chapters-pages');
  let zipBlob: Blob | null = null;

  $('chapters-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('chapters-error');
      resetToolResult('chapters');
      setStatus('chapters-status', 'Reading bookmarks & structure…');
      try {
        const [pdfjs, { PDFDocument }, JSZip] = await Promise.all([
          getPdfjs(),
          getPdfLib(),
          import('jszip').then((m) => m.default),
        ]);

        const proxy = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        const totalPages = proxy.numPages;
        const outline = await proxy.getOutline().catch(() => null);

        const chapters: Array<{ title: string; start: number; end: number }> = [];
        if (outline && outline.length > 0) {
          const starts: Array<{ title: string; pageIdx: number }> = [];
          for (const item of outline) {
            let dest = item.dest;
            if (typeof dest === 'string') {
              dest = await proxy.getDestination(dest).catch(() => null);
            }
            if (Array.isArray(dest) && dest[0]) {
              const idx = await proxy.getPageIndex(dest[0] as Parameters<typeof proxy.getPageIndex>[0]).catch(() => -1);
              if (idx >= 0) {
                starts.push({ title: item.title || `Chapter ${starts.length + 1}`, pageIdx: idx });
              }
            }
          }
          starts.sort((a, b) => a.pageIdx - b.pageIdx);
          for (let i = 0; i < starts.length; i++) {
            const start = starts[i].pageIdx;
            const nextStart = i + 1 < starts.length ? starts[i + 1].pageIdx - 1 : totalPages - 1;
            if (nextStart >= start) {
              chapters.push({ title: starts[i].title, start, end: nextStart });
            }
          }
        }
        await proxy.cleanup();

        let usedBookmarks = true;
        if (!chapters.length) {
          usedBookmarks = false;
          const chunk = Math.max(1, Number(fallbackInput.value) || 5);
          for (let start = 0; start < totalPages; start += chunk) {
            const end = Math.min(totalPages - 1, start + chunk - 1);
            chapters.push({
              title: `part-${chapters.length + 1}-pages-${start + 1}-${end + 1}`,
              start,
              end,
            });
          }
        }

        const src = await loadPdf(state.bytes);
        const zip = new JSZip();
        const used = new Set<string>();

        for (let i = 0; i < chapters.length; i++) {
          setStatus('chapters-status', `Building chapter ${i + 1}/${chapters.length}…`);
          const ch = chapters[i];
          const out = await PDFDocument.create();
          const indices: number[] = [];
          for (let p = ch.start; p <= ch.end; p++) indices.push(p);
          const copied = await out.copyPages(src, indices);
          copied.forEach((p) => out.addPage(p));
          const bytes = await out.save();
          const slug =
            ch.title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 48) || `chapter-${i + 1}`;
          let fname = `${String(i + 1).padStart(2, '0')}-${slug}.pdf`;
          while (used.has(fname)) fname = `${i + 1}-${fname}`;
          used.add(fname);
          zip.file(fname, bytes);
        }

        zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        $('chapters-result-info').textContent = `${chapters.length} chapters (${usedBookmarks ? 'from bookmarks' : 'fixed page chunks'}) · ${formatBytes(zipBlob.size)}`;
        $('chapters-result').classList.remove('hidden');
      } catch {
        showToolError('chapters-error', 'Could not split chapters from this PDF.');
      } finally {
        setStatus('chapters-status', '');
      }
    })();
  });

  $('chapters-download').addEventListener('click', () => {
    if (zipBlob) downloadBlob(zipBlob, `${baseName(state.file?.name ?? 'book')}-chapters.zip`);
  });
}

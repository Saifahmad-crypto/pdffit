import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

interface TocEntry {
  title: string;
  page: number;
}

export function setupToc() {
  const entriesEl = $<HTMLTextAreaElement>('toc-entries');
  const titleEl = $<HTMLInputElement>('toc-title');
  const insertPageCheck = $<HTMLInputElement>('toc-insert-page');
  let output: Uint8Array | null = null;

  const state = setupSinglePdf('toc', {
    onLoad: (s) => {
      if (!entriesEl.value.trim()) {
        const lines: string[] = [];
        const step = s.pages > 10 ? Math.ceil(s.pages / 6) : 1;
        for (let p = 1; p <= s.pages; p += step) {
          lines.push(`Section ${lines.length + 1} | ${p}`);
        }
        entriesEl.value = lines.join('\n');
      }
    },
  });

  const parseEntries = (maxPage: number): TocEntry[] => {
    const out: TocEntry[] = [];
    for (const raw of entriesEl.value.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const parts = line.split('|');
      const title = (parts[0] ?? '').trim();
      const pageNum = parseInt((parts[1] ?? '1').trim(), 10);
      if (!title || Number.isNaN(pageNum)) continue;
      out.push({ title, page: Math.max(1, Math.min(pageNum, maxPage)) });
    }
    return out;
  };

  $('toc-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('toc-error');
      resetToolResult('toc');
      setStatus('toc-status', 'Generating Table of Contents & Bookmarks…');
      try {
        const { PDFArray, PDFHexString, PDFName, PDFNumber, StandardFonts, rgb } = await getPdfLib();
        const doc = await loadPdf(state.bytes);
        const origCount = doc.getPageCount();
        const entries = parseEntries(origCount);
        if (entries.length === 0) {
          showToolError('toc-error', 'Enter at least one entry in "Title | Page" format.');
          return;
        }

        const insertTocPage = insertPageCheck.checked;
        if (insertTocPage) {
          const firstSize = doc.getPage(0).getSize();
          const tocPage = doc.insertPage(0, [firstSize.width, firstSize.height]);
          const bold = await doc.embedFont(StandardFonts.HelveticaBold);
          const regular = await doc.embedFont(StandardFonts.Helvetica);
          const heading = titleEl.value.trim() || 'Table of Contents';

          tocPage.drawText(heading, {
            x: 56,
            y: firstSize.height - 72,
            size: 22,
            font: bold,
            color: rgb(0.08, 0.09, 0.12),
          });
          tocPage.drawLine({
            start: { x: 56, y: firstSize.height - 84 },
            end: { x: firstSize.width - 56, y: firstSize.height - 84 },
            thickness: 1,
            color: rgb(0.84, 0.86, 0.9),
          });

          const annots = doc.context.obj([]);
          let y = firstSize.height - 116;
          for (const entry of entries) {
            if (y < 56) break;
            const targetIndex = entry.page; // shifted by +1 because TOC page is at index 0
            const displayPage = entry.page + 1;
            const pageLabel = String(displayPage);
            const labelW = regular.widthOfTextAtSize(pageLabel, 12);

            tocPage.drawText(entry.title.slice(0, 72), {
              x: 56,
              y,
              size: 12,
              font: regular,
              color: rgb(0.12, 0.24, 0.56),
            });
            tocPage.drawText(pageLabel, {
              x: firstSize.width - 56 - labelW,
              y,
              size: 12,
              font: bold,
              color: rgb(0.25, 0.28, 0.35),
            });

            const targetRef = doc.getPage(Math.min(targetIndex, doc.getPageCount() - 1)).ref;
            const linkAnnot = doc.context.obj({
              Type: 'Annot',
              Subtype: 'Link',
              Rect: [52, y - 4, firstSize.width - 52, y + 14],
              Border: [0, 0, 0],
              A: {
                Type: 'Action',
                S: 'GoTo',
                D: [targetRef, PDFName.of('Fit')],
              },
            });
            annots.push(doc.context.register(linkAnnot));
            y -= 24;
          }
          tocPage.node.set(PDFName.of('Annots'), annots);
        }

        // Write PDF Outlines (sidebar bookmarks)
        const outlinesDict = doc.context.obj({
          Type: 'Outlines',
          Count: entries.length,
        });
        const outlinesRef = doc.context.register(outlinesDict);

        const itemRefs = entries.map((entry) => {
          const pageIdx = insertTocPage ? entry.page : entry.page - 1;
          const targetRef = doc.getPage(Math.max(0, Math.min(pageIdx, doc.getPageCount() - 1))).ref;
          const destArr = PDFArray.withContext(doc.context);
          destArr.push(targetRef);
          destArr.push(PDFName.of('Fit'));
          const item = doc.context.obj({
            Title: PDFHexString.fromText(entry.title),
            Parent: outlinesRef,
            Dest: destArr,
          });
          return { ref: doc.context.register(item), dict: item };
        });

        for (let i = 0; i < itemRefs.length; i++) {
          if (i > 0) itemRefs[i].dict.set(PDFName.of('Prev'), itemRefs[i - 1].ref);
          if (i < itemRefs.length - 1) itemRefs[i].dict.set(PDFName.of('Next'), itemRefs[i + 1].ref);
        }
        outlinesDict.set(PDFName.of('First'), itemRefs[0].ref);
        outlinesDict.set(PDFName.of('Last'), itemRefs[itemRefs.length - 1].ref);
        outlinesDict.set(PDFName.of('Count'), PDFNumber.of(itemRefs.length));
        doc.catalog.set(PDFName.of('Outlines'), outlinesRef);
        doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));

        output = new Uint8Array(await doc.save());
        $('toc-result-info').textContent = `Added ${entries.length} bookmark${entries.length === 1 ? '' : 's'}${insertTocPage ? ' + TOC page' : ''} · ${formatBytes(output.length)}`;
        $('toc-result').classList.remove('hidden');
        attachToolChain(
          $('toc-result'),
          [{ id: 'compress', label: 'Compress PDF' }],
          () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-toc.pdf` } : null),
        );
      } catch {
        showToolError('toc-error', 'Could not update bookmarks for this PDF. It may be encrypted or damaged.');
      } finally {
        setStatus('toc-status', '');
      }
    })();
  });

  $('toc-download').addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-toc.pdf`);
  });
}

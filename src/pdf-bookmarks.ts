import './site';

const fileEl = document.getElementById('bm-file') as HTMLInputElement;
const listEl = document.getElementById('bm-list') as HTMLTextAreaElement;
const statusEl = document.getElementById('bm-status') as HTMLElement;
const dlBtn = document.getElementById('bm-dl') as HTMLButtonElement;

let pdfFile: File | null = null;

fileEl.addEventListener('change', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  pdfFile = f;
  dlBtn.disabled = false;
  statusEl.textContent = `Loaded ${f.name}. Edit bookmarks and click Save.`;
});

dlBtn.addEventListener('click', async () => {
  if (!pdfFile) return;
  const { PDFDocument, PDFName, PDFString, PDFArray } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.load(await pdfFile.arrayBuffer());
  const pages = doc.getPages();
  const entries = listEl.value
    .split(/\r?\n/)
    .map((l) => l.split('|').map((s) => s.trim()))
    .filter(([title, p]) => title && Number(p) >= 1 && Number(p) <= pages.length);

  if (!entries.length) {
    statusEl.textContent = 'No valid bookmarks found (use Title | PageNumber).';
    return;
  }

  const ctx = doc.context;
  const outlineRef = ctx.nextRef();
  const itemRefs = entries.map(() => ctx.nextRef());

  entries.forEach(([title, pStr], i) => {
    const pageRef = pages[Number(pStr) - 1].ref;
    const dest = PDFArray.withContext(ctx);
    dest.push(pageRef);
    dest.push(PDFName.of('Fit'));
    const dict = ctx.obj({
      Title: PDFString.of(title),
      Parent: outlineRef,
      Dest: dest,
      ...(i > 0 ? { Prev: itemRefs[i - 1] } : {}),
      ...(i < itemRefs.length - 1 ? { Next: itemRefs[i + 1] } : {}),
    });
    ctx.assign(itemRefs[i], dict);
  });

  ctx.assign(
    outlineRef,
    ctx.obj({
      Type: PDFName.of('Outlines'),
      First: itemRefs[0],
      Last: itemRefs[itemRefs.length - 1],
      Count: itemRefs.length,
    })
  );
  doc.catalog.set(PDFName.of('Outlines'), outlineRef);

  const bytes = await doc.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' }));
  a.download = `${pdfFile.name.replace(/\.pdf$/i, '')}-bookmarked.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);
  statusEl.textContent = `Added ${entries.length} bookmark(s) and downloaded PDF.`;
});

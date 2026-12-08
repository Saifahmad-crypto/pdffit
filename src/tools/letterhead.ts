import {
  $,
  attachToolChain,
  downloadBlob,
  formatBytes,
  getPdfLib,
  hideToolError,
  loadPdf,
  pdfBlob,
  runBusy,
  setStatus,
  setupDrop,
  showToolError,
  validatePdfFile,
} from './shared';

export function setupLetterhead() {
  const docDrop = $('lh-doc-drop');
  const bgDrop = $('lh-bg-drop');
  const docInput = $<HTMLInputElement>('lh-doc');
  const bgInput = $<HTMLInputElement>('lh-bg');
  const docName = $('lh-doc-name');
  const bgName = $('lh-bg-name');
  const layerSelect = $<HTMLSelectElement>('lh-layer');
  const btn = $<HTMLButtonElement>('lh-btn');
  const resultEl = $('lh-result');
  const resultInfo = $('lh-result-info');
  const downloadBtn = $<HTMLButtonElement>('lh-download');
  let docFile: File | null = null;
  let bgFile: File | null = null;
  let output: Uint8Array | null = null;

  const updateBtn = () => {
    btn.disabled = !(docFile && bgFile);
  };
  setupDrop(docDrop, docInput, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('lh-error', invalid);
      return;
    }
    hideToolError('lh-error');
    docFile = file;
    docName.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });
  setupDrop(bgDrop, bgInput, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('lh-error', invalid);
      return;
    }
    hideToolError('lh-error');
    bgFile = file;
    bgName.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });

  btn.addEventListener('click', () => {
    void runBusy('lh-btn', async () => {
      if (!docFile || !bgFile) return;
      hideToolError('lh-error');
      resultEl.classList.add('hidden');
      setStatus('lh-status', 'Applying letterhead…');
      try {
        const [{ PDFDocument }, docBytes, bgBytes] = await Promise.all([
          getPdfLib(),
          docFile.arrayBuffer().then((b) => new Uint8Array(b)),
          bgFile.arrayBuffer().then((b) => new Uint8Array(b)),
        ]);
        const srcDoc = await loadPdf(docBytes);
        const bgDoc = await loadPdf(bgBytes);
        const out = await PDFDocument.create();
        const [bgTemplate] = await out.embedPages([bgDoc.getPage(0)]);
        const docPages = await out.embedPages(srcDoc.getPages());
        const onTop = layerSelect.value === 'top';

        for (const docPage of docPages) {
          const page = out.addPage([docPage.width, docPage.height]);
          if (onTop) {
            page.drawPage(docPage, { x: 0, y: 0, width: docPage.width, height: docPage.height });
            page.drawPage(bgTemplate, { x: 0, y: 0, width: docPage.width, height: docPage.height });
          } else {
            page.drawPage(bgTemplate, { x: 0, y: 0, width: docPage.width, height: docPage.height });
            page.drawPage(docPage, { x: 0, y: 0, width: docPage.width, height: docPage.height });
          }
        }

        output = new Uint8Array(await out.save());
        resultInfo.textContent = `${docPages.length} page${docPages.length === 1 ? '' : 's'} · ${formatBytes(output.length)}`;
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [
            { id: 'compress', label: 'Compress PDF' },
            { id: 'protect', label: 'Protect' },
          ],
          () => (output ? { bytes: output, name: 'pdffit-letterhead.pdf' } : null),
        );
      } catch {
        showToolError('lh-error', 'Could not overlay letterhead. Ensure both files are valid unencrypted PDFs.');
      } finally {
        setStatus('lh-status', '');
        updateBtn();
      }
    });
  });

  downloadBtn.addEventListener('click', () => {
    if (output) downloadBlob(pdfBlob(output), 'pdffit-letterhead.pdf');
  });
}

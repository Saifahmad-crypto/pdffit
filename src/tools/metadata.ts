import {
  $,
  attachToolChain,
  baseName,
  downloadBlob,
  formatBytes,
  hideToolError,
  loadPdf,
  pdfBlob,
  resetToolResult,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupMetadata() {
  const titleInput = $<HTMLInputElement>('meta-title');
  const authorInput = $<HTMLInputElement>('meta-author');
  const subjectInput = $<HTMLInputElement>('meta-subject');
  const creatorInput = $<HTMLInputElement>('meta-creator');
  const fieldsBox = $('meta-fields');
  const stripBtn = $<HTMLButtonElement>('meta-strip-btn');
  let output: Uint8Array | null = null;

  const state = setupSinglePdf('meta', {
    onLoad: (loaded) => {
      void (async () => {
        if (!loaded.bytes) return;
        try {
          const doc = await loadPdf(loaded.bytes);
          titleInput.value = doc.getTitle() ?? '';
          authorInput.value = doc.getAuthor() ?? '';
          subjectInput.value = doc.getSubject() ?? '';
          creatorInput.value = doc.getCreator() ?? '';
          fieldsBox.classList.remove('hidden');
          stripBtn.disabled = false;
        } catch {
          // Leave fields editable even if metadata parsing fails.
        }
      })();
    },
  });

  async function saveMetadata(stripAll: boolean) {
    if (!state.bytes) return;
    hideToolError('meta-error');
    resetToolResult('meta');
    setStatus('meta-status', stripAll ? 'Cleaning…' : 'Saving…');
    try {
      const doc = await loadPdf(state.bytes);
      if (stripAll) {
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('');
        titleInput.value = '';
        authorInput.value = '';
        subjectInput.value = '';
        creatorInput.value = '';
      } else {
        doc.setTitle(titleInput.value.trim());
        doc.setAuthor(authorInput.value.trim());
        doc.setSubject(subjectInput.value.trim());
        doc.setCreator(creatorInput.value.trim());
      }
      output = await doc.save();
      const resultEl = $('meta-result');
      $('meta-result-info').textContent = `${formatBytes(output.length)} · ${stripAll ? 'Metadata stripped' : 'Metadata updated'}`;
      resultEl.classList.remove('hidden');
      attachToolChain(
        resultEl,
        [
          { id: 'compress', label: 'Compress PDF' },
          { id: 'protect', label: 'Protect' },
        ],
        () => (output ? { bytes: output, name: `${baseName(state.file?.name ?? 'document')}-clean.pdf` } : null),
      );
    } catch {
      showToolError('meta-error', 'Could not update metadata for this PDF.');
    } finally {
      setStatus('meta-status', '');
    }
  }

  $('meta-btn').addEventListener('click', () => void saveMetadata(false));
  stripBtn.addEventListener('click', () => void saveMetadata(true));
  $('meta-download').addEventListener('click', () => {
    if (output) {
      downloadBlob(pdfBlob(output), `${baseName(state.file?.name ?? 'document')}-clean.pdf`);
    }
  });
}

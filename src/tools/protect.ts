import { $, attachToolChain, createZipBlob, formatBytes, hideToolError, resetToolResult, runBusy, setStatus, getPdfLib, showToolError, downloadBlob, pdfBlob, baseName, setupSinglePdf } from './shared';

export function setupProtect() {
const protectState = setupSinglePdf('protect');
{
  let output: Uint8Array | null = null;
  let zipOutput: Blob | null = null;
  $('protect-btn').addEventListener('click', () => {
    void runBusy('protect-btn', async () => {
      if (!protectState.bytes) return;
      hideToolError('protect-error');
      resetToolResult('protect');
      output = null;
      zipOutput = null;
      const password = $<HTMLInputElement>('protect-password').value;
      const owner = $<HTMLInputElement>('protect-owner').value;
      if (!password) {
        showToolError('protect-error', 'Enter a password first.');
        return;
      }
      setStatus('protect-status', 'Encrypting…');
      try {
        const { PDFDocument: SecurePDFDocument } = await getPdfLib();
        if (protectState.files.length > 1) {
          const entries: Array<{ name: string; bytes: Uint8Array }> = [];
          for (let i = 0; i < protectState.files.length; i++) {
            const f = protectState.files[i];
            setStatus('protect-status', `Encrypting ${i + 1}/${protectState.files.length}…`);
            const doc = await SecurePDFDocument.load(new Uint8Array(await f.arrayBuffer()));
            doc.encrypt({ userPassword: password, ownerPassword: owner || password, algorithm: 'AES-256' });
            entries.push({ name: `${baseName(f.name)}-protected.pdf`, bytes: await doc.save() });
          }
          zipOutput = await createZipBlob(entries);
          $('protect-result-info').textContent = `${entries.length} PDFs · ${formatBytes(zipOutput.size)} ZIP · AES-256`;
          $('protect-result').classList.remove('hidden');
          return;
        }
        const doc = await SecurePDFDocument.load(protectState.bytes);
        doc.encrypt({
          userPassword: password,
          ownerPassword: owner || password,
          algorithm: 'AES-256',
        });
        output = await doc.save();
        $('protect-result-info').textContent = `${formatBytes(output.length)} · AES-256`;
        const resultEl = $('protect-result');
        resultEl.classList.remove('hidden');
        attachToolChain(
          resultEl,
          [{ id: 'unlock', label: 'Unlock PDF' }],
          () => (output ? { bytes: output, name: `${baseName(protectState.file?.name ?? 'document')}-protected.pdf` } : null),
        );
      } catch {
        showToolError('protect-error', 'Could not encrypt this PDF. It may already be protected.');
      } finally {
        setStatus('protect-status', '');
      }
    });
  });
  $('protect-download').addEventListener('click', () => {
    if (zipOutput) downloadBlob(zipOutput, 'pdffit-protected-batch.zip');
    else if (output) downloadBlob(pdfBlob(output), `${baseName(protectState.file?.name ?? 'document')}-protected.pdf`);
  });
}
}

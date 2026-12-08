import {
  $,
  downloadBlob,
  formatBytes,
  getPdfjs,
  hideToolError,
  runBusy,
  setStatus,
  setupDrop,
  showToolError,
  validatePdfFile,
} from './shared';

async function extractLines(file: File): Promise<string[]> {
  const pdfjs = await getPdfjs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const lines: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let curY: number | null = null;
    let buf: string[] = [];
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = item.transform[5];
      if (curY !== null && Math.abs(y - curY) > 4) {
        const line = buf.join(' ').replace(/\s+/g, ' ').trim();
        if (line) lines.push(line);
        buf = [];
      }
      curY = y;
      if (item.str.trim()) buf.push(item.str.trim());
    }
    if (buf.length > 0) {
      const line = buf.join(' ').replace(/\s+/g, ' ').trim();
      if (line) lines.push(line);
    }
  }
  await doc.cleanup();
  return lines;
}

type DiffOp = { type: 'same' | 'add' | 'del'; text: string };

function diffLines(a: string[], b: string[]): DiffOp[] {
  const m = a.length;
  const n = b.length;
  // Cap DP size for huge documents to keep UI instant
  if (m * n > 250000) {
    const bSet = new Set(b);
    const aSet = new Set(a);
    const ops: DiffOp[] = [];
    for (const line of a) ops.push({ type: bSet.has(line) ? 'same' : 'del', text: line });
    for (const line of b) if (!aSet.has(line)) ops.push({ type: 'add', text: line });
    return ops;
  }

  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: a[i] });
      i++;
    } else {
      ops.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < m) ops.push({ type: 'del', text: a[i++] });
  while (j < n) ops.push({ type: 'add', text: b[j++] });
  return ops;
}

export function setupTextDiff() {
  const dropA = $('textdiff-a-drop');
  const dropB = $('textdiff-b-drop');
  const inputA = $<HTMLInputElement>('textdiff-a');
  const inputB = $<HTMLInputElement>('textdiff-b');
  const nameA = $('textdiff-a-name');
  const nameB = $('textdiff-b-name');
  const btn = $<HTMLButtonElement>('textdiff-btn');
  const outputEl = $('textdiff-output');
  const resultEl = $('textdiff-result');
  const resultInfo = $('textdiff-result-info');
  const downloadBtn = $<HTMLButtonElement>('textdiff-download');
  let fileA: File | null = null;
  let fileB: File | null = null;
  let reportText = '';

  const updateBtn = () => {
    btn.disabled = !(fileA && fileB);
  };
  setupDrop(dropA, inputA, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('textdiff-error', invalid);
      return;
    }
    hideToolError('textdiff-error');
    fileA = file;
    nameA.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });
  setupDrop(dropB, inputB, (files) => {
    const file = files[0];
    const invalid = validatePdfFile(file);
    if (invalid) {
      showToolError('textdiff-error', invalid);
      return;
    }
    hideToolError('textdiff-error');
    fileB = file;
    nameB.textContent = `${file.name} (${formatBytes(file.size)})`;
    updateBtn();
  });

  btn.addEventListener('click', () => {
    void runBusy('textdiff-btn', async () => {
      if (!fileA || !fileB) return;
      hideToolError('textdiff-error');
      resultEl.classList.add('hidden');
      outputEl.classList.add('hidden');
      setStatus('textdiff-status', 'Comparing PDF text…');
      try {
        const [linesA, linesB] = await Promise.all([extractLines(fileA), extractLines(fileB)]);
        const ops = diffLines(linesA, linesB);
        let added = 0;
        let removed = 0;
        let same = 0;
        outputEl.innerHTML = '';
        const reportLines: string[] = [];

        for (const op of ops) {
          const row = document.createElement('div');
          row.style.padding = '2px 8px';
          row.style.fontFamily = 'monospace';
          row.style.fontSize = '12px';
          row.style.whiteSpace = 'pre-wrap';
          if (op.type === 'add') {
            added++;
            row.style.background = 'rgba(34, 197, 94, 0.16)';
            row.textContent = `+ ${op.text}`;
            reportLines.push(`+ ${op.text}`);
          } else if (op.type === 'del') {
            removed++;
            row.style.background = 'rgba(239, 68, 68, 0.16)';
            row.textContent = `- ${op.text}`;
            reportLines.push(`- ${op.text}`);
          } else {
            same++;
            row.style.opacity = '0.75';
            row.textContent = `  ${op.text}`;
            reportLines.push(`  ${op.text}`);
          }
          outputEl.appendChild(row);
        }

        reportText = reportLines.join('\n');
        outputEl.classList.remove('hidden');
        resultInfo.textContent = `${added} added · ${removed} removed · ${same} unchanged`;
        resultEl.classList.remove('hidden');
      } catch {
        showToolError('textdiff-error', 'Could not compare text from these PDFs. They may be encrypted or scanned.');
      } finally {
        setStatus('textdiff-status', '');
      }
    });
  });

  downloadBtn.addEventListener('click', () => {
    if (reportText) {
      downloadBlob(new Blob([reportText], { type: 'text/plain;charset=utf-8' }), 'pdf-text-diff.txt');
    }
  });
}

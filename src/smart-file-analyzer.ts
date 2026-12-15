import './site';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const fileInput = document.getElementById('sfa-file') as HTMLInputElement;
const statusEl = document.getElementById('sfa-status') as HTMLElement;
const resultEl = document.getElementById('sfa-result') as HTMLElement;
const warnEl = document.getElementById('sfa-warn') as HTMLElement;
const outEl = document.getElementById('sfa-out') as HTMLElement;
const dlBtn = document.getElementById('sfa-dl') as HTMLButtonElement;
const printBtn = document.getElementById('sfa-print') as HTMLButtonElement;
const waBtn = document.getElementById('sfa-wa') as HTMLButtonElement;

let reportText = '';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectMagic(bytes: Uint8Array): string {
  const h = Array.from(bytes.slice(0, 12)).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (h.startsWith('25504446')) return 'PDF';
  if (h.startsWith('89504e470d0a1a0a')) return 'PNG';
  if (h.startsWith('ffd8ff')) return 'JPEG';
  if (h.startsWith('52494646') && h.slice(16, 24) === '57454250') return 'WEBP';
  if (h.startsWith('47494638')) return 'GIF';
  if (h.startsWith('504b0304')) return 'ZIP / Office OpenXML';
  return 'Unknown / Binary';
}

function isStandardPageSize(wPt: number, hPt: number): boolean {
  const min = Math.min(wPt, hPt);
  const max = Math.max(wPt, hPt);
  const presets = [
    [595, 842], // A4
    [612, 792], // Letter
    [612, 1008], // Legal
    [420, 595], // A5
    [842, 1191], // A3
  ];
  return presets.some(([pw, ph]) => Math.abs(min - pw) <= 12 && Math.abs(max - ph) <= 12);
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  statusEl.textContent = 'Analyzing file locally...';
  resultEl.classList.add('hidden');
  warnEl.classList.add('hidden');

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const magic = detectMagic(bytes);
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '(none)';
  const warnings: string[] = [];

  if (file.size > 25 * 1024 * 1024) {
    warnings.push('File exceeds 25 MB — too large for standard email attachments.');
  } else if (file.size > 10 * 1024 * 1024) {
    warnings.push('File exceeds 10 MB — may be rejected by strict web portals.');
  }

  const lines: string[] = [
    `File Name: ${file.name}`,
    `Size: ${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`,
    `Declared MIME: ${file.type || '(none)'}`,
    `Extension: .${ext}`,
    `Detected Format: ${magic}`,
  ];

  if (magic === 'PDF' || ext === 'pdf') {
    let locked = false;
    try {
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      lines.push(`Password Protected: No`);
      lines.push(`Page Count: ${pdf.numPages}`);

      let totalImages = 0;
      let unusualSize = false;
      const dimSet = new Set<string>();

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const w = Math.round(vp.width);
        const h = Math.round(vp.height);
        dimSet.add(`${w} × ${h} pt`);
        if (!isStandardPageSize(w, h)) unusualSize = true;

        const ops = await page.getOperatorList();
        for (const fn of ops.fnArray) {
          if (fn === pdfjsLib.OPS.paintImageXObject || fn === pdfjsLib.OPS.paintInlineImageXObject) {
            totalImages++;
          }
        }
      }

      lines.push(`Page Dimensions: ${Array.from(dimSet).slice(0, 4).join(', ')}${dimSet.size > 4 ? ' (+more)' : ''}`);
      lines.push(`Embedded Images: ${totalImages}`);
      if (unusualSize) {
        warnings.push('Unusual page dimensions detected (not standard A4/Letter/Legal/A3/A5).');
      }
    } catch (err: unknown) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : '';
      if (name === 'PasswordException') {
        locked = true;
        lines.push(`Password Protected: Yes (Encrypted)`);
        warnings.push('PDF is password-protected. Many portals reject encrypted PDFs.');
      } else {
        lines.push(`PDF Parse Note: Could not fully parse PDF structure.`);
      }
    }
    if (!locked && magic !== 'PDF') {
      warnings.push('File has .pdf extension but magic bytes do not match PDF.');
    }
  } else if (magic === 'PNG' || magic === 'JPEG' || magic === 'WEBP' || magic === 'GIF') {
    const url = URL.createObjectURL(file);
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = url;
      });
      lines.push(`Image Dimensions: ${dims.w} × ${dims.h} px`);
      if (dims.w > 5000 || dims.h > 5000) {
        warnings.push('Very high resolution (>5000px) — consider resizing for faster uploads.');
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  reportText = lines.join('\n') + (warnings.length ? `\n\nWarnings:\n- ${warnings.join('\n- ')}` : '\n\nCompatibility: No issues detected.');
  outEl.textContent = reportText;

  if (warnings.length) {
    warnEl.textContent = warnings.join(' ');
    warnEl.classList.remove('hidden');
  }

  statusEl.textContent = 'Analysis complete (100% local).';
  resultEl.classList.remove('hidden');
});

dlBtn.addEventListener('click', () => {
  const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'smart-file-analysis.txt';
  a.click();
  URL.revokeObjectURL(a.href);
});

printBtn.addEventListener('click', () => window.print());

waBtn.addEventListener('click', async () => {
  const text = `${reportText}\nAnalyzed with PDFFit — https://pdffit.vercel.app/smart-file-analyzer`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Smart File Analysis', text, url: 'https://pdffit.vercel.app/smart-file-analyzer' });
      return;
    } catch { /* fallback */ }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
});

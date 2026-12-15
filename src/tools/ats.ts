import {
  $,
  getPdfjs,
  hideToolError,
  setStatus,
  setupSinglePdf,
  showToolError,
} from './shared';

export function setupAts() {
  const state = setupSinglePdf('ats');
  const reportEl = $('ats-report');

  $('ats-btn').addEventListener('click', () => {
    void (async () => {
      if (!state.bytes) return;
      hideToolError('ats-error');
      reportEl.classList.add('hidden');
      setStatus('ats-status', 'Running ATS readability checks…');
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: state.bytes.slice() }).promise;
        let fullText = '';
        const fonts = new Set<string>();

        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          for (const it of content.items) {
            if ('str' in it) fullText += ` ${it.str}`;
            if ('fontName' in it && it.fontName) fonts.add(it.fontName);
          }
        }
        await doc.cleanup();

        const clean = fullText.replace(/\s+/g, ' ').trim();
        const words = clean ? clean.split(/\s+/).length : 0;
        const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(clean);
        const hasPhone = /(?:\+\d{1,3}[\s.-]?\(?\d{2,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5}|\(\d{3,5}\)[\s.-]?\d{3,5}[\s.-]?\d{3,5}|\b\d{3,5}[-.]\d{3,4}[-.]\d{4}\b|\b\d{5}\s\d{5}\b)/.test(clean);
        const hasSections = /(experience|education|skills|projects|summary)/i.test(clean);
        const hasImpact = /(?:\d+%|\b(?:built|led|managed|developed|designed|improved|reduced|increased|achieved|launched)\b)/i.test(clean);

        let score = 0;
        if (words >= 80) score += 35;
        else if (words > 0) score += 15;
        if (hasEmail) score += 15;
        if (hasPhone) score += 15;
        if (hasSections) score += 15;
        if (hasImpact) score += 10;
        if (doc.numPages <= 2) score += 10;

        const checks = [
          `ATS Score: ${score}/100 (${score >= 80 ? 'Strong' : score >= 50 ? 'Needs Minor Fixes' : 'Poor / Likely Scanned'})`,
          `Selectable Text: ${words > 0 ? `Yes (${words} words extracted)` : 'No selectable text detected (scanned image PDF — run OCR first)'}`,
          `Email Detected: ${hasEmail ? 'Yes' : 'Not detected'}`,
          `Phone Number Detected: ${hasPhone ? 'Yes' : 'Not detected'}`,
          `Standard Headings Found: ${hasSections ? 'Yes (Experience/Education/Skills)' : 'Missing standard section keywords'}`,
          `Action Verbs / Metrics: ${hasImpact ? 'Yes' : 'Add measurable results (%, numbers, action verbs)'}`,
          `Page Count & Fonts: ${doc.numPages} page(s), ${fonts.size} embedded font(s)`,
        ];

        reportEl.innerHTML = '';
        for (const line of checks) {
          const p = document.createElement('div');
          p.style.padding = '4px 0';
          p.style.fontSize = '13.5px';
          p.textContent = line;
          reportEl.appendChild(p);
        }
        reportEl.classList.remove('hidden');
      } catch {
        showToolError('ats-error', 'Could not analyze this PDF for ATS readability.');
      } finally {
        setStatus('ats-status', '');
      }
    })();
  });
}

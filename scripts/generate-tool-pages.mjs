import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PAGES = [
  {
    slug: 'compress-pdf',
    tool: 'compress',
    embed: './?embed=1',
    title: 'Compress PDF Online Free to Exact Size — PDFFit',
    h1: 'Compress PDF to an exact target size.',
    desc: 'Reduce PDF file size in your browser to 100 KB, 200 KB, 500 KB, 1 MB or any custom limit. 100% private — no uploads, no accounts.',
  },
  {
    slug: 'merge-pdf',
    tool: 'merge',
    embed: './tools.html#merge',
    title: 'Merge PDFs Online Free — Combine PDF Files | PDFFit',
    h1: 'Merge PDF files in seconds.',
    desc: 'Combine multiple PDFs into one document, reorder pages, and download locally. Your files never leave your browser.',
  },
  {
    slug: 'split-pdf',
    tool: 'split',
    embed: './tools.html#split',
    title: 'Split PDF Online Free — Extract Pages or Divide | PDFFit',
    h1: 'Split a PDF by page range.',
    desc: 'Separate PDF pages into individual files or extract specific ranges in your browser with zero uploads.',
  },
  {
    slug: 'image-to-pdf',
    tool: 'img2pdf',
    embed: './tools.html#img2pdf',
    title: 'Images to PDF Converter Free — Scanner Filters | PDFFit',
    h1: 'Convert JPG & PNG images to PDF.',
    desc: 'Turn photos and scans into a clean PDF with Docs, Super, Enhance, B&W, Grey, and Invert filters right in your browser.',
  },
  {
    slug: 'pdf-to-image',
    tool: 'pdf2img',
    embed: './tools.html#pdf2img',
    title: 'PDF to JPG & PNG Converter Free — PDFFit',
    h1: 'Export PDF pages as JPG or PNG.',
    desc: 'Convert every page of a PDF to high-resolution JPG or PNG images locally in your browser. Download individually or as a ZIP.',
  },
  {
    slug: 'edit-pdf',
    tool: 'edit',
    embed: './tools.html#edit',
    title: 'Edit PDF Online Free — Add Text, Highlight & Redact | PDFFit',
    h1: 'Edit PDFs right in your browser.',
    desc: 'Add text, yellow highlights, or black redaction boxes to any PDF page privately without uploading a single byte.',
  },
  {
    slug: 'sign-pdf',
    tool: 'sign',
    embed: './tools.html#sign',
    title: 'Sign PDF Online Free — Draw or Upload Signature | PDFFit',
    h1: 'Sign PDFs without uploading.',
    desc: 'Draw your signature or upload a transparent PNG and place it onto any PDF page locally in your browser.',
  },
  {
    slug: 'watermark-pdf',
    tool: 'watermark',
    embed: './tools.html#watermark',
    title: 'Add Watermark to PDF Online Free — PDFFit',
    h1: 'Stamp a custom watermark on every page.',
    desc: 'Add CONFIDENTIAL, DRAFT, or custom text watermarks with adjustable font size, opacity, and angle in your browser.',
  },
  {
    slug: 'unlock-pdf',
    tool: 'unlock',
    embed: './tools.html#unlock',
    title: 'Unlock PDF Online Free — Remove PDF Password | PDFFit',
    h1: 'Unlock password-protected PDFs locally.',
    desc: 'Decrypt a PDF with its password and save an unlocked copy entirely on your device. Neither your file nor password is uploaded.',
  },
  {
    slug: 'protect-pdf',
    tool: 'protect',
    embed: './tools.html#protect',
    title: 'Protect PDF with Password Free — AES-256 Encryption | PDFFit',
    h1: 'Lock a PDF with AES-256 encryption.',
    desc: 'Password-protect sensitive PDF documents directly in your browser without sending them to any server.',
  },
  {
    slug: 'ocr-pdf',
    tool: 'ocr',
    embed: './tools.html#ocr',
    title: 'OCR PDF Online Free — Scanned PDF to Text | PDFFit',
    h1: 'Extract text from scanned PDFs.',
    desc: 'Run OCR on scanned PDFs and images directly in your browser without uploading documents.',
  },
  {
    slug: 'rotate-pdf',
    tool: 'rotate',
    embed: './tools.html#rotate',
    title: 'Rotate PDF Pages Online Free — 90°, 180°, 270° | PDFFit',
    h1: 'Rotate PDF pages permanently.',
    desc: 'Turn all pages or specific page ranges by 90, 180, or 270 degrees locally in your browser.',
  },
  {
    slug: 'pdf-to-text',
    tool: 'pdf2text',
    embed: './tools.html#pdf2text',
    title: 'PDF to Text Converter Free — Extract Text | PDFFit',
    h1: 'Extract text from any PDF.',
    desc: 'Pull selectable text from every page of your PDF and copy or download as .txt locally.',
  },
  {
    slug: 'compare-pdf',
    tool: 'comparepdfs',
    embed: './tools.html#comparepdfs',
    title: 'Compare Two PDFs Online Free — Side by Side | PDFFit',
    h1: 'Compare two PDF files side-by-side.',
    desc: 'Inspect two PDFs page by page and spot visual differences privately in your browser.',
  },
  {
    slug: 'text-to-pdf',
    tool: 'text2pdf',
    embed: './tools.html#text2pdf',
    title: 'Text & Markdown to PDF Converter Free — PDFFit',
    h1: 'Convert Text or Markdown to PDF.',
    desc: 'Paste text or Markdown (or upload a .txt / .md file) and export a clean A4 or Letter PDF.',
  },
  {
    slug: 'flatten-pdf',
    tool: 'flatten',
    embed: './tools.html#flatten',
    title: 'Flatten PDF Online Free — Lock Forms & Annotations | PDFFit',
    h1: 'Flatten PDF forms and annotations.',
    desc: 'Lock interactive form fields and visual layers so your PDF cannot be edited after sharing.',
  },
  {
    slug: 'metadata-cleaner',
    tool: 'meta',
    embed: './tools.html#meta',
    title: 'PDF Metadata Viewer & Cleaner Free — PDFFit',
    h1: 'Inspect or strip hidden PDF metadata.',
    desc: 'View, edit, or remove Author, Title, Subject, and Creator metadata from PDFs locally.',
  },
];

function renderPage(p) {
  const faqItems = [
    {
      q: `Is ${p.h1.replace(/\.$/, '')} really private?`,
      a: 'Yes. Everything runs locally in your browser. Your PDFs and passwords are never uploaded to any server.',
    },
    {
      q: 'Is there a file size limit or daily cap?',
      a: 'There is no daily limit, watermark, or account required. Standard PDFs up to 100 MB run smoothly in modern browsers.',
    },
    {
      q: 'Does it work on mobile phones and tablets?',
      a: 'Yes. PDFFit is responsive and works on Chrome, Safari, Firefox, and Edge across desktop, tablet, and mobile.',
    },
  ];
  const faqSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  });

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${p.desc}" />
    <meta name="theme-color" content="#fafafa" />
    <link rel="canonical" href="https://pdffit.vercel.app/${p.slug}" />
    <script type="application/ld+json">${faqSchema}</script>
    <script>
      (function () {
        try {
          var theme = localStorage.getItem('pdffit-theme');
          if (!theme) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
          document.documentElement.dataset.theme = theme;
          var lang = localStorage.getItem('pdffit-lang');
          if (lang) {
            document.documentElement.lang = lang;
            document.documentElement.dir = (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr';
          }
        } catch (error) {
          document.documentElement.dataset.theme = 'light';
        }
      })();
    </script>
    <title>${p.title}</title>
    <link rel="icon" type="image/png" href="./favicon-96x96.png" sizes="96x96" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg?v=3" />
    <link rel="shortcut icon" href="./favicon.ico?v=3" />
    <link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png?v=3" />
    <link rel="manifest" href="./site.webmanifest" />
  </head>
  <body data-page="tools">
    <div class="site">
      <header class="site-header">
        <a class="brand" href="./" aria-label="PDFFit home" data-i18n-attr="aria-label:nav.brand">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <text x="16" y="14.6" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" letter-spacing="-0.6" fill="currentColor">PDF</text>
              <text x="16" y="26" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" letter-spacing="-0.6" fill="currentColor">Fit</text>
            </svg>
          </span>
          <span class="brand-text">PDFFit</span>
        </a>
        <nav class="site-nav" aria-label="Main navigation" data-i18n-attr="aria-label:nav.label">
          <a class="nav-link" href="./" data-i18n="nav.home">Home</a>
          <a class="nav-link active" href="./tools.html#${p.tool}" data-i18n="nav.tools">Tools</a>
          <a class="nav-link" href="./about.html" data-i18n="nav.about">About</a>
          <a class="nav-link" href="./privacy.html" data-i18n="nav.privacy">Privacy</a>
          <a class="nav-link" href="./faq.html" data-i18n="nav.faq">FAQ</a>
        </nav>
        <div class="header-right">
          <span class="privacy-badge">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4.5 7V5.5a3.5 3.5 0 1 1 7 0V7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
              <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" stroke-width="1.4" />
            </svg>
            <span data-i18n="privacy.badge">Files never leave your device</span>
          </span>
          <button class="header-btn theme-toggle" id="theme-toggle" type="button" aria-label="Switch to dark mode">
            <svg class="icon-moon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1Z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <svg class="icon-sun" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.4" />
              <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main>
        <section class="page tools-page">
          <p class="eyebrow"><span class="dot"></span> <span>100% browser-side · No uploads</span></p>
          <h1 class="page-title">${p.h1}</h1>
          <p class="tools-lede">${p.desc}</p>
          <iframe class="compress-embed" src="${p.embed}" title="${p.title}" loading="eager"></iframe>
          <div class="page-actions" style="margin-top: 20px;">
            <a class="btn ghost" href="./tools.html#${p.tool}">Open in full workspace</a>
            <a class="btn ghost" href="./">Back to PDFFit Home</a>
          </div>
          <div class="prose" style="margin-top: 32px;">
            <h2>How it works</h2>
            <ol class="steps">
              <li><strong>Add your file</strong> <span>Drop your PDF or select it from your device.</span></li>
              <li><strong>Adjust options</strong> <span>Pick your settings and preview everything locally.</span></li>
              <li><strong>Download</strong> <span>Save the result instantly with zero server uploads.</span></li>
            </ol>
            <h2>Frequently asked</h2>
            <div class="faq-list">
              <details class="faq-item"><summary>${faqItems[0].q}</summary><p>${faqItems[0].a}</p></details>
              <details class="faq-item"><summary>${faqItems[1].q}</summary><p>${faqItems[1].a}</p></details>
              <details class="faq-item"><summary>${faqItems[2].q}</summary><p>${faqItems[2].a}</p></details>
            </div>
          </div>
        </section>
      </main>

      <footer class="site-footer">
        <span>PDFFit</span>
        <span class="footer-sep" aria-hidden="true">·</span>
        <span data-i18n="footer.tagline">Runs entirely in your browser</span>
        <span class="footer-spacer"></span>
        <span class="mono" data-i18n="footer.mono">no uploads / no accounts</span>
      </footer>
    </div>
    <script type="module" src="/src/site.ts"></script>
  </body>
</html>
`;
}

for (const p of PAGES) {
  fs.writeFileSync(path.join(root, `${p.slug}.html`), renderPage(p));
}

const sitemapUrls = [
  'https://pdffit.vercel.app/',
  'https://pdffit.vercel.app/tools',
  ...PAGES.map((p) => `https://pdffit.vercel.app/${p.slug}`),
  'https://pdffit.vercel.app/about',
  'https://pdffit.vercel.app/faq',
  'https://pdffit.vercel.app/privacy',
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (url, i) => `  <url>
    <loc>${url}</loc>
    <changefreq>${i === 0 ? 'weekly' : 'monthly'}</changefreq>
    <priority>${i === 0 ? '1.0' : i <= PAGES.length + 1 ? '0.8' : '0.6'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), sitemap);
console.log(`Generated ${PAGES.length} SEO tool pages and updated public/sitemap.xml`);

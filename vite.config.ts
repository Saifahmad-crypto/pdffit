import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/**
 * Inlines small shared HTML partials so the header lives in one file while
 * every page still ships fully static markup (good for first paint and SEO).
 */
function htmlPartials() {
  const headerPath = fileURLToPath(new URL('partials/header.html', import.meta.url));
  return {
    name: 'pdffit-html-partials',
    transformIndexHtml(html: string) {
      if (!html.includes('<!-- include:header -->')) return html;
      return html.replace('<!-- include:header -->', readFileSync(headerPath, 'utf8'));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [htmlPartials()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: page('index.html'),
        about: page('about.html'),
        privacy: page('privacy.html'),
        faq: page('faq.html'),
        tools: page('tools.html'),
        compressPdf: page('compress-pdf.html'),
        mergePdf: page('merge-pdf.html'),
        splitPdf: page('split-pdf.html'),
        imageToPdf: page('image-to-pdf.html'),
        pdfToImage: page('pdf-to-image.html'),
        editPdf: page('edit-pdf.html'),
        signPdf: page('sign-pdf.html'),
        watermarkPdf: page('watermark-pdf.html'),
        unlockPdf: page('unlock-pdf.html'),
        protectPdf: page('protect-pdf.html'),
        ocrPdf: page('ocr-pdf.html'),
        rotatePdf: page('rotate-pdf.html'),
        pdfToText: page('pdf-to-text.html'),
        comparePdf: page('compare-pdf.html'),
        textToPdf: page('text-to-pdf.html'),
        flattenPdf: page('flatten-pdf.html'),
        metadataCleaner: page('metadata-cleaner.html'),
      },
    },
  },
});

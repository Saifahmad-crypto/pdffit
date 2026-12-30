import { defineConfig, type Plugin } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const rootDir = fileURLToPath(new URL('.', import.meta.url));

/**
 * Resolves extensionless URLs (e.g. /merge-pdf -> /merge-pdf.html) in Vite dev
 * and preview servers so local navigation matches Vercel's cleanUrls: true.
 */
function cleanUrlsMiddleware(): Plugin {
  const rewrite = (baseDir: string) => (req: { url?: string }, _res: unknown, next: () => void) => {
    if (req.url) {
      const [pathname, search = ''] = req.url.split('?');
      if (pathname !== '/' && !path.extname(pathname)) {
        const candidate = path.join(baseDir, `${pathname.replace(/^\/+/, '')}.html`);
        if (existsSync(candidate)) {
          req.url = `${pathname}.html${search ? `?${search}` : ''}`;
        }
      }
    }
    next();
  };

  return {
    name: 'pdffit-clean-urls',
    configureServer(server) {
      server.middlewares.use(rewrite(rootDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite(path.join(rootDir, 'dist')));
    },
  };
}

/**
 * Inlines small shared HTML partials so the header lives in one file while
 * every page still ships fully static markup (good for first paint and SEO).
 */
function htmlPartials() {
  const headerPath = fileURLToPath(new URL('partials/header.html', import.meta.url));
  const footerPath = fileURLToPath(new URL('partials/footer.html', import.meta.url));
  return {
    name: 'pdffit-html-partials',
    transformIndexHtml(html: string) {
      let out = html;
      if (out.includes('<!-- include:header -->')) {
        out = out.replace('<!-- include:header -->', readFileSync(headerPath, 'utf8'));
      }
      if (out.includes('<!-- include:footer -->')) {
        out = out.replace('<!-- include:footer -->', readFileSync(footerPath, 'utf8'));
      }
      return out;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [htmlPartials(), cleanUrlsMiddleware()],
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
        allTools: page('all-tools.html'),
        compressPdf: page('compress-pdf.html'),
        mergePdf: page('merge-pdf.html'),
        splitPdf: page('split-pdf.html'),
        pageManager: page('page-manager.html'),
        imageToPdf: page('image-to-pdf.html'),
        pdfToImage: page('pdf-to-image.html'),
        imageCompressor: page('image-compressor.html'),
        imageEditor: page('image-editor.html'),
        rotatePdf: page('rotate-pdf.html'),
        extractPdfPages: page('extract-pdf-pages.html'),
        headerFooterPdf: page('header-footer-pdf.html'),
        cropPdf: page('crop-pdf.html'),
        nupPdf: page('nup-pdf.html'),
        pdfToText: page('pdf-to-text.html'),
        pdfToLongImage: page('pdf-to-long-image.html'),
        ocrPdf: page('ocr-pdf.html'),
        protectPdf: page('protect-pdf.html'),
        unlockPdf: page('unlock-pdf.html'),
        watermarkPdf: page('watermark-pdf.html'),
        signPdf: page('sign-pdf.html'),
        editPdf: page('edit-pdf.html'),
        comparePdf: page('compare-pdf.html'),
        textToPdf: page('text-to-pdf.html'),
        flattenPdf: page('flatten-pdf.html'),
        repairPdf: page('repair-pdf.html'),
        idCardPdf: page('id-card-pdf.html'),
        passportPhotoSheet: page('passport-photo-sheet.html'),
        qrPdf: page('qr-pdf.html'),
        inspectPdf: page('inspect-pdf.html'),
        removeBlankPages: page('remove-blank-pages.html'),
        bookletPdf: page('booklet-pdf.html'),
        darkModePdf: page('dark-mode-pdf.html'),
        invoicePdf: page('invoice-pdf.html'),
        pdfToCsv: page('pdf-to-csv.html'),
        certificateMaker: page('certificate-maker.html'),
        chapterSplitter: page('chapter-splitter.html'),
        letterheadPdf: page('letterhead-pdf.html'),
        mirrorPdf: page('mirror-pdf.html'),
        redactPdf: page('redact-pdf.html'),
        scanEnhancerPdf: page('scan-enhancer-pdf.html'),
        grayscalePdf: page('grayscale-pdf.html'),
        studyMarginPdf: page('study-margin-pdf.html'),
        rubberStampPdf: page('rubber-stamp-pdf.html'),
        tocPdf: page('toc-pdf.html'),
        photoCollagePdf: page('photo-collage-pdf.html'),
        pdfToMarkdown: page('pdf-to-markdown.html'),
        pdfTextDiff: page('pdf-text-diff.html'),
        signatureBgRemover: page('signature-bg-remover.html'),
        posterTilePdf: page('poster-tile-pdf.html'),
        pdfWordCounter: page('pdf-word-counter.html'),
        htmlToPdf: page('html-to-pdf.html'),
        duplexInterleavePdf: page('duplex-interleave-pdf.html'),
        standardizePageSizePdf: page('standardize-page-size-pdf.html'),
        batesNumberingPdf: page('bates-numbering-pdf.html'),
        pdfLinkExtractor: page('pdf-link-extractor.html'),
        pdfFormFiller: page('pdf-form-filler.html'),
        atsResumeCheck: page('ats-resume-check.html'),
        batchImageConverter: page('batch-image-converter.html'),
        extractPdfImages: page('extract-pdf-images.html'),
        csvToPdf: page('csv-to-pdf.html'),
        reversePdf: page('reverse-pdf.html'),
        pdfToJson: page('pdf-to-json.html'),
        pdfPageBorder: page('pdf-page-border.html'),
        sepiaReaderPdf: page('sepia-reader-pdf.html'),
        listenPdf: page('listen-pdf.html'),
        highlightPdf: page('highlight-pdf.html'),
        pdfCoverPage: page('pdf-cover-page.html'),
        batchPdfCounter: page('batch-pdf-counter.html'),
        batchPdfRenamer: page('batch-pdf-renamer.html'),
        pdfCropMarks: page('pdf-crop-marks.html'),
        hiIdCardPdf: page('hi-id-card-pdf.html'),
        hiPassportPhotoSheet: page('hi-passport-photo-sheet.html'),
        hiRedactPdf: page('hi-redact-pdf.html'),
        terms: page('terms.html'),
        contact: page('contact.html'),
        notFound: page('404.html'),
        serverError: page('500.html'),
        metadataCleaner: page('metadata-cleaner.html'),
        examPresets: page('exam-presets.html'),
        sscPhotoResizer: page('ssc-photo-resizer.html'),
        upscPhotoResizer: page('upsc-photo-resizer.html'),
        neetPhotoResizer: page('neet-photo-resizer.html'),
        jeePhotoResizer: page('jee-photo-resizer.html'),
        cuetPhotoResizer: page('cuet-photo-resizer.html'),
        gatePhotoResizer: page('gate-photo-resizer.html'),
        addPageNumbers: page('add-page-numbers.html'),
        metadataEditor: page('metadata-editor.html'),
        imageDpiChecker: page('image-dpi-checker.html'),
        fileTypeChecker: page('file-type-checker.html'),
        smartFileAnalyzer: page('smart-file-analyzer.html'),
        zipCreator: page('zip-creator.html'),
        zipExtractor: page('zip-extractor.html'),
        pdfToZipImages: page('pdf-to-zip-images.html'),
        resumeBuilder: page('resume-builder.html'),
        portalRejectionChecker: page('portal-rejection-checker.html'),
        whiteBgPhoto: page('white-bg-photo.html'),
        svgConverter: page('svg-converter.html'),
        wordConverter: page('word-converter.html'),
        excelConverter: page('excel-converter.html'),
        bulkWorkspace: page('bulk-workspace.html'),
        signaturePad: page('signature-pad.html'),
        imageDiff: page('image-diff.html'),
        cgpaCalculator: page('cgpa-calculator.html'),
        admitCardCropper: page('admit-card-cropper.html'),
        selfAttested: page('self-attested.html'),
        photoDop: page('photo-dop.html'),
        pdfToEpub: page('pdf-to-epub.html'),
        splitBySize: page('split-by-size.html'),
        pdfBookmarks: page('pdf-bookmarks.html'),
        pdfPageLabels: page('pdf-page-labels.html'),
        flattenAntiCopy: page('flatten-anti-copy.html'),
        colorPalette: page('color-palette.html'),
        faviconGenerator: page('favicon-generator.html'),
        aspectCropper: page('aspect-cropper.html'),
        imageBlur: page('image-blur.html'),
        exifViewer: page('exif-viewer.html'),
        jsonFormatter: page('json-formatter.html'),
        base64Tool: page('base64-tool.html'),
        hashGenerator: page('hash-generator.html'),
        textCounter: page('text-counter.html'),
        regexTester: page('regex-tester.html'),
        scratchpad: page('scratchpad.html'),
        unitConverter: page('unit-converter.html'),
        textDiff: page('text-diff.html'),
        qrScanner: page('qr-scanner.html'),
        ageCalculator: page('age-calculator.html'),
        passwordGenerator: page('password-generator.html'),
        pdfPageSizes: page('pdf-page-sizes.html'),
        imageWatermark: page('image-watermark.html'),
        barcodeGenerator: page('barcode-generator.html'),
        tableToCsv: page('table-to-csv.html'),
        hi: page('hi.html'),
        hiCompressPdf: page('hi-compress-pdf.html'),
        hiMergePdf: page('hi-merge-pdf.html'),
        hiImageCompressor: page('hi-image-compressor.html'),
        hiExamPresets: page('hi-exam-presets.html'),
        hiSplitPdf: page('hi-split-pdf.html'),
        hiOcrPdf: page('hi-ocr-pdf.html'),
        hiUnlockPdf: page('hi-unlock-pdf.html'),
      },
    },
  },
});

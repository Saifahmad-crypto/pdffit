# PDFFit

Make any PDF fit. PDFFit is a browser-side PDF compressor that can target an exact file size (100 KB, 200 KB, 500 KB, 1 MB, or a custom limit), preview the result, and report honestly what changed.

No uploads, no accounts, no server: the file is read, re-rendered and rebuilt entirely in the browser.

## Features

- Drag-and-drop or browse upload (PDF, up to 100 MB)
- Batch mode: select or drop several PDFs, watch per-file status and progress, download each result or all of them as a ZIP (processed sequentially to keep the browser responsive)
- Stage-based compression status ("Reading file", "Estimating size from sample pages", "Trying 110 DPI / quality 70%", "Rendering page 3/12", "Final check") with a percentage and a Cancel button that terminates the Web Worker immediately and returns to the start screen
- PDF, Image, Student & Developer workspace (**95+ local tools**): Merge, Duplex Interleave, Batch Rename, Split & Split by Size, Chapters, Page Manager, Add Page Numbers, Page Labeler, Bookmark Editor, Rotate/Mirror/Reverse, Crop & Uniform Page Size, Print Layout, Scan Enhancer / Grayscale / Dark Mode / Sepia Reader, Stamp / Watermark / QR / Letterhead / Borders, Sign / Signature Pad / Signature BG Remover, Annotate / Form Filler / Keyword Highlighter, Permanent Redact / Flatten Anti-Copy / Metadata Viewer & Editor, Compare Visual, Text & Image Diff, PDF to Image / PDF to ZIP Images / PDF to EPUB / Long Image / Embedded Asset Extractor, Images & Collage to PDF, Batch Image Converter, Bulk File Workspace, SVG / Word / Excel Converters, White Background & Straighten Photo, Color Palette Extractor, Favicon Generator, Aspect Ratio Cropper, Blur/Pixelate Image, Photo EXIF & GPS Viewer, Exam Presets, Portal Rejection Checker, Exam Photo DOP, Self-Attested Stamp, Admit Card Cropper, CGPA Calculator, Resume Builder, Smart File Analyzer, File Type & Image DPI Checkers, ZIP Creator & Extractor, JSON Formatter, Base64 Encoder, Hash Generator, Word Counter, Regex Tester, Local Scratchpad, OCR, Audio TTS, Invoices & Bulk Certificates, and ATS Resume Check.
- Exact target sizes plus four compression levels (Light, Balanced, Strong, Extreme)
- Real compression, not placeholder results:
  - **Light / lossless pass** cleans document structure and metadata while keeping text selectable.
  - **Raster pass** re-renders pages at a chosen resolution and re-encodes them as JPEG, then rebuilds a fresh PDF.
  - **Smart target search** estimates sizes on a few sample pages, then runs a full encode only for the final candidate (or reports the smallest achievable result).
- **Text-preserving first**: for target-size compression, embedded JPEG images are recompressed and unused data removed before any page is flattened. Pages are only rasterized when the target still cannot be reached, and the result panel says whether text stayed selectable.
- Before/after size comparison and percentage saved
- Preview of both the original and compressed PDF with page navigation
- Downloads named `<original-name>-compressed.pdf`, or `<original-name>-<target>.pdf` when a target size was used, with special characters sanitized (the same names are used inside ZIP downloads)
- Password-protected PDFs prompt for the password and are decrypted in the browser with pdf.js; corrupt, non-PDF and oversized files show clear messages instead of failing silently
- Honest quality reporting: effective DPI, JPEG quality, and an explicit notice when text stops being selectable
- When a target can't be reached: the smallest size achieved, the settings used, next-step suggestions (larger target, stronger level, grayscale) and a one-click download of the smallest version
- Optional grayscale or black & white conversion (with an adjustable threshold) during compression, used automatically by the target search when it helps
- Never returns a file larger than the original
- Multi-page site (compressor, About, Privacy, FAQ) with shared navigation
- Eight UI languages (English, Hindi, Spanish, French, German, Portuguese, Arabic with RTL, Chinese) with automatic detection and a header switcher
- Dark mode, keyboard shortcuts, skeleton loading, and on-page SEO with Open Graph tags, structured data, robots.txt and a sitemap
- Performance-minded loading: English ships in the core bundle, other languages are fetched on selection, heavy PDF libraries load only when a tool needs them, and one compression worker is reused between jobs

## How it works

1. The PDF is parsed with [pdf.js](https://mozilla.github.io/pdf.js/).
2. A lossless pass re-saves the document with [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib) using object streams and stripped metadata.
3. If a target size is set and the lossless result is not enough, a text-preserving pass recompresses embedded JPEG images (and removes metadata) without touching page content, text or fonts.
4. Only if the target still cannot be reached are pages rendered to canvas at a candidate DPI, encoded as JPEG, and embedded into a new PDF.
5. The target search estimates output size from the first, middle and last pages, binary-searches JPEG quality at each DPI, then runs one full-document encode for the chosen candidate. If the target still cannot be met, DPI is reduced and the search repeats.
6. The smallest candidate is chosen, and the UI reports the actual size, settings and quality trade-offs. When a target is impossible it suggests the next larger target size.

Everything runs locally. Files are never uploaded. The app itself is loaded from the web, and the optional OCR tool downloads its language model on first use; the compressor and every other tool work without any document ever leaving the browser.

## Development

```bash
npm install
npm run dev      # start Vite
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

### Verification scripts

These are development utilities and need a local Chrome install plus `playwright-core`:

```bash
npm run fixture        # generate sample/batch PDFs, noise.png and small-text.pdf
npm run test:i18n      # check every language has the same keys
npm run test:e2e       # upload, compress to 200 KB, verify download and preview
npm run test:tools     # merge, split, page manager, image tools
npm run test:new-tools # rotate, crop, N-up, text export, encryption, undo/redo
npm run test:creator   # creator section, links and structured data
npm run test:regression # multi-page search, worker reuse, cancel, honest quality
npm run test:a11y      # axe WCAG A/AA checks (light, dark, desktop, mobile)
npm run test:perf      # initial bundle size and lazy worker loading
npm run screens        # capture UI screenshots into test-fixtures/screens/
```

Set `CHROME_PATH` if Chrome is not in the default Windows location.

CI runs the i18n check and production build, plus every browser test on Ubuntu with Chrome, on each push and pull request. Hashed assets are served with immutable caching and the site sends standard security headers.

## Project structure

```
index.html           Compressor page with SEO content
about.html           About page
privacy.html         Privacy page
faq.html             FAQ page
tools.html           All PDF tools (merge, split, pages, images, protect, OCR…)
vercel.json          Deployment config (clean URLs)
src/site.ts          Shared bootstrap: theme, language switcher, page title
src/i18n.ts          Translation helpers, language detection and lazy loading
src/i18n/            Per-language dictionaries (English is bundled eagerly)
src/main.ts          Compressor UI state, upload flow, compression orchestration
src/tools.ts         Tools page bootstrap: tabs, hash routing and clipboard paste
src/tools/           Per-tool modules plus shared upload/download helpers
src/compress-client.ts  Reused Web Worker client with transferable buffers
src/compress.worker.ts  Off-main-thread compression worker
src/compressor.ts    Lossless pass, rasterization and PDF orchestration
src/target-search.ts Pure DPI/quality search used by the raster compressor
src/preview.ts       pdf.js preview with page navigation
src/styles.css       Design system and responsive layout
public/              Icons, OG image, manifest, service worker, robots.txt, sitemap.xml
scripts/             Fixture generation, i18n/perf checks and browser verification
```

## Limitations

- Raster compression flattens text, links and form fields into page images. The UI says so before you download.
- The PDF tools (merge, split, page manager) need an unlocked PDF; the compressor can unlock password-protected files with the password prompt.
- Some targets are physically unreachable at readable quality; PDFFit reports the smallest result honestly instead of pretending.
- Very large or very complex documents can take a while because candidate sizes are still verified with real renders. Sample-page estimation keeps this to a few passes instead of dozens.
- Large files on low-memory devices may be slow; the UI warns when a file is unusually big for the available device memory.

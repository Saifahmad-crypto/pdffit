# PDFFit

Make any PDF fit. PDFFit is a browser-side PDF compressor that can target an exact file size (100 KB, 200 KB, 500 KB, 1 MB, or a custom limit), preview the result, and report honestly what changed.

No uploads, no accounts, no server: the file is read, re-rendered and rebuilt entirely in the browser.

## Features

- Drag-and-drop or browse upload (PDF, up to 100 MB)
- Batch mode: select or drop several PDFs, watch per-file status and progress, download each result or all of them as a ZIP (processed sequentially to keep the browser responsive)
- Stage-based compression status ("Reading file", "Trying 110 DPI / quality 70%", "Rendering page 3/12", "Final check") with a percentage and a Cancel button that terminates the Web Worker immediately and returns to the start screen
- PDF tools page: merge PDFs with drag-to-reorder, split by page ranges or every N pages, a page manager with thumbnails, drag reordering, rotation, page deletion and an advanced mode for per-page compression levels with a live size estimate, JPG/PNG images to PDF (A4 or fit-to-image, margins, optional compression of the result), PDF pages exported as JPG/PNG at a chosen DPI, and an image compressor for JPG/PNG/WebP that binary-searches quality and dimensions until a target size fits (with batch support, previews and ZIP download)
- Exact target sizes plus four compression levels (Light, Balanced, Strong, Extreme)
- Real compression, not placeholder results:
  - **Light / lossless pass** cleans document structure and metadata while keeping text selectable.
  - **Raster pass** re-renders pages at a chosen resolution and re-encodes them as JPEG, then rebuilds a fresh PDF.
  - **Smart target search** measures actual output size and iterates resolution and quality until the file fits (or reports the smallest achievable result).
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

## How it works

1. The PDF is parsed with [pdf.js](https://mozilla.github.io/pdf.js/).
2. A lossless pass re-saves the document with [pdf-lib](https://pdf-lib.js.org/) using object streams and stripped metadata.
3. If a target size is set and the lossless result is not enough, a text-preserving pass recompresses embedded JPEG images (and removes metadata) without touching page content, text or fonts.
4. Only if the target still cannot be reached are pages rendered to canvas at a candidate DPI, encoded as JPEG, and embedded into a new PDF.
5. The target search binary-searches JPEG quality at each DPI, measuring the real rebuilt PDF each pass. If the target still cannot be met, DPI is reduced and the search repeats.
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
npm run fixture   # generate test-fixtures/sample.pdf
npm run test:e2e  # upload, compress to 200 KB, verify download and preview
npm run screens   # capture UI screenshots into test-fixtures/screens/
```

Set `CHROME_PATH` if Chrome is not in the default Windows location.

## Project structure

```
index.html           Compressor page with SEO content
about.html           About page
privacy.html         Privacy page
faq.html             FAQ page
tools.html           Merge, split and page manager tools
vercel.json          Deployment config (clean URLs)
src/site.ts          Shared bootstrap: theme, language switcher, page title
src/i18n.ts          Translation dictionaries and helpers
src/main.ts          Compressor UI state, upload flow, compression orchestration
src/tools.ts         Merge, split and page manager logic (pdf-lib + pdf.js)
src/compressor.ts    Lossless pass, rasterization, target-size search
src/preview.ts       pdf.js preview with page navigation
src/styles.css       Design system and responsive layout
public/              Icons, OG image, manifest, robots.txt, sitemap.xml
scripts/             Sample/icon generation and browser verification
```

## Limitations

- Raster compression flattens text, links and form fields into page images. The UI says so before you download.
- The PDF tools (merge, split, page manager) need an unlocked PDF; the compressor can unlock password-protected files with the password prompt.
- Some targets are physically unreachable at readable quality; PDFFit reports the smallest result honestly instead of pretending.
- Very large or very complex documents can take a while because every candidate is actually rendered and measured.

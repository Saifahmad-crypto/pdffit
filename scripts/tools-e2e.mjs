import { chromium } from 'playwright-core';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const fixtures = path.join(root, 'test-fixtures');
const chrome = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (file.startsWith(dist) && !path.extname(file) && fs.existsSync(`${file}.html`)) {
    file = `${file}.html`;
  }
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html');
  }
  res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4179, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

try {
  await page.goto('http://localhost:4179/tools.html', { waitUntil: 'networkidle' });
  check(await page.locator('.tool-tabs').isVisible(), 'tool tabs renders');
  check((await page.locator('.tool-panel').count()) === 71, 'seventy-one tool panels render');

  // 1. Merge PDFs
  await page.setInputFiles('#merge-input', [
    path.join(fixtures, 'batch-a.pdf'),
    path.join(fixtures, 'batch-b.pdf'),
  ]);
  await page.locator('#merge-btn').click();
  await page.locator('#merge-result:not(.hidden)').waitFor({ timeout: 20000 });
  const mergeInfo = (await page.locator('#merge-result-info').textContent()) ?? '';
  check(mergeInfo.length > 0, `merge produced output (${mergeInfo})`);

  // Tool search filter
  await page.fill('#tool-search', 'ocr');
  check(await page.locator('#tab-ocr').isVisible(), 'tool search shows matching OCR tab');
  check(!(await page.locator('#tab-split').isVisible()), 'tool search hides non-matching tabs');
  await page.fill('#tool-search', '');
  check(await page.locator('#tab-split').isVisible(), 'clearing tool search restores tabs');

  // Category filter pills on tools.html
  await page.locator('#tools-cat-filters button[data-cat="security"]').click();
  check(await page.locator('#tab-protect').isVisible(), 'category filter shows security tab');
  check(!(await page.locator('#tab-split').isVisible()), 'category filter hides non-security tabs');
  await page.locator('#tools-cat-filters button[data-cat="all"]').click();
  check(await page.locator('#tab-split').isVisible(), 'category All restores tabs');

  // Global Ctrl+K command palette
  await page.keyboard.press('Control+k');
  await page.locator('#cmd-backdrop:not(.hidden)').waitFor({ state: 'visible', timeout: 5000 });
  check(true, 'Ctrl+K opens command palette');
  await page.keyboard.press('Escape');
  check(!(await page.locator('#cmd-backdrop:not(.hidden)').isVisible()), 'Escape closes command palette');

  // Tool chaining from Merge -> Page Manager
  await page.locator('#merge-result .tool-chain button', { hasText: 'Page Manager' }).click();
  await page.locator('#tool-pages').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForFunction(() => document.querySelectorAll('#page-grid .page-card').length >= 2, { timeout: 20000 });
  check((await page.locator('#page-grid .page-card').count()) >= 2, 'tool chaining loads merged PDF into Page Manager');

  // 2. Split PDF
  await page.locator('#tab-split').click();
  await page.setInputFiles('#split-input', path.join(fixtures, 'sample.pdf'));
  await page.fill('#split-ranges', '1-2');
  await page.locator('#split-btn').click();
  await page.locator('#split-results:not(.hidden)').waitFor({ timeout: 20000 });
  check((await page.locator('#split-list li').count()) >= 1, 'split produced output files');

  // 3. Page Manager
  await page.locator('#tab-pages').click();
  await page.setInputFiles('#pages-input', path.join(fixtures, 'sample.pdf'));
  await page.locator('#page-grid .page-card').first().waitFor({ timeout: 20000 });
  check((await page.locator('#page-grid .page-card').count()) >= 1, 'page manager rendered thumbnails');
  await page.locator('#pages-save').click();
  await page.locator('#pages-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#pages-download').isVisible(), 'page manager saved edited PDF');

  // 4. Images to PDF (with scanner filters)
  await page.locator('#tab-img2pdf').click();
  await page.setInputFiles('#imgpdf-input', path.join(fixtures, 'noise.png'));
  await page.locator('#imgpdf-filter-box:not(.hidden)').waitFor({ timeout: 10000 });
  await page.waitForFunction(() => document.querySelectorAll('#imgpdf-filter-strip .imgpdf-filter-card').length === 8, { timeout: 10000 });
  check((await page.locator('#imgpdf-filter-strip .imgpdf-filter-card').count()) === 8, 'all 8 image filters render');
  await page.locator('#imgpdf-filter-strip .imgpdf-filter-card[data-filter="docs"]').click();
  await page.locator('#imgpdf-btn').click();
  await page.locator('#imgpdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#imgpdf-download').isVisible(), 'images to PDF created PDF with Docs filter');

  // 5. PDF to Images
  await page.locator('#tab-pdf2img').click();
  await page.setInputFiles('#pdf2img-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#pdf2img-btn').click();
  await page.locator('#pdf2img-results:not(.hidden)').waitFor({ timeout: 20000 });
  check((await page.locator('#pdf2img-list img').count()) >= 1, 'PDF to images exported page');

  // 6. Dropdown clean URL navigation + hash navigation + Image Compressor (JPG transparency warning -> WebP)
  await page.getByRole('button', { name: 'Image Tools' }).click();
  check(await page.locator('.nav-dropdown-menu.show').first().isVisible(), 'tools dropdown opens');
  await page.locator('.nav-dropdown-item[href="./image-compressor"]').click();
  await page.locator('iframe.compress-embed[src="./tools.html#imgcompress"]').waitFor({ state: 'visible', timeout: 15000 });
  check(page.url().endsWith('/image-compressor'), 'dropdown navigates to clean tool URL');

  await page.goto('http://127.0.0.1:4179/tools.html#imgcompress', { waitUntil: 'networkidle' });
  await page.locator('#tool-imgcompress').waitFor({ state: 'visible', timeout: 15000 });
  check(true, 'hash navigation switches to image compressor');

  await page.setInputFiles('#imgc-input', path.join(fixtures, 'noise.png'));
  check(await page.locator('#imgc-transparency-note').isVisible(), 'transparency note shows for PNG with JPG output');
  await page.locator('input[name="imgc-format"][value="webp"]').check();
  check(!(await page.locator('#imgc-transparency-note').isVisible()), 'transparency note hides for WebP output');

  await page.locator('#imgc-btn').click();
  await page.locator('#imgc-preview:not(.hidden)').waitFor({ timeout: 30000 });
  check(await page.locator('#imgc-compressed').isVisible(), 'image compressor produced preview');
  check(await page.locator('#imgc-ba-range').isVisible(), 'image compressor shows before/after split slider');

  // 6b. Exam Preset (SSC Photo -> 200x230 px) + /exam-presets page
  await page.selectOption('#imgc-exam-preset', 'ssc-photo');
  await page.setInputFiles('#imgc-input', path.join(fixtures, 'noise.png'));
  await page.locator('#imgc-btn').click();
  await page.waitForFunction(() => {
    const items = document.querySelectorAll('#imgc-list .imgc-item');
    return items.length >= 2 && items[1].querySelector('button[aria-label*="Download"], button:not([disabled])') !== null && !document.getElementById('imgc-status')?.textContent?.trim();
  }, { timeout: 30000 });
  await page.locator('#imgc-list .imgc-item').nth(1).click();
  const compressedMeta = await page.locator('#imgc-compressed-meta').textContent();
  check(compressedMeta !== null && compressedMeta.includes('200'), 'SSC photo preset resized image dimensions');
  const examBadge = await page.locator('#imgc-exam-note .exam-fit-badge').textContent();
  check(examBadge !== null && examBadge.includes('SSC'), 'SSC photo preset shows exam fit badge');

  // 6c. Custom Width x Height resize
  await page.fill('#imgc-width', '320');
  await page.fill('#imgc-height', '240');
  await page.setInputFiles('#imgc-input', path.join(fixtures, 'noise.png'));
  await page.locator('#imgc-btn').click();
  await page.waitForFunction(() => {
    const items = document.querySelectorAll('#imgc-list .imgc-item');
    return items.length >= 3 && items[2].querySelector('button:not([disabled])') !== null && !document.getElementById('imgc-status')?.textContent?.trim();
  }, { timeout: 30000 });
  await page.locator('#imgc-list .imgc-item').nth(2).click();
  const customMeta = await page.locator('#imgc-compressed-meta').textContent();
  check(customMeta !== null && customMeta.includes('320') && customMeta.includes('240'), 'custom width x height resized image');

  // 6d. Name & Date strip + Photo/Sign Joiner
  await page.locator('#imgc-stamp-enable').check();
  await page.fill('#imgc-stamp-name', 'SAIF AHMAD');
  await page.fill('#imgc-stamp-date', '07-12-2026');
  await page.setInputFiles('#imgc-input', path.join(fixtures, 'noise.png'));
  await page.locator('#imgc-btn').click();
  await page.waitForFunction(() => {
    const items = document.querySelectorAll('#imgc-list .imgc-item');
    return items.length >= 4 && items[3].querySelector('button:not([disabled])') !== null && !document.getElementById('imgc-status')?.textContent?.trim();
  }, { timeout: 30000 });
  check(true, 'name & date strip compressed on exam photo');

  await page.locator('#imgc-joiner summary').click();
  await page.setInputFiles('#join-photo', path.join(fixtures, 'noise.png'));
  await page.setInputFiles('#join-sign', path.join(fixtures, 'noise.png'));
  await page.locator('#join-btn').click();
  await page.waitForFunction(() => (document.getElementById('join-status')?.textContent ?? '').includes('Ready:'), { timeout: 20000 });
  check(true, 'photo + signature joiner combined image');

  await page.goto('http://127.0.0.1:4179/', { waitUntil: 'networkidle' });
  await page.setInputFiles('#file-input', path.join(fixtures, 'noise.png'));
  await page.locator('.handoff-link').waitFor({ state: 'visible', timeout: 10000 });
  check(await page.locator('.handoff-link').isVisible(), 'home dropzone offers image compressor handoff');

  await page.goto('http://127.0.0.1:4179/exam-presets', { waitUntil: 'networkidle' });
  check((await page.locator('h1').textContent())?.includes('Exam presets'), 'exam-presets page renders');
  await page.goto('http://127.0.0.1:4179/tools.html', { waitUntil: 'networkidle' });

  // 7. Unlock PDF
  const encryptedFixture = path.join(root, 'scripts', 'fixtures', 'encrypted.pdf');
  if (fs.existsSync(encryptedFixture)) {
    await page.locator('#tab-protect').click();
    await page.locator('.subtool-btn[data-subtool="unlock"]').click();
    await page.setInputFiles('#unlock-input', encryptedFixture);
    await page.fill('#unlock-password', 'secret');
    await page.locator('#unlock-btn').click();
    await page.locator('#unlock-result:not(.hidden)').waitFor({ timeout: 20000 });
    check(await page.locator('#unlock-download').isVisible(), 'unlock PDF decrypted file');
  }

  // 8. Add Watermark
  await page.locator('#tab-watermark').click();
  await page.setInputFiles('#watermark-input', path.join(fixtures, 'small-text.pdf'));
  await page.fill('#watermark-text', 'DRAFT');
  await page.locator('#watermark-btn').click();
  await page.locator('#watermark-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#watermark-download').isVisible(), 'watermark PDF produced output');

  // 9. Sign PDF
  await page.locator('#tab-sign').click();
  await page.setInputFiles('#sign-input', path.join(fixtures, 'small-text.pdf'));
  await page.setInputFiles('#sign-upload', path.join(fixtures, 'noise.png'));
  await page.waitForTimeout(300);
  await page.locator('#sign-btn').click();
  await page.locator('#sign-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#sign-download').isVisible(), 'sign PDF placed signature');

  // 10. Edit PDF
  await page.locator('#tab-edit').click();
  await page.setInputFiles('#edit-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#edit-workspace:not(.hidden)').waitFor({ timeout: 20000 });
  await page.fill('#edit-text', 'Approved');
  await page.locator('#edit-canvas').click({ position: { x: 100, y: 100 } });
  await page.locator('#edit-btn').click();
  await page.locator('#edit-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#edit-download').isVisible(), 'edit PDF saved annotation');

  // 11. Compare PDFs
  await page.locator('#tab-comparepdfs').click();
  await page.setInputFiles('#cmp-input-a', path.join(fixtures, 'small-text.pdf'));
  await page.setInputFiles('#cmp-input-b', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#cmp-view:not(.hidden)').waitFor({ timeout: 20000 });
  await page.waitForFunction(
    () => (document.getElementById('cmp-diff-info')?.textContent ?? '').includes('Page '),
    { timeout: 20000 },
  );
  const cmpText = (await page.locator('#cmp-diff-info').textContent()) ?? '';
  check(cmpText.includes('Identical'), `compare PDFs detected layout (${cmpText})`);

  // 12. Text / Markdown to PDF
  await page.locator('#tab-text2pdf').click();
  await page.fill('#text2pdf-input', '# Hello PDFFit\n\nThis is a client-side PDF.');
  await page.locator('#text2pdf-btn').click();
  await page.locator('#text2pdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#text2pdf-download').isVisible(), 'text to PDF created PDF');

  // 13. Metadata Cleaner
  await page.locator('#tab-redact').click();
  await page.locator('.subtool-btn[data-subtool="meta"]').click();
  await page.setInputFiles('#meta-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#meta-fields:not(.hidden)').waitFor({ timeout: 10000 });
  await page.locator('#meta-strip-btn').click();
  await page.locator('#meta-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#meta-download').isVisible(), 'metadata cleaner stripped metadata');

  // 14. Flatten PDF
  await page.locator('#tab-redact').click();
  await page.locator('.subtool-btn[data-subtool="flatten"]').click();
  await page.setInputFiles('#flatten-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#flatten-btn').click();
  await page.locator('#flatten-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#flatten-download').isVisible(), 'flatten PDF produced output');

  // 15. Repair PDF
  await page.locator('#tab-blank').click();
  await page.locator('.subtool-btn[data-subtool="repair"]').click();
  await page.setInputFiles('#repair-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#repair-btn').click();
  await page.locator('#repair-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#repair-download').isVisible(), 'repair PDF rebuilt file');

  // 16. ID Card Front + Back to A4
  await page.locator('#tab-idcard').click();
  await page.setInputFiles('#idcard-front', path.join(fixtures, 'noise.png'));
  await page.setInputFiles('#idcard-back', path.join(fixtures, 'noise.png'));
  await page.locator('#idcard-btn').click();
  await page.locator('#idcard-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#idcard-download').isVisible(), 'ID card PDF created A4 sheet');

  // 17. Passport Photo Print Sheet
  await page.locator('#tab-idcard').click();
  await page.locator('.subtool-btn[data-subtool="photosheet"]').click();
  await page.setInputFiles('#photosheet-input', path.join(fixtures, 'noise.png'));
  await page.locator('#photosheet-btn').click();
  await page.locator('#photosheet-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#photosheet-download-pdf').isVisible(), 'passport photo sheet generated PDF & JPG');

  // 18. QR Code Stamp
  await page.locator('#tab-watermark').click();
  await page.locator('.subtool-btn[data-subtool="qr"]').click();
  await page.setInputFiles('#qr-input', path.join(fixtures, 'small-text.pdf'));
  await page.fill('#qr-content', 'https://pdffit.vercel.app');
  await page.locator('#qr-btn').click();
  await page.locator('#qr-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#qr-download').isVisible(), 'QR code stamped onto PDF');

  // 19. PDF Inspector
  await page.locator('#tab-inspect').click();
  await page.setInputFiles('#inspect-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#inspect-btn').click();
  await page.locator('#inspect-results:not(.hidden)').waitFor({ timeout: 20000 });
  check((await page.locator('#inspect-grid .faq-item').count()) >= 5, 'PDF inspector reported document metrics');

  // 20. Remove Blank Pages
  await page.locator('#tab-blank').click();
  await page.setInputFiles('#blank-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#blank-btn').click();
  await page.locator('#blank-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#blank-download').isVisible(), 'blank page remover scanned PDF');

  // 21. PDF Booklet Maker
  await page.locator('#tab-nup').click();
  await page.locator('.subtool-btn[data-subtool="booklet"]').click();
  await page.setInputFiles('#booklet-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#booklet-btn').click();
  await page.locator('#booklet-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#booklet-download').isVisible(), 'booklet maker arranged PDF');

  // 22. Dark Mode PDF
  await page.locator('#tab-scanfix').click();
  await page.locator('.subtool-btn[data-subtool="darkpdf"]').click();
  await page.setInputFiles('#darkpdf-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#darkpdf-btn').click();
  await page.locator('#darkpdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#darkpdf-download').isVisible(), 'dark mode PDF converted pages');

  // 23. PDF Invoice Maker
  await page.locator('#tab-invoice').click();
  await page.fill('#inv-from', 'Saif Studio');
  await page.fill('#inv-to', 'Acme Client');
  await page.locator('#inv-btn').click();
  await page.locator('#inv-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#inv-download').isVisible(), 'invoice maker generated PDF');

  // 24. PDF Table to CSV
  await page.locator('#tab-pdf2text').click();
  await page.locator('.subtool-btn[data-subtool="csv"]').click();
  await page.setInputFiles('#csv-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#csv-btn').click();
  await page.locator('#csv-actions:not(.hidden)').waitFor({ timeout: 20000 });
  check((await page.locator('#csv-output').inputValue()).length > 0, 'PDF to CSV extracted table rows');

  // 25. Bulk Certificate Maker
  await page.locator('#tab-invoice').click();
  await page.locator('.subtool-btn[data-subtool="cert"]').click();
  await page.setInputFiles('#cert-template', path.join(fixtures, 'small-text.pdf'));
  await page.fill('#cert-names', 'Saif Ahmad\nAarav Sharma');
  await page.locator('#cert-btn').click();
  await page.locator('#cert-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#cert-download').isVisible(), 'certificate maker generated ZIP');

  // 26. Chapter & Bookmark Splitter
  await page.locator('#tab-split').click();
  await page.locator('.subtool-btn[data-subtool="chapters"]').click();
  await page.setInputFiles('#chapters-input', path.join(fixtures, 'small-text.pdf'));
  await page.locator('#chapters-btn').click();
  await page.locator('#chapters-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#chapters-download').isVisible(), 'chapter splitter generated ZIP');

  // Test Letterhead Overlay
  await page.locator('#tab-watermark').click();
  await page.locator('.subtool-btn[data-subtool="letterhead"]').click();
  await page.locator('#lh-doc').setInputFiles(path.join(fixtures, 'batch-b.pdf'));
  await page.locator('#lh-bg').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#lh-btn').click();
  await page.locator('#lh-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#lh-download').isVisible(), 'letterhead overlay generated PDF');

  // Test Mirror / Flip PDF
  await page.locator('#tab-rotate').click();
  await page.locator('.subtool-btn[data-subtool="mirror"]').click();
  await page.locator('#mirror-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#mirror-btn').click();
  await page.locator('#mirror-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#mirror-download').isVisible(), 'mirror PDF generated output');

  // Test Redact PDF (render preview + draw box + apply)
  await page.locator('#tab-redact').click();
  await page.locator('#redact-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#redact-stage:not(.hidden)').waitFor({ timeout: 20000 });
  const rBox = await page.locator('#redact-canvas').boundingBox();
  if (rBox) {
    await page.mouse.move(rBox.x + 20, rBox.y + 20);
    await page.mouse.down();
    await page.mouse.move(rBox.x + 120, rBox.y + 60);
    await page.mouse.up();
  }
  await page.locator('#redact-btn').click();
  await page.locator('#redact-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#redact-download').isVisible(), 'redact PDF applied blackout');

  // Test Scan Enhancer
  await page.locator('#tab-scanfix').click();
  await page.locator('#scanfix-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#scanfix-btn').click();
  await page.locator('#scanfix-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#scanfix-download').isVisible(), 'scan enhancer generated PDF');

  // Test Grayscale PDF
  await page.locator('#tab-scanfix').click();
  await page.locator('.subtool-btn[data-subtool="grayscale"]').click();
  await page.locator('#grayscale-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#grayscale-btn').click();
  await page.locator('#grayscale-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#grayscale-download').isVisible(), 'grayscale PDF generated output');

  // Test Study Margin PDF
  await page.locator('#tab-nup').click();
  await page.locator('.subtool-btn[data-subtool="margin"]').click();
  await page.locator('#margin-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#margin-btn').click();
  await page.locator('#margin-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#margin-download').isVisible(), 'study margin PDF generated output');

  // Test Rubber Stamp PDF
  await page.locator('#tab-watermark').click();
  await page.locator('.subtool-btn[data-subtool="stamp"]').click();
  await page.locator('#stamp-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#stamp-btn').click();
  await page.locator('#stamp-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#stamp-download').isVisible(), 'rubber stamp PDF generated output');

  // Test Bookmarks / TOC
  await page.locator('#tab-toc').click();
  await page.locator('#toc-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#toc-btn').click();
  await page.locator('#toc-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#toc-download').isVisible(), 'bookmarks & TOC PDF generated output');

  // Test Photo Collage PDF
  await page.locator('#tab-img2pdf').click();
  await page.locator('.subtool-btn[data-subtool="collage"]').click();
  await page.locator('#collage-input').setInputFiles([
    path.join(fixtures, 'noise.png'),
    path.join(fixtures, 'noise.png'),
  ]);
  await page.locator('#collage-btn').click();
  await page.locator('#collage-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#collage-download').isVisible(), 'photo collage PDF generated output');

  // Test PDF to Markdown
  await page.locator('#tab-pdf2text').click();
  await page.locator('.subtool-btn[data-subtool="md"]').click();
  await page.locator('#md-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#md-btn').click();
  await page.locator('#md-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#md-download').isVisible(), 'PDF to Markdown extracted output');

  // Test PDF Text Diff
  await page.locator('#tab-comparepdfs').click();
  await page.locator('.subtool-btn[data-subtool="textdiff"]').click();
  await page.locator('#textdiff-a').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#textdiff-b').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#textdiff-btn').click();
  await page.locator('#textdiff-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#textdiff-download').isVisible(), 'PDF text diff compared files');

  // Test Signature BG Remover
  await page.locator('#tab-sign').click();
  await page.locator('.subtool-btn[data-subtool="sigclean"]').click();
  await page.locator('#sigclean-input').setInputFiles(path.join(fixtures, 'noise.png'));
  await page.locator('#sigclean-btn').click();
  await page.locator('#sigclean-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#sigclean-download').isVisible(), 'signature BG remover exported PNG');

  // Test Poster Tiler
  await page.locator('#tab-nup').click();
  await page.locator('.subtool-btn[data-subtool="tile"]').click();
  await page.locator('#tile-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#tile-btn').click();
  await page.locator('#tile-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#tile-download').isVisible(), 'poster tiler generated PDF');

  // Test Word Counter
  await page.locator('#tab-inspect').click();
  await page.locator('.subtool-btn[data-subtool="wordcount"]').click();
  await page.locator('#wordcount-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#wordcount-btn').click();
  await page.locator('#wordcount-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#wordcount-download').isVisible(), 'word counter generated report');

  // Test HTML to PDF
  await page.locator('#tab-text2pdf').click();
  await page.locator('.subtool-btn[data-subtool="html2pdf"]').click();
  await page.locator('#html2pdf-btn').click();
  await page.locator('#html2pdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#html2pdf-download').isVisible(), 'HTML to PDF generated PDF');

  // Verify direct hash deep-link to a secondary sub-tool (e.g. #photosheet)
  await page.goto('http://localhost:4179/tools.html#photosheet', { waitUntil: 'networkidle' });
  check(await page.locator('#tool-photosheet').isVisible(), 'hash navigation opens sub-tool photosheet directly');

  // Test Duplex Scan Interleaver
  await page.locator('#tab-merge').click();
  await page.locator('.subtool-btn[data-subtool="interleave"]').click();
  await page.locator('#interleave-odd').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#interleave-even').setInputFiles(path.join(fixtures, 'batch-b.pdf'));
  await page.locator('#interleave-btn').click();
  await page.locator('#interleave-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#interleave-download').isVisible(), 'duplex interleaver generated PDF');

  // Test Uniform Page Size Standardizer
  await page.locator('#tab-crop').click();
  await page.locator('.subtool-btn[data-subtool="stdsize"]').click();
  await page.locator('#stdsize-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#stdsize-btn').click();
  await page.locator('#stdsize-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#stdsize-download').isVisible(), 'page size standardizer generated PDF');

  // Test Bates Numbering
  await page.locator('#tab-headerfooter').click();
  await page.locator('.subtool-btn[data-subtool="bates"]').click();
  await page.locator('#bates-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#bates-btn').click();
  await page.locator('#bates-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#bates-download').isVisible(), 'Bates numbering generated PDF');

  // Test Link Extractor
  await page.locator('#tab-inspect').click();
  await page.locator('.subtool-btn[data-subtool="links"]').click();
  await page.locator('#links-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#links-btn').click();
  await page.locator('#links-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#links-download').isVisible(), 'link extractor scanned PDF');

  // Test ATS Resume Check
  await page.locator('#tab-inspect').click();
  await page.locator('.subtool-btn[data-subtool="ats"]').click();
  await page.locator('#ats-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#ats-btn').click();
  await page.locator('#ats-report:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#ats-report').isVisible(), 'ATS resume check generated report');

  // Test PDF Form Filler
  await page.locator('#tab-edit').click();
  await page.locator('.subtool-btn[data-subtool="formfill"]').click();
  await page.locator('#formfill-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#formfill-btn').click();
  await page.locator('#formfill-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#formfill-download').isVisible(), 'form filler saved PDF');

  // Test Batch Image Converter
  await page.locator('#tab-imgcompress').click();
  await page.locator('.subtool-btn[data-subtool="imgconvert"]').click();
  await page.locator('#imgconvert-input').setInputFiles([
    path.join(fixtures, 'noise.png'),
    path.join(fixtures, 'noise.png'),
  ]);
  await page.locator('#imgconvert-btn').click();
  await page.locator('#imgconvert-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#imgconvert-download').isVisible(), 'batch image converter exported ZIP');

  // Test Extract Embedded Images
  await page.locator('#tab-pdf2img').click();
  await page.locator('.subtool-btn[data-subtool="extractimg"]').click();
  await page.locator('#extractimg-input').setInputFiles(path.join(fixtures, 'jpeg-sample.pdf'));
  await page.locator('#extractimg-btn').click();
  await page.locator('#extractimg-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#extractimg-download').isVisible(), 'extract embedded images exported ZIP');

  // Test CSV to PDF Table
  await page.locator('#tab-text2pdf').click();
  await page.locator('.subtool-btn[data-subtool="csv2pdf"]').click();
  await page.locator('#csv2pdf-btn').click();
  await page.locator('#csv2pdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#csv2pdf-download').isVisible(), 'CSV to PDF generated table');

  // Test Reverse PDF Page Order
  await page.locator('#tab-rotate').click();
  await page.locator('.subtool-btn[data-subtool="reversepdf"]').click();
  await page.locator('#reversepdf-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#reversepdf-btn').click();
  await page.locator('#reversepdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#reversepdf-download').isVisible(), 'reverse PDF order generated output');

  // Test PDF to JSON
  await page.locator('#tab-pdf2text').click();
  await page.locator('.subtool-btn[data-subtool="pdf2json"]').click();
  await page.locator('#pdf2json-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#pdf2json-btn').click();
  await page.locator('#pdf2json-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#pdf2json-download').isVisible(), 'PDF to JSON exported output');

  // Test Page Border
  await page.locator('#tab-watermark').click();
  await page.locator('.subtool-btn[data-subtool="borderpdf"]').click();
  await page.locator('#borderpdf-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#borderpdf-btn').click();
  await page.locator('#borderpdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#borderpdf-download').isVisible(), 'page border generated PDF');

  // Test Sepia Reader Mode
  await page.locator('#tab-scanfix').click();
  await page.locator('.subtool-btn[data-subtool="sepiapdf"]').click();
  await page.locator('#sepiapdf-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#sepiapdf-btn').click();
  await page.locator('#sepiapdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#sepiapdf-download').isVisible(), 'sepia reader mode generated PDF');

  // Test Listen to PDF (Audio Reader)
  await page.locator('#tab-pdf2text').click();
  await page.locator('.subtool-btn[data-subtool="audiopdf"]').click();
  await page.locator('#audiopdf-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#audiopdf-btn').click();
  await page.locator('#audiopdf-text:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#audiopdf-text').isVisible(), 'audio reader extracted text');

  // Test Auto-Highlight Keywords
  await page.locator('#tab-edit').click();
  await page.locator('.subtool-btn[data-subtool="highlightpdf"]').click();
  await page.locator('#highlightpdf-input').setInputFiles(path.join(fixtures, 'small-text.pdf'));
  await page.locator('#highlightpdf-btn').click();
  await page.locator('#highlightpdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#highlightpdf-download').isVisible(), 'keyword highlighter generated PDF');

  // Test Custom Cover Page
  await page.locator('#tab-toc').click();
  await page.locator('.subtool-btn[data-subtool="coverpdf"]').click();
  await page.locator('#coverpdf-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#coverpdf-btn').click();
  await page.locator('#coverpdf-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#coverpdf-download').isVisible(), 'cover page adder generated PDF');

  // Test Batch PDF Counter
  await page.locator('#tab-inspect').click();
  await page.locator('.subtool-btn[data-subtool="batchcount"]').click();
  await page.locator('#batchcount-input').setInputFiles([
    path.join(fixtures, 'batch-a.pdf'),
    path.join(fixtures, 'batch-b.pdf'),
  ]);
  await page.locator('#batchcount-btn').click();
  await page.locator('#batchcount-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#batchcount-download').isVisible(), 'batch PDF counter exported CSV');

  // Test Batch PDF Renamer
  await page.locator('#tab-merge').click();
  await page.locator('.subtool-btn[data-subtool="batchrename"]').click();
  await page.locator('#batchrename-input').setInputFiles([
    path.join(fixtures, 'batch-a.pdf'),
    path.join(fixtures, 'batch-b.pdf'),
  ]);
  await page.locator('#batchrename-btn').click();
  await page.locator('#batchrename-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#batchrename-download').isVisible(), 'batch PDF renamer exported ZIP');

  // Test Print Crop Marks
  await page.locator('#tab-nup').click();
  await page.locator('.subtool-btn[data-subtool="cropmarks"]').click();
  await page.locator('#cropmarks-input').setInputFiles(path.join(fixtures, 'batch-a.pdf'));
  await page.locator('#cropmarks-btn').click();
  await page.locator('#cropmarks-result:not(.hidden)').waitFor({ timeout: 20000 });
  check(await page.locator('#cropmarks-download').isVisible(), 'crop marks adder generated PDF');

  // Test Image Editor & Cropper
  await page.locator('#tab-imgcompress').click();
  await page.locator('.subtool-btn[data-subtool="imgeditor"]').click();
  await page.locator('#imgeditor-input').setInputFiles(path.join(fixtures, 'noise.png'));
  await page.locator('#imgeditor-workspace:not(.hidden)').waitFor({ timeout: 15000 });
  await page.locator('#imgeditor-ratios [data-ratio="1:1"]').click();
  await page.locator('#imgeditor-btn').click();
  await page.locator('#imgeditor-result:not(.hidden)').waitFor({ timeout: 15000 });
  check(await page.locator('#imgeditor-download').isVisible(), 'image editor cropped and exported image');

  await page.locator('#tab-compress').click();
  check(await page.locator('#tool-compress').isVisible(), 'compress tab switches to compression panel');
  check(
    (await page.locator('#tool-compress iframe').getAttribute('src')) === './?embed=1',
    'compress panel embeds the home compressor',
  );

  check((await page.locator('.footer-nav a').count()) === 6, 'footer has six navigation links');

  await page.locator('#shortcut-btn').click();
  check(await page.locator('#shortcut-backdrop:not(.hidden)').isVisible(), 'shortcuts dialog opens on tools page');
  await page.keyboard.press('Escape');
  check(
    !(await page.locator('#shortcut-backdrop:not(.hidden)').isVisible()),
    'shortcuts dialog closes with Escape',
  );

  await page.screenshot({ path: path.join(root, 'scripts', 'screenshots', '07-tools.png'), fullPage: true });
  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join('; ')})`);
} finally {
  await browser.close();
  server.close();
}

console.log('\nAll tool checks passed.');

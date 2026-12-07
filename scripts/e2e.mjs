import { chromium } from 'playwright-core';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sample = path.join(root, 'test-fixtures', 'sample.pdf');
const outDir = path.join(root, 'test-fixtures', 'screens');
const base = 'http://localhost:4173';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html');
  }
  res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4173, resolve));
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

const consoleErrors = [];
const requestedOrigins = new Set();
page.on('request', (request) => requestedOrigins.add(new URL(request.url()).origin));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

try {
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(outDir, '01-hero.png'), fullPage: true });
  check(await page.locator('h1').isVisible(), 'hero renders');

  await page.locator('#home-tool-filters button[data-cat="security"]').click();
  const visibleSec = await page.locator('#home-tools .tool-card:not(.hidden)').count();
  check(visibleSec === 2, `home category filter shows security tools (${visibleSec})`);
  await page.locator('#home-tool-filters button[data-cat="all"]').click();

  // Slow the CPU down slightly so the skeleton state is observable while pdf.js renders.
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 10 });
  await page.setInputFiles('#file-input', sample);
  const sawSkeleton = await page
    .waitForSelector('#preview-stage.is-loading', { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  check(sawSkeleton, 'skeleton preview shows while the PDF loads');

  await page.locator('#workspace').waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForFunction(
    () => document.getElementById('file-sub')?.textContent?.includes('3 pages'),
    { timeout: 20000 },
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '02-workspace.png'), fullPage: true });
  check((await page.locator('#file-sub').textContent())?.includes('3 pages'), 'page count detected');
  await page.locator('#file-breakdown .breakdown-pill').first().waitFor({ state: 'visible', timeout: 5000 });
  check((await page.locator('#file-breakdown .breakdown-pill').count()) === 2, 'PDF content breakdown pills render');

  // Keyboard shortcuts
  await page.keyboard.press('?');
  await page.locator('#shortcut-backdrop:not(.hidden)').waitFor({ state: 'visible', timeout: 5000 });
  check(true, '? opens the shortcut dialog');
  await page.screenshot({ path: path.join(outDir, '05-shortcuts.png') });
  await page.keyboard.press('Escape');
  check(
    await page.locator('#shortcut-backdrop').evaluate((el) => el.classList.contains('hidden')),
    'Escape closes the shortcut dialog',
  );

  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(
    () => document.getElementById('page-indicator')?.textContent?.trim().startsWith('2'),
    { timeout: 5000 },
  );
  check(true, 'ArrowRight goes to the next preview page');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(
    () => document.getElementById('page-indicator')?.textContent?.trim().startsWith('1'),
    { timeout: 5000 },
  );
  check(true, 'ArrowLeft goes back a page');

  await page.locator('.chip[data-target="204800"]').click();
  await page.keyboard.press('Control+Enter');
  await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(outDir, '03-result.png'), fullPage: true });

  const before = await page.locator('#before-size').textContent();
  const after = await page.locator('#after-size').textContent();
  const note = await page.locator('#quality-note').textContent();
  const pill = await page.locator('#quality-pill').textContent();
  console.log({ before, after, pill, note });

  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Control+S');
  const download = await downloadPromise;
  const saved = path.join(outDir, 'downloaded.pdf');
  await download.saveAs(saved);
  const downloadedBytes = fs.statSync(saved).size;
  check(downloadedBytes <= 204800, `downloaded file fits 200 KB target (${downloadedBytes} bytes)`);
  check(
    download.suggestedFilename() === 'sample-200KB.pdf',
    `download filename uses the target (${download.suggestedFilename()})`,
  );

  await page.locator('#tab-compressed').click();
  await page.waitForTimeout(1500);
  const canvasWidth = await page.locator('#preview-canvas').evaluate((canvas) => canvas.width);
  check(canvasWidth > 0, 'compressed preview renders');

  await page.locator('#tab-compare').click();
  await page.locator('#compare-split:not(.hidden)').waitFor({ state: 'visible', timeout: 10000 });
  check(await page.locator('#compare-canvas').isVisible(), 'compare split slider renders');

  // Level-based compression (lossless path)
  await page.locator('#again-btn').click();
  await page.locator('.level-card', { hasText: 'Light' }).click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 120000 });
  const lightPill = await page.locator('#quality-pill').textContent();
  const lightAfter = await page.locator('#after-size').textContent();
  console.log({ lightPill, lightAfter });
  check(lightAfter !== '—', 'light level produces a result');

  // Special characters in the source name must be sanitized in the download name.
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#sample-btn').click();
  await page.locator('#workspace').waitFor({ state: 'visible', timeout: 20000 });
  check((await page.locator('#file-name').textContent())?.includes('pdffit-sample.pdf'), 'Try sample PDF button loads sample document');
  await page.locator('#back-btn').click();
  await page.locator('#hero').waitFor({ state: 'visible', timeout: 5000 });
  await page.setInputFiles('#file-input', {
    name: 'weird: report?.pdf',
    mimeType: 'application/pdf',
    buffer: fs.readFileSync(sample),
  });
  await page.waitForFunction(
    () => document.getElementById('file-name')?.textContent === 'weird: report?.pdf',
    { timeout: 30000 },
  );
  await page.locator('.level-card', { hasText: 'Light' }).click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 180000 });
  const sanitizedDownload = page.waitForEvent('download');
  await page.locator('#download-btn').click();
  const sanitized = await sanitizedDownload;
  check(
    sanitized.suggestedFilename() === 'weird report-compressed.pdf',
    `special characters are sanitized (${sanitized.suggestedFilename()})`,
  );

  // Text-preserving compression: a PDF with a real JPEG image and selectable text.
  const jpegBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 1200, 1600);
    gradient.addColorStop(0, '#1d4ed8');
    gradient.addColorStop(1, '#f59e0b');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1200, 1600);
    for (let i = 0; i < 4000; i++) {
      context.fillStyle = `rgba(${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)},0.35)`;
      context.beginPath();
      context.arc(Math.random() * 1200, Math.random() * 1600, Math.random() * 18, 0, Math.PI * 2);
      context.fill();
    }
    return canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
  });
  const jpegPdf = await PDFDocument.create();
  const jpegImage = await jpegPdf.embedJpg(Buffer.from(jpegBase64, 'base64'));
  const jpegFont = await jpegPdf.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 2; i++) {
    const jpegPage = jpegPdf.addPage([612, 792]);
    jpegPage.drawImage(jpegImage, { x: 40, y: 120, width: 532, height: 600 });
    jpegPage.drawText('Text must stay selectable', { x: 40, y: 745, size: 18, font: jpegFont });
  }
  const jpegPdfPath = path.join(root, 'test-fixtures', 'jpeg-sample.pdf');
  fs.writeFileSync(jpegPdfPath, await jpegPdf.save());
  console.log('jpeg sample size:', fs.statSync(jpegPdfPath).size);

  await page.setInputFiles('#file-input', jpegPdfPath);
  await page.waitForFunction(
    () => document.getElementById('file-sub')?.textContent?.includes('2 pages'),
    { timeout: 30000 },
  );
  await page.locator('.chip[data-target="204800"]').click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
  const textPill = await page.locator('#quality-pill').textContent();
  const textNote = await page.locator('#quality-note').textContent();
  console.log({ textPill, textNote });
  check(textPill === 'Text-preserving', `text-preserving path used (${textPill})`);
  check(textNote?.includes('not flattened'), 'note explains pages were not flattened');

  // An impossible target must suggest the next size.
  await page.locator('#again-btn').click();
  await page.locator('.chip[data-target="custom"]').click();
  await page.locator('#custom-size').fill('1');
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
  const missPill = await page.locator('#quality-pill').textContent();
  const missNote = await page.locator('#quality-note').textContent();
  const missSize = await page.locator('#smallest-size').textContent();
  const missSettings = await page.locator('#smallest-settings').textContent();
  const missSuggestions = await page.locator('#smallest-suggestions').textContent();
  const smallestDownloadLabel = await page.locator('#download-btn').textContent();
  console.log({ missPill, missSize, missSettings, missSuggestions, missNote, smallestDownloadLabel });
  check(missPill === 'Target not reached', 'impossible target is reported');
  check(await page.locator('#result-miss').isVisible(), 'smallest-version summary is shown');
  check(missSize?.includes('Smallest possible'), 'shows the smallest size achieved');
  check(missSettings?.includes('DPI'), 'shows the settings used');
  check(
    missSuggestions?.includes('Extreme') && missSuggestions?.includes('grayscale'),
    'suggests a stronger level and grayscale',
  );
  check(
    smallestDownloadLabel?.includes('Download smallest version'),
    'download button offers the smallest version',
  );

  // Color modes: grayscale and black & white should shrink the output further.
  const toBytes = (text) => {
    const value = parseFloat(text);
    return text.includes('MB') ? value * 1024 * 1024 : text.includes('KB') ? value * 1024 : value;
  };
  await page.locator('#again-btn').click();
  await page.locator('.level-card', { hasText: 'Balanced' }).click();
  await page.locator('#color-chips .chip[data-mode="color"]').click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 180000 });
  const colorAfter = await page.locator('#after-size').textContent();

  await page.locator('#again-btn').click();
  await page.locator('#color-chips .chip[data-mode="gray"]').click();
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 180000 });
  const grayAfter = await page.locator('#after-size').textContent();

  await page.locator('#again-btn').click();
  await page.locator('#color-chips .chip[data-mode="bw"]').click();
  check(await page.locator('#threshold-row').isVisible(), 'threshold slider appears for black & white');
  await page.locator('#bw-threshold').evaluate((element) => {
    element.value = '150';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check((await page.locator('#threshold-value').textContent()) === '150', 'threshold value updates');
  await page.locator('#compress-btn').click();
  await page.locator('#result').waitFor({ state: 'visible', timeout: 180000 });
  const bwAfter = await page.locator('#after-size').textContent();
  const bwNote = await page.locator('#quality-note').textContent();

  console.log({ colorAfter, grayAfter, bwAfter, bwNote });
  check(
    toBytes(grayAfter) <= toBytes(colorAfter),
    `grayscale is not larger (${colorAfter} vs ${grayAfter})`,
  );
  check(toBytes(bwAfter) > 0, `black & white produced a result (${bwAfter})`);
  check(bwNote?.includes('threshold 150'), 'note reports the black & white threshold');
  await page.locator('#color-chips .chip[data-mode="color"]').click();

  // Batch compression
  const batchA = path.join(root, 'test-fixtures', 'batch-a.pdf');
  const batchB = path.join(root, 'test-fixtures', 'batch-b.pdf');
  fs.copyFileSync(sample, batchA);
  fs.copyFileSync(sample, batchB);
  await page.locator('.chip[data-target="204800"]').click();
  await page.setInputFiles('#file-input', [batchA, batchB]);
  await page.locator('#batch').waitFor({ state: 'visible', timeout: 20000 });
  check((await page.locator('.batch-item').count()) === 2, 'batch list shows two files');
  check(
    await page.locator('#preview-panel').evaluate((el) => el.classList.contains('hidden')),
    'preview hidden in batch mode',
  );

  await page.locator('#compress-btn').click();
  await page.waitForFunction(
    () => document.querySelectorAll('.batch-status.working').length === 1,
    { timeout: 60000 },
  );
  check(true, 'files are processed one at a time');
  await page.locator('#zip-btn:not([disabled])').waitFor({ timeout: 300000 });
  const doneCount = await page.locator('.batch-item button:not([disabled])').count();
  check(doneCount === 2, 'both batch files compressed and downloadable');
  const sizeTexts = await page.locator('.batch-item .batch-meta span:last-child').allTextContents();
  check(
    sizeTexts.every((text) => text.includes('→')),
    `batch rows show before → after (${sizeTexts.join(' | ')})`,
  );

  const perFilePromise = page.waitForEvent('download');
  await page.locator('.batch-item button:not([disabled])').first().click();
  const perFile = await perFilePromise;
  check(
    perFile.suggestedFilename() === 'batch-a-200KB.pdf',
    `per-file download name (${perFile.suggestedFilename()})`,
  );

  const zipPromise = page.waitForEvent('download');
  await page.locator('#zip-btn').click();
  const zip = await zipPromise;
  const zipPath = path.join(outDir, 'batch.zip');
  await zip.saveAs(zipPath);
  const zipBytes = fs.readFileSync(zipPath);
  check(
    zipBytes.length > 0 && zipBytes[0] === 0x50 && zipBytes[1] === 0x4b,
    `ZIP download is a valid zip (${zipBytes.length} bytes)`,
  );
  await page.screenshot({ path: path.join(outDir, '06-batch.png'), fullPage: true });

  // Dark mode toggle + persistence
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator('#theme-toggle').click();
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
  check(themeBefore !== themeAfter, `theme toggles (${themeBefore} -> ${themeAfter})`);
  await page.reload({ waitUntil: 'networkidle' });
  const themePersisted = await page.evaluate(() => document.documentElement.dataset.theme);
  check(themePersisted === themeAfter, 'theme choice persists after reload');
  await page.setInputFiles('#file-input', sample);
  await page.locator('#workspace').waitFor({ state: 'visible', timeout: 20000 });

  // Mobile layout pass
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  check(!overflows, 'mobile layout has no horizontal overflow');
  await page.screenshot({ path: path.join(outDir, '04-mobile.png'), fullPage: true });

  // Robust input handling: password-protected, corrupt, non-PDF and oversized files.
  const tempDir = os.tmpdir();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base, { waitUntil: 'networkidle' });

  const encryptedFixture = path.join(root, 'scripts', 'fixtures', 'encrypted.pdf');
  if (fs.existsSync(encryptedFixture)) {
    await page.setInputFiles('#file-input', encryptedFixture);
    await page.locator('.password-dialog').waitFor({ state: 'visible', timeout: 30000 });
    await page.locator('.password-input').fill('wrong-password');
    await page.locator('.password-actions button[type="submit"]').click();
    await page.locator('.password-dialog .error:not(.hidden)').waitFor({ timeout: 30000 });
    check(true, 'wrong password shows a clear error');
    await page.locator('.password-input').fill('secret');
    await page.locator('.password-actions button[type="submit"]').click();
    await page.locator('.password-dialog').waitFor({ state: 'hidden', timeout: 30000 });
    await page.waitForFunction(
      () => document.getElementById('file-sub')?.textContent?.includes('2 pages'),
      { timeout: 30000 },
    );
    check(true, 'correct password unlocks the preview');

    await page.locator('.chip[data-target="custom"]').click();
    await page.locator('#custom-size').fill('10');
    await page.locator('#compress-btn').click();
    await page.locator('#result').waitFor({ state: 'visible', timeout: 300000 });
    check(
      (await page.locator('#after-size').textContent()) !== '—',
      'protected PDF compresses after unlocking',
    );
  } else {
    console.log('skip: encrypted fixture missing');
  }

  const corruptPath = path.join(tempDir, 'pdffit-corrupt.pdf');
  fs.writeFileSync(corruptPath, Buffer.from('%PDF-1.4\nnot really a pdf'));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.setInputFiles('#file-input', corruptPath);
  await page.locator('#hero-error:not(.hidden)').waitFor({ timeout: 30000 });
  const corruptMessage = await page.locator('#hero-error').textContent();
  check(!!corruptMessage?.trim(), `corrupt PDF shows a friendly error (${corruptMessage?.trim()})`);
  check(
    await page.locator('#workspace').evaluate((element) => element.classList.contains('hidden')),
    'corrupt PDF does not leave the workspace open',
  );

  const textPath = path.join(tempDir, 'pdffit-notes.txt');
  fs.writeFileSync(textPath, 'hello');
  await page.setInputFiles('#file-input', textPath);
  await page.locator('#hero-error:not(.hidden)').waitFor({ timeout: 30000 });
  check(
    (await page.locator('#hero-error').textContent())?.includes('not a PDF'),
    'non-PDF file is rejected',
  );

  const bigPath = path.join(tempDir, 'pdffit-big.pdf');
  fs.writeFileSync(bigPath, Buffer.alloc(100 * 1024 * 1024 + 1));
  await page.setInputFiles('#file-input', bigPath);
  await page.locator('#hero-error:not(.hidden)').waitFor({ timeout: 60000 });
  check(
    (await page.locator('#hero-error').textContent())?.includes('100 MB'),
    'oversized file is rejected with the limit',
  );
  fs.unlinkSync(bigPath);

  // Cancel must stop an in-flight job and return the interface to its start state.
  await page.setInputFiles('#file-input', sample);
  await page.waitForFunction(
    () => document.getElementById('file-sub')?.textContent?.includes('pages'),
    { timeout: 30000 },
  );
  await page.locator('.chip[data-target="custom"]').click();
  await page.locator('#custom-size').fill('1');
  await page.locator('#compress-btn').click();
  await page.locator('#cancel-btn:not(.hidden)').waitFor({ timeout: 30000 });
  const stageLabel = await page.locator('#progress-label').textContent();
  const stagePct = await page.locator('#progress-pct').textContent();
  check(
    /Reading file|Preparing|Trying|Rendering/.test(stageLabel ?? ''),
    `stage label describes the current step (${stageLabel})`,
  );
  check(/\d+%/.test(stagePct ?? ''), `progress shows a percentage (${stagePct})`);
  await page.locator('#cancel-btn').click();
  await page.waitForFunction(
    () =>
      document.getElementById('workspace')?.classList.contains('hidden') &&
      document.getElementById('progress')?.classList.contains('hidden'),
    { timeout: 30000 },
  );
  check(await page.locator('#hero').isVisible(), 'cancel returns to the initial hero state');
  check(await page.locator('#cancel-btn').isHidden(), 'cancel button hides after cancelling');
  check(await page.locator('#error').isHidden(), 'cancel does not leave an error message');
  check(
    (await page.locator('#file-input').inputValue()) === '',
    'cancel clears the selected file',
  );

  check(
    [...requestedOrigins].every((origin) => origin === 'http://localhost:4173'),
    `all requests stay local (${[...requestedOrigins].join(', ')})`,
  );
  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ')})`);
  console.log('\nAll checks passed.');
} finally {
  await browser.close();
  server.close();
}

import { chromium } from 'playwright-core';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const chrome = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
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

await new Promise((resolve) => server.listen(4181, resolve));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });

const check = (condition, label) => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  console.log(`ok: ${label}`);
};

try {
  await page.goto('http://localhost:4181/about.html', { waitUntil: 'networkidle' });

  check(await page.locator('.creator').isVisible(), 'creator section renders');
  check((await page.locator('.creator-name').textContent()) === 'Saif Ahmad', 'creator name is correct');
  check(((await page.locator('.creator-role').textContent()) ?? '').length > 0, 'creator role has text');
  check(((await page.locator('.creator-bio').textContent()) ?? '').length > 0, 'creator bio has text');

  const photo = page.locator('.creator-avatar img');
  check(await photo.count() === 1, 'creator photo exists');
  const photoInfo = await photo.evaluate((img) => ({
    complete: img.complete,
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
  check(photoInfo.complete && photoInfo.width > 0, `creator photo loaded (${photoInfo.width}x${photoInfo.height})`);

  const socials = [
    ['GitHub', 'https://github.com/Saifahmad-crypto'],
    ['Instagram', 'https://www.instagram.com/saif_4hmad'],
    ['X (Twitter)', 'https://x.com/Saif4hmad'],
    ['LinkedIn', 'https://www.linkedin.com/in/saif-ahmad-tech'],
  ];
  const links = page.locator('.creator-links a');
  check((await links.count()) === 5, 'five creator links (four socials + email)');
  for (const [label, href] of socials) {
    const link = page.locator(`.creator-links a[aria-label="${label}"]`);
    check((await link.getAttribute('href')) === href, `${label} href is ${href}`);
    check(((await link.getAttribute('rel')) ?? '').split(' ').includes('me'), `${label} link has rel=me`);
  }
  const mail = page.locator('.creator-links a[aria-label="Email"]');
  check(
    (await mail.getAttribute('href')) === 'mailto:saif4ahmad30@gmail.com',
    'email link uses the creator address',
  );

  const footerCredit = (await page.locator('.site-footer .footer-credit').textContent()) ?? '';
  check(footerCredit.includes('Saif Ahmad'), 'footer shows creator credit');

  const person = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((nodes) => {
      for (const node of nodes) {
        try {
          const data = JSON.parse(node.textContent ?? '');
          if (data['@type'] === 'Person') return data;
        } catch {
          // Ignore malformed JSON-LD blocks; other tests cover them.
        }
      }
      return null;
    });
  check(person?.name === 'Saif Ahmad', 'Person JSON-LD has creator name');
  check(Array.isArray(person?.sameAs) && person.sameAs.length === 4, 'Person JSON-LD lists social profiles');

  console.log('\nAll creator checks passed.');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

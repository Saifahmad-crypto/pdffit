import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const publicDir = path.join(root, 'public');
const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const svg = fs.readFileSync(path.join(publicDir, 'favicon.svg'), 'utf8');

const pngSizes = [16, 32, 48, 96, 180, 192, 512];

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function renderPng(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">
       <div id="icon" style="width:${size}px;height:${size}px">${svg.replace(
         '<svg ',
         `<svg width="${size}" height="${size}" `,
       )}</div>
     </body></html>`,
    { waitUntil: 'load' },
  );
  const buffer = await page.locator('#icon').screenshot({ omitBackground: true });
  return buffer;
}

const pngs = new Map();
for (const size of pngSizes) {
  const buffer = await renderPng(size);
  pngs.set(size, buffer);
  const name =
    size === 180
      ? 'apple-touch-icon.png'
      : size === 96
        ? 'favicon-96x96.png'
        : `icon-${size}.png`;
  fs.writeFileSync(path.join(publicDir, name), buffer);
  console.log(`wrote ${name} (${buffer.length} bytes)`);
}
// Browsers also request a plain favicon-32.png by convention.
fs.writeFileSync(path.join(publicDir, 'favicon-32.png'), pngs.get(32));

await browser.close();

// Pack 16/32/48 PNGs into a multi-size favicon.ico (PNG-compressed entries are
// supported by every browser and Windows Vista+).
const icoSizes = [16, 32, 48];
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoSizes.length, 4);

const entries = [];
let offset = 6 + 16 * icoSizes.length;
for (const size of icoSizes) {
  const data = pngs.get(size);
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size === 256 ? 0 : size, 0);
  entry.writeUInt8(size === 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(data.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += data.length;
  entries.push(entry);
}

const ico = Buffer.concat([
  header,
  ...entries,
  ...icoSizes.map((size) => pngs.get(size)),
]);
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), ico);
console.log(`wrote favicon.ico (${ico.length} bytes)`);

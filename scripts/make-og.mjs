import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const chrome =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

await page.setContent(`<!doctype html>
<html>
  <body style="margin:0">
    <div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#0a0a0a;color:#ededed;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
      <div style="position:absolute;inset:0;background-image:linear-gradient(to right,rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(to bottom,rgba(255,255,255,.06) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(ellipse 70% 70% at 50% 35%,#000 10%,transparent 75%)"></div>
      <div style="position:absolute;inset:0;background:radial-gradient(ellipse 60% 45% at 50% 30%,rgba(255,255,255,.08),transparent 70%)"></div>

      <div style="position:absolute;top:56px;left:64px;display:flex;align-items:center;gap:16px">
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:56px;height:56px;border-radius:13px;background:#ededed;color:#0a0a0a;font-weight:700;font-size:17px;line-height:1.05;letter-spacing:-.4px">
          <span>PDF</span><span>Fit</span>
        </div>
        <span style="font-size:26px;font-weight:600;letter-spacing:-.5px">PDFFit</span>
      </div>

      <div style="position:absolute;left:64px;right:64px;top:230px">
        <div style="font-size:92px;font-weight:600;letter-spacing:-4px;line-height:1.02">Make any PDF fit.</div>
        <div style="margin-top:26px;font-size:30px;color:#a1a1a1;letter-spacing:-.4px">Free online PDF compressor · private, in your browser</div>
      </div>

      <div style="position:absolute;left:64px;bottom:56px;display:flex;align-items:center;gap:12px;font-family:Consolas,monospace;font-size:20px;color:#7d7d7d">
        <span style="width:8px;height:8px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 4px rgba(74,222,128,.15)"></span>
        pdffit.vercel.app
      </div>
    </div>
  </body>
</html>`);

const image = await page.screenshot({ type: 'png' });
fs.writeFileSync(path.join(outDir, 'og-image.png'), image);
console.log(`wrote og-image.png (${image.length} bytes)`);

await browser.close();

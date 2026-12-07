import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function noisyPng(width, height) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  const pixels = crypto.randomBytes(width * height * 3);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    pixels.copy(raw, row + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = zlib.deflateSync(raw, { level: 1 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.HelveticaBold);
const body = await pdf.embedFont(StandardFonts.Helvetica);
const image = await pdf.embedPng(noisyPng(700, 950));

for (let pageIndex = 0; pageIndex < 3; pageIndex++) {
  const page = pdf.addPage([612, 792]);
  page.drawImage(image, { x: 40, y: 120, width: 532, height: 620 });
  page.drawText(`PDFFit sample document`, {
    x: 40,
    y: 752,
    size: 20,
    font,
    color: rgb(0.07, 0.07, 0.07),
  });
  page.drawText(`Page ${pageIndex + 1} of 3 · This text should stay crisp in lossless mode.`, {
    x: 40,
    y: 728,
    size: 10,
    font: body,
    color: rgb(0.35, 0.35, 0.35),
  });
}

const outDir = path.resolve('test-fixtures');
fs.mkdirSync(outDir, { recursive: true });

const sampleOutput = path.join(outDir, 'sample.pdf');
fs.writeFileSync(sampleOutput, await pdf.save());
console.log(
  `Wrote ${sampleOutput} (${(fs.statSync(sampleOutput).size / 1024 / 1024).toFixed(2)} MB)`,
);

// Two copies used by batch compression and the merge tool.
for (const name of ['batch-a.pdf', 'batch-b.pdf']) {
  const copy = path.join(outDir, name);
  fs.copyFileSync(sampleOutput, copy);
  console.log(`Wrote ${copy}`);
}

// A high-entropy image used by the image compressor and images-to-PDF tools.
const noiseOutput = path.join(outDir, 'noise.png');
fs.writeFileSync(noiseOutput, noisyPng(900, 1200));
console.log(
  `Wrote ${noiseOutput} (${(fs.statSync(noiseOutput).size / 1024 / 1024).toFixed(2)} MB)`,
);

// A tiny text PDF used to check single-page rendering/export paths.
const small = await PDFDocument.create();
const smallFont = await small.embedFont(StandardFonts.Helvetica);
const smallPage = small.addPage([320, 200]);
smallPage.drawText('PDFFit small text fixture', {
  x: 24,
  y: 150,
  size: 16,
  font: smallFont,
  color: rgb(0.1, 0.1, 0.1),
});
smallPage.drawText('Page 1 of 1', {
  x: 24,
  y: 118,
  size: 11,
  font: smallFont,
  color: rgb(0.4, 0.4, 0.4),
});
const smallOutput = path.join(outDir, 'small-text.pdf');
fs.writeFileSync(smallOutput, await small.save());
console.log(
  `Wrote ${smallOutput} (${(fs.statSync(smallOutput).size / 1024).toFixed(1)} KB)`,
);

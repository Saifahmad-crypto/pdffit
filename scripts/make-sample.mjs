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

const output = path.resolve('test-fixtures', 'sample.pdf');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, await pdf.save());
console.log(`Wrote ${output} (${(fs.statSync(output).size / 1024 / 1024).toFixed(2)} MB)`);

import './site';

const fileEl = document.getElementById('ex-file') as HTMLInputElement;
const outEl = document.getElementById('ex-out') as HTMLElement;
const mapWrap = document.getElementById('ex-map-wrap') as HTMLElement;
const mapLink = document.getElementById('ex-map-link') as HTMLAnchorElement;

function readAscii(view: DataView, start: number, len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) {
    const c = view.getUint8(start + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s.trim();
}

function readRational(view: DataView, off: number, le: boolean): number {
  const num = view.getUint32(off, le);
  const den = view.getUint32(off + 4, le);
  return den ? num / den : 0;
}

function dmsToDeg(view: DataView, off: number, le: boolean): number {
  const d = readRational(view, off, le);
  const m = readRational(view, off + 8, le);
  const s = readRational(view, off + 16, le);
  return d + m / 60 + s / 3600;
}

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  outEl.classList.add('hidden');
  mapWrap.classList.add('hidden');

  const buf = await f.arrayBuffer();
  const view = new DataView(buf);
  const lines = [`File: ${f.name}`, `Size: ${(f.size / 1024).toFixed(1)} KB`];

  if (view.getUint16(0, false) !== 0xffd8) {
    outEl.textContent = `${lines.join('\n')}\nNot a valid JPEG file.`;
    outEl.classList.remove('hidden');
    return;
  }

  let offset = 2;
  let foundExif = false;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      if (readAscii(view, offset + 2, 4) === 'Exif') {
        foundExif = true;
        const tiff = offset + 8;
        const le = view.getUint16(tiff, false) === 0x4949;
        const ifd0 = tiff + view.getUint32(tiff + 4, le);
        const count = view.getUint16(ifd0, le);
        let gpsIfd = 0;

        for (let i = 0; i < count; i++) {
          const e = ifd0 + 2 + i * 12;
          const tag = view.getUint16(e, le);
          const cnt = view.getUint32(e + 4, le);
          const valOff = cnt > 4 ? tiff + view.getUint32(e + 8, le) : e + 8;
          if (tag === 0x010f) lines.push(`Camera Make: ${readAscii(view, valOff, cnt)}`);
          if (tag === 0x0110) lines.push(`Camera Model: ${readAscii(view, valOff, cnt)}`);
          if (tag === 0x0132) lines.push(`Date/Time: ${readAscii(view, valOff, cnt)}`);
          if (tag === 0x8825) gpsIfd = tiff + view.getUint32(e + 8, le);
        }

        if (gpsIfd && gpsIfd + 2 < view.byteLength) {
          const gCount = view.getUint16(gpsIfd, le);
          let latRef = 'N', lonRef = 'E', lat = 0, lon = 0;
          for (let i = 0; i < gCount; i++) {
            const e = gpsIfd + 2 + i * 12;
            const tag = view.getUint16(e, le);
            const valOff = tiff + view.getUint32(e + 8, le);
            if (tag === 1) latRef = readAscii(view, e + 8, 2) || 'N';
            if (tag === 2) lat = dmsToDeg(view, valOff, le);
            if (tag === 3) lonRef = readAscii(view, e + 8, 2) || 'E';
            if (tag === 4) lon = dmsToDeg(view, valOff, le);
          }
          if (lat && lon) {
            if (latRef === 'S') lat = -lat;
            if (lonRef === 'W') lon = -lon;
            lines.push(`GPS Coordinates: ${lat.toFixed(6)}, ${lon.toFixed(6)}`);
            mapLink.href = `https://maps.google.com/?q=${lat},${lon}`;
            mapWrap.classList.remove('hidden');
          }
        }
      }
      break;
    }
    if ((marker & 0xff00) !== 0xff00) break;
    offset += view.getUint16(offset, false);
  }

  if (!foundExif) lines.push('No EXIF metadata found in this photo.');
  outEl.textContent = lines.join('\n');
  outEl.classList.remove('hidden');
  mapWrap.classList.remove('hidden');
});

document.getElementById('ex-strip')?.addEventListener('click', () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `clean-${f.name}`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, 'image/jpeg', 0.92);
  };
  img.src = url;
});

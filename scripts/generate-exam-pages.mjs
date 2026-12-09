import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXAMS = [
  {
    slug: 'ssc-photo-resizer',
    name: 'SSC',
    fullName: 'SSC (CGL, CHSL, MTS, GD)',
    title: 'SSC Photo & Signature Resizer (20–50 KB, 10–20 KB) | PDFFit',
    desc: 'Resize SSC CGL, CHSL, MTS & GD photo (20-50 KB, 200x230 px), signature (10-20 KB, 140x60 px) and certificates (under 200 KB PDF) 100% locally. Customize KB or px anytime.',
    defaultPreset: 'ssc-photo',
    pdfPreset: 'ssc-pdf',
    buttons: [
      { label: 'SSC Photo (20–50 KB)', preset: 'ssc-photo' },
      { label: 'SSC Signature (10–20 KB)', preset: 'ssc-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Passport Photo', size: '20–50 KB', dims: '200×230 px (3.5×4.5 cm)', format: 'JPG' },
      { item: 'Signature', size: '10–20 KB', dims: '140×60 px (4.0×2.0 cm)', format: 'JPG' },
      { item: 'Certificates / Docs', size: 'Under 200 KB', dims: 'A4 / Original', format: 'PDF' },
    ],
    tips: [
      'Use a plain light/white background without caps or dark glasses.',
      'Sign on white paper with black/blue ink and crop tightly around the signature.',
      'If the latest SSC portal asks for a different KB or dimension, switch to Custom Size below.',
    ],
  },
  {
    slug: 'upsc-photo-resizer',
    name: 'UPSC',
    fullName: 'UPSC (CSE, OTR, NDA, CDS)',
    title: 'UPSC Photo & Signature Resizer (20–300 KB, 350×350 px) | PDFFit',
    desc: 'Resize UPSC CSE, OTR, NDA & CDS photo and signature (20-300 KB, 350x350 to 1000x1000 px) plus PDF documents (under 300 KB) privately in your browser.',
    defaultPreset: 'upsc-photo',
    pdfPreset: 'upsc-pdf',
    buttons: [
      { label: 'UPSC Photo (20–300 KB)', preset: 'upsc-photo' },
      { label: 'UPSC Signature (20–300 KB)', preset: 'upsc-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Passport Photo', size: '20–300 KB', dims: '350×350 px (up to 1000×1000 px)', format: 'JPG' },
      { item: 'Signature', size: '20–300 KB', dims: '350×350 px (up to 1000×1000 px)', format: 'JPG' },
      { item: 'ID / Certificates', size: '20–300 KB', dims: 'A4 / Clear scan', format: 'PDF' },
    ],
    tips: [
      'UPSC requires square-compatible pixel bounds (at least 350×350 px, max 1000×1000 px).',
      'Make sure your name & date strip (if required by that year notification) is clearly legible.',
      'Need a different KB or pixel ratio? Use Custom Size anytime below.',
    ],
  },
  {
    slug: 'neet-photo-resizer',
    name: 'NEET UG',
    fullName: 'NEET UG (NTA)',
    title: 'NEET Photo, Postcard 4×6 & Signature Resizer | PDFFit',
    desc: 'Resize NEET UG passport photo (10-200 KB), postcard 4x6 photo, signature (4-30 KB) and category PDF (50-300 KB) locally with custom KB/px support.',
    defaultPreset: 'neet-passport',
    pdfPreset: 'neet-pdf',
    buttons: [
      { label: 'Passport Photo (10–200 KB)', preset: 'neet-passport' },
      { label: 'Postcard 4×6 (10–200 KB)', preset: 'neet-postcard' },
      { label: 'Signature (4–30 KB)', preset: 'neet-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Passport Photo', size: '10–200 KB', dims: '413×531 px (3.5×4.5 cm)', format: 'JPG' },
      { item: 'Postcard Photo', size: '10–200 KB', dims: '600×900 px (4×6 inch)', format: 'JPG' },
      { item: 'Signature', size: '4–30 KB', dims: '300×120 px (full signature)', format: 'JPG' },
      { item: 'Category / PwBD Certificate', size: '50–300 KB', dims: 'A4', format: 'PDF' },
    ],
    tips: [
      'NTA asks for 80% face coverage with ears clearly visible against a white background.',
      'You can enable the Name & Date stamp right inside the resizer below.',
      'Always verify your current year NTA bulletin — switch to Custom Size to adjust any limit.',
    ],
  },
  {
    slug: 'jee-photo-resizer',
    name: 'JEE Main',
    fullName: 'JEE Main (NTA)',
    title: 'JEE Main Photo & Signature Resizer (10–300 KB, 10–50 KB) | PDFFit',
    desc: 'Resize JEE Main passport photo (10-300 KB), signature (10-50 KB) and category/marksheet PDF (50-300 KB) 100% locally in your browser.',
    defaultPreset: 'jee-photo',
    pdfPreset: 'neet-pdf',
    buttons: [
      { label: 'JEE Photo (10–300 KB)', preset: 'jee-photo' },
      { label: 'JEE Signature (10–50 KB)', preset: 'jee-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Passport Photo', size: '10–300 KB', dims: '413×531 px (3.5×4.5 cm)', format: 'JPG' },
      { item: 'Signature', size: '10–50 KB', dims: '300×120 px', format: 'JPG' },
      { item: 'Category / PwD Certificate', size: '50–300 KB', dims: 'A4', format: 'PDF' },
    ],
    tips: [
      'Avoid selfies or shadowed backgrounds — use a clean bright background.',
      'Do not sign in all-capital letters; use running handwriting.',
      'If NTA updates KB bounds in the latest session, use Custom Size below.',
    ],
  },
  {
    slug: 'cuet-photo-resizer',
    name: 'CUET',
    fullName: 'CUET (UG / PG)',
    title: 'CUET Photo & Signature Resizer (10–200 KB, 4–30 KB) | PDFFit',
    desc: 'Resize CUET UG & PG photo (10-200 KB), signature (4-30 KB) and category PDF (50-300 KB) offline in your browser with custom KB and pixel controls.',
    defaultPreset: 'cuet-photo',
    pdfPreset: 'neet-pdf',
    buttons: [
      { label: 'CUET Photo (10–200 KB)', preset: 'cuet-photo' },
      { label: 'CUET Signature (4–30 KB)', preset: 'cuet-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Passport Photo', size: '10–200 KB', dims: '413×531 px (3.5×4.5 cm)', format: 'JPG' },
      { item: 'Signature', size: '4–30 KB', dims: '300×120 px', format: 'JPG' },
      { item: 'Category / PwBD Certificate', size: '50–300 KB', dims: 'A4', format: 'PDF' },
    ],
    tips: [
      'Keep your face covering ~80% of the frame with a plain white background.',
      'Signature must be legible in black ink on white unruled paper.',
      'Need a custom size for a specific university portal? Switch to Custom Size below.',
    ],
  },
  {
    slug: 'gate-photo-resizer',
    name: 'GATE',
    fullName: 'GATE (IIT / GOAPS)',
    title: 'GATE Photo, Signature & PDF Resizer | PDFFit',
    desc: 'Resize GATE GOAPS photograph (480x640 px, 5-1000 KB), signature (560x160 px) and certificates (under 500 KB PDF) locally in your browser.',
    defaultPreset: 'gate-photo',
    pdfPreset: 'gate-pdf',
    buttons: [
      { label: 'GATE Photo (480×640 px)', preset: 'gate-photo' },
      { label: 'GATE Signature (560×160 px)', preset: 'gate-sign' },
      { label: 'Custom Size (Any KB / px)', preset: '' },
    ],
    specs: [
      { item: 'Photograph', size: '5–1000 KB (targets 180 KB)', dims: '480×640 px (aspect 3:4)', format: 'JPG' },
      { item: 'Signature', size: '5–1000 KB (targets 80 KB)', dims: '560×160 px', format: 'JPG' },
      { item: 'Category / Valid ID PDF', size: '10–500 KB (targets 480 KB)', dims: 'A4', format: 'PDF' },
    ],
    tips: [
      'GATE GOAPS checks aspect ratio strictly (3:4 for photo, ~3.5:1 rectangular box for signature).',
      'Do not wear spectacles with glare or dark tinted glasses.',
      'You can freely adjust Target KB, Width, and Height using Custom Size below.',
    ],
  },
];

function renderPage(exam) {
  const rows = exam.specs
    .map(
      (s) =>
        `                <tr><td>${s.item}</td><td>${s.size}</td><td>${s.dims}</td><td>${s.format}</td></tr>`,
    )
    .join('\n');

  const pills = exam.buttons
    .map((b, i) => {
      const cls = i === 0 ? 'chip active' : 'chip';
      return `            <button class="${cls}" type="button" data-exam-preset="${b.preset}">${b.label}</button>`;
    })
    .join('\n');

  const tips = exam.tips.map((t) => `              <li>${t}</li>`).join('\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${exam.desc}" />
    <meta name="theme-color" content="#fafafa" />
    <link rel="canonical" href="https://pdffit.vercel.app/${exam.slug}" />
    <script>
      (function () {
        try {
          var theme = localStorage.getItem('pdffit-theme');
          if (!theme) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
          document.documentElement.dataset.theme = theme;
          var lang = localStorage.getItem('pdffit-lang');
          if (lang) {
            document.documentElement.lang = lang;
            document.documentElement.dir = (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr';
          }
        } catch (error) {
          document.documentElement.dataset.theme = 'light';
        }
      })();
    </script>
    <title>${exam.title}</title>
    <link rel="icon" type="image/png" href="./favicon-96x96.png" sizes="96x96" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg?v=3" />
    <link rel="shortcut icon" href="./favicon.ico?v=3" />
    <link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png?v=3" />
    <link rel="manifest" href="./site.webmanifest" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${exam.title}" />
    <meta property="og:description" content="${exam.desc}" />
    <meta property="og:url" content="https://pdffit.vercel.app/${exam.slug}" />
    <meta property="og:image" content="https://pdffit.vercel.app/og-image.png?v=2" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>
  <body data-page="tools">
    <div class="site">
      <!-- include:header -->

      <main id="main-content">
        <section class="page tools-page">
          <p class="eyebrow"><span class="dot"></span> <span>${exam.name} · 100% client-side · Zero uploads</span></p>
          <h1 class="page-title">${exam.fullName} Photo &amp; Signature Resizer.</h1>
          <p class="tools-lede">${exam.desc}</p>

          <div class="spec-table-wrap">
            <h2>${exam.name} updated size chart</h2>
            <p class="spec-note">Reference specs — portal rules change every notification cycle. Always check your official form notice; you can customize any KB, width, or height below.</p>
            <table class="spec-table">
              <caption class="visually-hidden">${exam.fullName} photo, signature and PDF requirements</caption>
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Target size</th>
                  <th>Dimensions</th>
                  <th>Format</th>
                </tr>
              </thead>
              <tbody>
${rows}
              </tbody>
            </table>
          </div>

          <div class="chips" id="exam-preset-switch" role="group" aria-label="Switch ${exam.name} preset" style="margin: 22px 0 14px;">
${pills}
            <a class="chip" href="./?preset=${exam.pdfPreset}" style="text-decoration:none;">Compress ${exam.name} PDF →</a>
          </div>

          <iframe
            class="compress-embed"
            id="exam-tool-frame"
            src="./tools.html?embed=1&preset=${exam.defaultPreset}#imgcompress"
            title="${exam.fullName} Photo and Signature Resizer"
            loading="eager"
          ></iframe>

          <div class="prose" style="margin-top: 28px;">
            <h2>Quick tips before uploading to ${exam.name}</h2>
            <ul>
${tips}
            </ul>
          </div>

          <div class="page-actions" style="margin-top: 22px;">
            <a class="btn ghost" href="./exam-presets">← All exam presets</a>
            <a class="btn ghost" href="./all-tools">All 71 tools</a>
          </div>
        </section>
      </main>

      <!-- include:footer -->
    </div>
    <script>
      (function () {
        var bar = document.getElementById('exam-preset-switch');
        var frame = document.getElementById('exam-tool-frame');
        if (!bar || !frame) return;
        bar.addEventListener('click', function (e) {
          var btn = e.target.closest('button[data-exam-preset]');
          if (!btn) return;
          bar.querySelectorAll('button[data-exam-preset]').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var preset = btn.getAttribute('data-exam-preset');
          frame.src = preset
            ? './tools.html?embed=1&preset=' + encodeURIComponent(preset) + '#imgcompress'
            : './tools.html?embed=1#imgcompress';
        });
      })();
    </script>
    <script type="module" src="./src/site.ts"></script>
  </body>
</html>
`;
}

for (const exam of EXAMS) {
  const filePath = path.join(root, `${exam.slug}.html`);
  fs.writeFileSync(filePath, renderPage(exam), 'utf8');
  console.log('Generated', `${exam.slug}.html`);
}

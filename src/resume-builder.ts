import './site';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';

const tplEl = document.getElementById('rb-tpl') as HTMLSelectElement;
const nameEl = document.getElementById('rb-name') as HTMLInputElement;
const contactEl = document.getElementById('rb-contact') as HTMLInputElement;
const summaryEl = document.getElementById('rb-summary') as HTMLTextAreaElement;
const expEl = document.getElementById('rb-exp') as HTMLTextAreaElement;
const eduEl = document.getElementById('rb-edu') as HTMLTextAreaElement;
const skillsEl = document.getElementById('rb-skills') as HTMLInputElement;
const previewEl = document.getElementById('rb-preview') as HTMLElement;
const dlBtn = document.getElementById('rb-dl') as HTMLButtonElement;

function getData() {
  return {
    tpl: tplEl.value === 'modern' ? 'modern' : 'classic',
    name: nameEl.value.trim() || 'Your Name',
    contact: contactEl.value.trim(),
    summary: summaryEl.value.trim(),
    exp: expEl.value.trim(),
    edu: eduEl.value.trim(),
    skills: skillsEl.value.trim(),
  };
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');
}

function renderPreview() {
  const d = getData();
  const isModern = d.tpl === 'modern';
  const font = isModern ? 'system-ui, -apple-system, sans-serif' : 'Georgia, serif';
  const accent = isModern ? '#e03e2d' : '#111827';
  const headAlign = isModern ? 'left' : 'center';
  const borderLeft = isModern ? 'border-left:4px solid #e03e2d;padding-left:12px;' : '';

  previewEl.innerHTML = `
    <div style="font-family:${font};line-height:1.45;font-size:13px;color:#111827;">
      <div style="text-align:${headAlign};${borderLeft}margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #e5e7eb;">
        <div style="font-size:20px;font-weight:700;color:${accent};">${esc(d.name)}</div>
        <div style="font-size:12px;color:#4b5563;margin-top:3px;">${esc(d.contact)}</div>
      </div>
      ${d.summary ? `<div style="margin-bottom:12px;"><div style="font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:${accent};margin-bottom:4px;">Summary</div><div>${esc(d.summary)}</div></div>` : ''}
      ${d.exp ? `<div style="margin-bottom:12px;"><div style="font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:${accent};margin-bottom:4px;">Experience</div><div>${esc(d.exp)}</div></div>` : ''}
      ${d.edu ? `<div style="margin-bottom:12px;"><div style="font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:${accent};margin-bottom:4px;">Education</div><div>${esc(d.edu)}</div></div>` : ''}
      ${d.skills ? `<div><div style="font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:${accent};margin-bottom:4px;">Skills</div><div>${esc(d.skills)}</div></div>` : ''}
    </div>
  `;
}

const RB_KEY = 'pdffit-resume-draft';
try {
  const saved = JSON.parse(localStorage.getItem(RB_KEY) || 'null');
  if (saved) {
    if (saved.tpl) tplEl.value = saved.tpl;
    if (saved.name) nameEl.value = saved.name;
    if (saved.contact) contactEl.value = saved.contact;
    if (saved.summary) summaryEl.value = saved.summary;
    if (saved.exp) expEl.value = saved.exp;
    if (saved.edu) eduEl.value = saved.edu;
    if (saved.skills) skillsEl.value = saved.skills;
  }
} catch {}

[tplEl, nameEl, contactEl, summaryEl, expEl, eduEl, skillsEl].forEach((el) => {
  el.addEventListener('input', () => {
    localStorage.setItem(RB_KEY, JSON.stringify(getData()));
    renderPreview();
  });
  el.addEventListener('change', () => {
    localStorage.setItem(RB_KEY, JSON.stringify(getData()));
    renderPreview();
  });
});
renderPreview();

dlBtn.addEventListener('click', async () => {
  const d = getData();
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const isModern = d.tpl === 'modern';
  const fontReg = await doc.embedFont(isModern ? StandardFonts.Helvetica : StandardFonts.TimesRoman);
  const fontBold = await doc.embedFont(isModern ? StandardFonts.HelveticaBold : StandardFonts.TimesRomanBold);
  const accent = isModern ? rgb(0.878, 0.243, 0.176) : rgb(0.07, 0.09, 0.15);
  const dark = rgb(0.07, 0.09, 0.15);
  const muted = rgb(0.3, 0.34, 0.4);

  let y = 785;
  const left = 50;
  const maxWidth = 495;

  const drawWrapped = (text: string, size: number, font: typeof fontReg, color: typeof dark) => {
    const paragraphs = text.split('\n');
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(test, size) > maxWidth) {
          page.drawText(line, { x: left, y, size, font, color });
          y -= size * 1.4;
          line = w;
        } else {
          line = test;
        }
      }
      if (line) {
        page.drawText(line, { x: left, y, size, font, color });
        y -= size * 1.4;
      }
    }
  };

  page.drawText(d.name, { x: left, y, size: 22, font: fontBold, color: accent });
  y -= 20;
  if (d.contact) {
    page.drawText(d.contact, { x: left, y, size: 10, font: fontReg, color: muted });
    y -= 18;
  }
  page.drawLine({ start: { x: left, y }, end: { x: left + maxWidth, y }, thickness: 0.75, color: rgb(0.85, 0.87, 0.9) });
  y -= 20;

  const sections: [string, string][] = [
    ['SUMMARY', d.summary],
    ['EXPERIENCE', d.exp],
    ['EDUCATION', d.edu],
    ['SKILLS', d.skills],
  ];

  for (const [title, body] of sections) {
    if (!body) continue;
    page.drawText(title, { x: left, y, size: 10.5, font: fontBold, color: accent });
    y -= 15;
    drawWrapped(body, 10.5, fontReg, dark);
    y -= 10;
  }

  const pdfBytes = await doc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);
});

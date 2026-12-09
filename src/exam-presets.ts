export interface ImageExamPreset {
  id: string;
  exam: string;
  label: string;
  targetKb: number;
  rangeLabel: string;
  format: 'jpg';
  width: number;
  height: number;
}

export interface PdfExamPreset {
  id: string;
  exam: string;
  label: string;
  targetKb: number;
  limitLabel: string;
}

export const IMAGE_EXAM_PRESETS: readonly ImageExamPreset[] = [
  {
    id: 'ssc-photo',
    exam: 'SSC',
    label: 'SSC Photo (20–50 KB · 200×230 px)',
    targetKb: 45,
    rangeLabel: '20–50 KB · 200×230 px · JPG',
    format: 'jpg',
    width: 200,
    height: 230,
  },
  {
    id: 'ssc-sign',
    exam: 'SSC',
    label: 'SSC Signature (10–20 KB · 140×60 px)',
    targetKb: 18,
    rangeLabel: '10–20 KB · 140×60 px · JPG',
    format: 'jpg',
    width: 140,
    height: 60,
  },
  {
    id: 'upsc-photo',
    exam: 'UPSC',
    label: 'UPSC Photo (20–300 KB · 350×350 px)',
    targetKb: 150,
    rangeLabel: '20–300 KB · 350×350 px · JPG',
    format: 'jpg',
    width: 350,
    height: 350,
  },
  {
    id: 'upsc-sign',
    exam: 'UPSC',
    label: 'UPSC Signature (20–300 KB · 350×350 px)',
    targetKb: 80,
    rangeLabel: '20–300 KB · 350×350 px · JPG',
    format: 'jpg',
    width: 350,
    height: 350,
  },
  {
    id: 'jee-photo',
    exam: 'NEET / JEE',
    label: 'JEE Main Photo (10–300 KB · 413×531 px)',
    targetKb: 150,
    rangeLabel: '10–300 KB · 413×531 px · JPG',
    format: 'jpg',
    width: 413,
    height: 531,
  },
  {
    id: 'jee-sign',
    exam: 'NEET / JEE',
    label: 'JEE Main Signature (10–50 KB · 300×120 px)',
    targetKb: 30,
    rangeLabel: '10–50 KB · 300×120 px · JPG',
    format: 'jpg',
    width: 300,
    height: 120,
  },
  {
    id: 'cuet-photo',
    exam: 'CUET (UG / PG)',
    label: 'CUET Photo (10–200 KB · 413×531 px)',
    targetKb: 120,
    rangeLabel: '10–200 KB · 413×531 px · JPG',
    format: 'jpg',
    width: 413,
    height: 531,
  },
  {
    id: 'cuet-sign',
    exam: 'CUET (UG / PG)',
    label: 'CUET Signature (4–30 KB · 300×120 px)',
    targetKb: 22,
    rangeLabel: '4–30 KB · 300×120 px · JPG',
    format: 'jpg',
    width: 300,
    height: 120,
  },
  {
    id: 'gate-photo',
    exam: 'GATE / IIT',
    label: 'GATE Photo (5–1000 KB · 480×640 px)',
    targetKb: 180,
    rangeLabel: '5–1000 KB · 480×640 px · JPG',
    format: 'jpg',
    width: 480,
    height: 640,
  },
  {
    id: 'gate-sign',
    exam: 'GATE / IIT',
    label: 'GATE Signature (5–1000 KB · 560×160 px)',
    targetKb: 80,
    rangeLabel: '5–1000 KB · 560×160 px · JPG',
    format: 'jpg',
    width: 560,
    height: 160,
  },
  {
    id: 'neet-passport',
    exam: 'NEET / JEE',
    label: 'NEET Passport Photo (10–200 KB · 413×531 px)',
    targetKb: 150,
    rangeLabel: '10–200 KB · 413×531 px · JPG',
    format: 'jpg',
    width: 413,
    height: 531,
  },
  {
    id: 'neet-postcard',
    exam: 'NEET / JEE',
    label: 'NEET Postcard Photo (10–200 KB · 600×900 px)',
    targetKb: 180,
    rangeLabel: '10–200 KB · 600×900 px · JPG',
    format: 'jpg',
    width: 600,
    height: 900,
  },
  {
    id: 'neet-sign',
    exam: 'NEET / JEE',
    label: 'NEET Signature (4–30 KB · 300×120 px)',
    targetKb: 25,
    rangeLabel: '4–30 KB · 300×120 px · JPG',
    format: 'jpg',
    width: 300,
    height: 120,
  },
  {
    id: 'ibps-photo',
    exam: 'IBPS / RRB',
    label: 'IBPS / RRB Photo (20–50 KB · 200×230 px)',
    targetKb: 45,
    rangeLabel: '20–50 KB · 200×230 px · JPG',
    format: 'jpg',
    width: 200,
    height: 230,
  },
  {
    id: 'ibps-sign',
    exam: 'IBPS / RRB',
    label: 'IBPS / RRB Signature (10–20 KB · 140×60 px)',
    targetKb: 18,
    rangeLabel: '10–20 KB · 140×60 px · JPG',
    format: 'jpg',
    width: 140,
    height: 60,
  },
  {
    id: 'ibps-declaration',
    exam: 'IBPS / RRB',
    label: 'IBPS Handwritten Declaration (50–100 KB · 800×400 px)',
    targetKb: 90,
    rangeLabel: '50–100 KB · 800×400 px · JPG',
    format: 'jpg',
    width: 800,
    height: 400,
  },
  {
    id: 'pan-photo',
    exam: 'PAN / Passport / PSC',
    label: 'PAN Card Photo — NSDL / UTI (< 30 KB · 213×213 px)',
    targetKb: 25,
    rangeLabel: 'Under 30 KB · 213×213 px (2.5×2.5 cm) · JPG',
    format: 'jpg',
    width: 213,
    height: 213,
  },
  {
    id: 'pan-sign',
    exam: 'PAN / Passport / PSC',
    label: 'PAN Card Signature (< 60 KB · 400×200 px)',
    targetKb: 45,
    rangeLabel: 'Under 60 KB · 400×200 px · JPG',
    format: 'jpg',
    width: 400,
    height: 200,
  },
  {
    id: 'passport-photo',
    exam: 'PAN / Passport / PSC',
    label: 'Indian Passport Photo (< 300 KB · 413×531 px)',
    targetKb: 180,
    rangeLabel: 'Under 300 KB · 413×531 px (35×45 mm) · JPG',
    format: 'jpg',
    width: 413,
    height: 531,
  },
  {
    id: 'state-psc-photo',
    exam: 'PAN / Passport / PSC',
    label: 'State PSC Photo — UPPSC / BPSC / MPSC (20–50 KB · 200×230 px)',
    targetKb: 40,
    rangeLabel: '20–50 KB · 200×230 px · JPG',
    format: 'jpg',
    width: 200,
    height: 230,
  },
];

export const PDF_EXAM_PRESETS: readonly PdfExamPreset[] = [
  {
    id: 'passport-pdf',
    exam: 'Govt / Passport',
    label: 'Govt / Passport Form (< 100 KB)',
    targetKb: 95,
    limitLabel: 'Under 100 KB (targets 95 KB)',
  },
  {
    id: 'ssc-pdf',
    exam: 'SSC / DigiLocker',
    label: 'SSC / DigiLocker Certificate (< 200 KB)',
    targetKb: 190,
    limitLabel: 'Under 200 KB (targets 190 KB)',
  },
  {
    id: 'upsc-pdf',
    exam: 'UPSC',
    label: 'UPSC Document PDF (< 300 KB)',
    targetKb: 280,
    limitLabel: 'Under 300 KB (targets 280 KB)',
  },
  {
    id: 'neet-pdf',
    exam: 'NEET / JEE',
    label: 'NEET / JEE Category & Marksheet (50–300 KB)',
    targetKb: 280,
    limitLabel: '50–300 KB (targets 280 KB)',
  },
  {
    id: 'gate-pdf',
    exam: 'GATE / Scholarship',
    label: 'GATE / Scholarship PDF (< 500 KB)',
    targetKb: 480,
    limitLabel: 'Under 500 KB (targets 480 KB)',
  },
];

export function findImageExamPreset(id: string): ImageExamPreset | undefined {
  return IMAGE_EXAM_PRESETS.find((preset) => preset.id === id);
}

export function findPdfExamPreset(id: string): PdfExamPreset | undefined {
  return PDF_EXAM_PRESETS.find((preset) => preset.id === id);
}

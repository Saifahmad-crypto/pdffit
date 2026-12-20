import './site';

interface Spec {
  minKB: number;
  maxKB: number;
  w: number;
  h: number;
  label: string;
}

const SPECS: Record<string, { photo: Spec; sig: Spec }> = {
  ssc: {
    photo: { minKB: 20, maxKB: 50, w: 350, h: 450, label: 'SSC Photo (20–50 KB, 3.5×4.5 cm)' },
    sig: { minKB: 10, maxKB: 20, w: 400, h: 200, label: 'SSC Signature (10–20 KB, 4×2 cm)' },
  },
  upsc: {
    photo: { minKB: 20, maxKB: 300, w: 550, h: 700, label: 'UPSC Photo (20–300 KB, ≥350×350 px)' },
    sig: { minKB: 20, maxKB: 300, w: 550, h: 350, label: 'UPSC Signature (20–300 KB, ≥350×350 px)' },
  },
  neet: {
    photo: { minKB: 10, maxKB: 200, w: 413, h: 531, label: 'NEET Photo (10–200 KB, JPG)' },
    sig: { minKB: 4, maxKB: 30, w: 350, h: 150, label: 'NEET Signature (4–30 KB, JPG)' },
  },
  jee: {
    photo: { minKB: 10, maxKB: 200, w: 413, h: 531, label: 'JEE Photo (10–200 KB, JPG)' },
    sig: { minKB: 4, maxKB: 30, w: 350, h: 150, label: 'JEE Signature (4–30 KB, JPG)' },
  },
  cuet: {
    photo: { minKB: 10, maxKB: 200, w: 413, h: 531, label: 'CUET Photo (10–200 KB, JPG)' },
    sig: { minKB: 4, maxKB: 30, w: 350, h: 150, label: 'CUET Signature (4–30 KB, JPG)' },
  },
  gate: {
    photo: { minKB: 5, maxKB: 200, w: 480, h: 640, label: 'GATE Photo (5–200 KB, 480×640 px)' },
    sig: { minKB: 3, maxKB: 150, w: 560, h: 160, label: 'GATE Signature (3–150 KB, JPG)' },
  },
};

const examEl = document.getElementById('prc-exam') as HTMLSelectElement;
const typeEl = document.getElementById('prc-type') as HTMLSelectElement;
const fileEl = document.getElementById('prc-file') as HTMLInputElement;
const resultEl = document.getElementById('prc-result') as HTMLElement;
const verdictEl = document.getElementById('prc-verdict') as HTMLElement;
const detailsEl = document.getElementById('prc-details') as HTMLElement;
const fixBtn = document.getElementById('prc-fix') as HTMLButtonElement;

let currentFile: File | null = null;
let currentImg: HTMLImageElement | null = null;

async function analyze() {
  if (!currentFile || !currentImg) return;
  const exam = examEl.value;
  const docType = typeEl.value === 'sig' ? 'sig' : 'photo';
  const baseSpec = SPECS[exam][docType];
  const customKB = Number((document.getElementById('prc-custom-kb') as HTMLInputElement)?.value || 0);
  const spec = customKB > 0 ? { ...baseSpec, maxKB: customKB } : baseSpec;
  const kb = currentFile.size / 1024;
  const issues: string[] = [];

  if (kb < spec.minKB) issues.push(`Too small: ${kb.toFixed(1)} KB < ${spec.minKB} KB minimum`);
  if (kb > spec.maxKB) issues.push(`Too large: ${kb.toFixed(1)} KB > ${spec.maxKB} KB maximum`);
  if (currentFile.type !== 'image/jpeg') issues.push(`Format is ${currentFile.type || 'unknown'} (portals prefer JPG/JPEG)`);

  if (issues.length === 0) {
    verdictEl.textContent = 'PASS — Ready for upload!';
    verdictEl.style.background = 'rgba(22, 163, 74, 0.14)';
    verdictEl.style.color = '#15803d';
  } else {
    verdictEl.textContent = `REJECT RISK — ${issues.length} issue(s) found`;
    verdictEl.style.background = 'rgba(220, 38, 38, 0.12)';
    verdictEl.style.color = '#b91c1c';
  }

  detailsEl.textContent = [
    `Target Spec: ${spec.label}`,
    `Your File: ${currentFile.name}`,
    `Size: ${kb.toFixed(1)} KB`,
    `Dimensions: ${currentImg.naturalWidth} × ${currentImg.naturalHeight} px`,
    issues.length ? `\nIssues:\n- ${issues.join('\n- ')}` : '\nAll checks passed.',
  ].join('\n');

  resultEl.classList.remove('hidden');
}

fileEl.addEventListener('change', async () => {
  const file = fileEl.files?.[0];
  if (!file) return;
  currentFile = file;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    currentImg = img;
    URL.revokeObjectURL(url);
    analyze();
  };
  img.src = url;
});

[examEl, typeEl].forEach((el) => el.addEventListener('change', analyze));

fixBtn.addEventListener('click', async () => {
  if (!currentImg) return;
  const exam = examEl.value;
  const docType = typeEl.value === 'sig' ? 'sig' : 'photo';
  const baseSpec = SPECS[exam][docType];
  const customKB = Number((document.getElementById('prc-custom-kb') as HTMLInputElement)?.value || 0);
  const spec = customKB > 0 ? { ...baseSpec, maxKB: customKB } : baseSpec;

  const canvas = document.createElement('canvas');
  canvas.width = spec.w;
  canvas.height = spec.h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, spec.w, spec.h);
  ctx.drawImage(currentImg, 0, 0, spec.w, spec.h);

  let q = 0.92;
  let blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', q));
  while (blob.size / 1024 > spec.maxKB && q > 0.2) {
    q -= 0.08;
    blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', q));
  }

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${exam}-${docType}-fixed.jpg`;
  a.click();
  URL.revokeObjectURL(a.href);
});

import './site';

const aEl = document.getElementById('td-a') as HTMLTextAreaElement;
const bEl = document.getElementById('td-b') as HTMLTextAreaElement;
const outEl = document.getElementById('td-out') as HTMLElement;

function run() {
  const aLines = aEl.value.split(/\r?\n/);
  const bLines = bEl.value.split(/\r?\n/);
  const max = Math.max(aLines.length, bLines.length);
  const res: string[] = [];
  for (let i = 0; i < max; i++) {
    const la = aLines[i];
    const lb = bLines[i];
    if (la === lb) {
      res.push(`  ${la ?? ''}`);
    } else {
      if (la !== undefined) res.push(`- ${la}`);
      if (lb !== undefined) res.push(`+ ${lb}`);
    }
  }
  outEl.textContent = res.join('\n');
}

document.getElementById('td-run')?.addEventListener('click', run);
run();

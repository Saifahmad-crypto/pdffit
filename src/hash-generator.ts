import './site';

const fileEl = document.getElementById('hg-file') as HTMLInputElement;
const outEl = document.getElementById('hg-out') as HTMLElement;

async function digest(algo: string, buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

let lastSha256 = '';
const cmpEl = document.getElementById('hg-cmp') as HTMLInputElement;
const cmpRes = document.getElementById('hg-cmp-res') as HTMLElement;

function checkMatch() {
  const exp = cmpEl?.value.trim().toLowerCase();
  if (!exp || !lastSha256) { if (cmpRes) cmpRes.textContent = ''; return; }
  cmpRes.textContent = exp === lastSha256.toLowerCase() ? 'MATCH — File integrity verified.' : 'MISMATCH — Hash does not match!';
}
cmpEl?.addEventListener('input', checkMatch);

fileEl.addEventListener('change', async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const buf = await f.arrayBuffer();
  const [sha256, sha1, sha512] = await Promise.all([
    digest('SHA-256', buf),
    digest('SHA-1', buf),
    digest('SHA-512', buf),
  ]);
  lastSha256 = sha256;
  outEl.textContent = `File: ${f.name} (${f.size.toLocaleString()} bytes)\n\nSHA-256:\n${sha256}\n\nSHA-1:\n${sha1}\n\nSHA-512:\n${sha512}`;
  outEl.classList.remove('hidden');
  checkMatch();
});

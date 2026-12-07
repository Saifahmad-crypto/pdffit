import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src', 'i18n.ts'), 'utf8');

const dictPattern = /const (en|hi|es|fr|de|pt|ar|zh): Dict = \{([\s\S]*?)\n\};/g;
const dicts = new Map();
for (const match of source.matchAll(dictPattern)) dicts.set(match[1], match[2]);

const expected = ['en', 'hi', 'es', 'fr', 'de', 'pt', 'ar', 'zh'];
const problems = [];

for (const lang of expected) {
  if (!dicts.has(lang)) problems.push(`missing dictionary: ${lang}`);
}
if (!dicts.has('en')) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const keysOf = (body) => [...body.matchAll(/'([^']+)':/g)].map((match) => match[1]);
const enKeys = keysOf(dicts.get('en'));
const enSet = new Set(enKeys);

const duplicates = enKeys.filter((key, index) => enKeys.indexOf(key) !== index);
if (duplicates.length) problems.push(`en has duplicate keys: ${[...new Set(duplicates)].join(', ')}`);
if (!enSet.has('btn.cancel')) problems.push('en is missing btn.cancel');

for (const lang of expected) {
  if (lang === 'en' || !dicts.has(lang)) continue;
  const keys = keysOf(dicts.get(lang));
  const set = new Set(keys);
  const missing = [...enSet].filter((key) => !set.has(key));
  const extra = [...set].filter((key) => !enSet.has(key));
  const dupes = keys.filter((key, index) => keys.indexOf(key) !== index);

  if (missing.length) problems.push(`${lang} is missing keys: ${missing.join(', ')}`);
  if (extra.length) problems.push(`${lang} has keys not in en: ${extra.join(', ')}`);
  if (dupes.length) problems.push(`${lang} has duplicate keys: ${[...new Set(dupes)].join(', ')}`);
}

if (problems.length) {
  console.error('i18n check failed:\n' + problems.map((problem) => `  - ${problem}`).join('\n'));
  process.exit(1);
}

console.log(`i18n check passed: ${enSet.size} keys across ${expected.length} languages.`);

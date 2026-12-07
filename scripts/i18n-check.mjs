import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const languages = ['en', 'hi', 'es', 'fr', 'de', 'pt', 'ar', 'zh'];
const problems = [];
const dicts = new Map();

for (const lang of languages) {
  const file = path.join(root, 'src', 'i18n', `${lang}.ts`);
  if (!fs.existsSync(file)) {
    problems.push(`missing dictionary: ${lang}`);
    continue;
  }
  const source = fs.readFileSync(file, 'utf8');
  const match = new RegExp(`const ${lang}: Dict = \\{([\\s\\S]*?)\\n\\};`).exec(source);
  if (!match) {
    problems.push(`could not parse dictionary: ${lang}`);
    continue;
  }
  dicts.set(lang, match[1]);
}

const keysOf = (body) => [...body.matchAll(/'([^']+)':/g)].map((match) => match[1]);
const enBody = dicts.get('en');
if (!enBody) {
  console.error(problems.join('\n') || 'en dictionary is missing');
  process.exit(1);
}

const enKeys = keysOf(enBody);
const enSet = new Set(enKeys);

const duplicates = enKeys.filter((key, index) => enKeys.indexOf(key) !== index);
if (duplicates.length) problems.push(`en has duplicate keys: ${[...new Set(duplicates)].join(', ')}`);
if (!enSet.has('btn.cancel')) problems.push('en is missing btn.cancel');

for (const lang of languages) {
  const body = dicts.get(lang);
  if (lang === 'en' || !body) continue;

  const keys = keysOf(body);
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

console.log(`i18n check passed: ${enSet.size} keys across ${languages.length} languages.`);

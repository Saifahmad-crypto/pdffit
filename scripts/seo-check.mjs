import fs from 'node:fs';

const html = fs.readFileSync('dist/index.html', 'utf8');

const section = html.match(/<section class="page home-seo"[\s\S]*?<\/section>/);
if (!section) throw new Error('SEO section not found');
const text = section[0]
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
console.log('SEO section words:', text.split(' ').length);

const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
console.log('JSON-LD blocks:', ld.length);
for (const [, json] of ld) {
  const data = JSON.parse(json);
  console.log('  parsed OK:', data['@type'], data.name);
}

const tags = ['og:type', 'og:title', 'og:description', 'og:image', 'og:url', 'og:site_name', 'twitter:card', 'twitter:image'];
for (const tag of tags) {
  const match = html.match(new RegExp(`<meta[^>]*(?:property|name)="${tag}"[^>]*>`));
  console.log(`${tag}:`, match ? match[0].replace(/\s+/g, ' ').slice(0, 120) : 'MISSING');
}
const canonical = html.match(/<link rel="canonical"[^>]*>/);
console.log('canonical:', canonical ? canonical[0] : 'MISSING');
const title = html.match(/<title>([^<]*)<\/title>/);
console.log('title:', title?.[1], `(${title?.[1].length} chars)`);

// FAQ page: structured data must parse and match the visible questions.
const faqHtml = fs.readFileSync('dist/faq.html', 'utf8');
const faqLd = [...faqHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
for (const [, json] of faqLd) {
  const data = JSON.parse(json);
  const names = [...faqHtml.matchAll(/<summary[^>]*>([^<]*)<\/summary>/g)].map((m) => m[1].trim());
  const ldNames = data.mainEntity.map((question) => question.name);
  console.log('FAQ JSON-LD:', data['@type'], `(${ldNames.length} questions)`);
  console.log('  all match a visible summary:', ldNames.every((name) => names.includes(name)));
  console.log('  visible summaries:', names.length);
}

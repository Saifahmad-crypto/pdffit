/**
 * Generate tool pages from a shared template + per-tool config.
 * 
 * Reads tools/page-template.html and tools/config/<name>.config.js
 * and writes out <name>.html into the project root.
 * 
 * Run: node scripts/generate-tool-pages.js rubberStamp
 * 
 * NOTE: This script uses CommonJS require() because the project's Node
 * version may not fully support ESM file imports with absolute paths.
 */

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const templatePath = path.join(rootDir, 'tools', 'page-template.html');
const configDir = path.join(rootDir, 'tools', 'config');

/** Replace placeholders in template string with config values. */
function substitute(template, config) {
  let result = template;

  // Top-level metadata
  result = result.replace(/\$\{title\}/g, config.title);
  result = result.replace(/\$\{description\}/g, config.descText);
  result = result.replace(/\$\{canonicalUrl\}/g, `https://pdffit.vercel.app/${config.h1Key.replace('.', '-')}`);
  result = result.replace(/\$\{ogTitle\}/g, config.title);
  result = result.replace(/\$\{ogDescription\}/g, config.descText);
  result = result.replace(/\$\{ogUrl\}/g, `https://pdffit.vercel.app/${config.h1Key.replace('.', '-')}`);
  result = result.replace(/\$\{ogImage\}/g, 'https://pdffit.vercel.app/og-image.png?v=2');

  // FAQ JSON-LD
  const faqItems = config.faq.map(f => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: f.answer }
  }));
  const faqJson = JSON.stringify({ mainEntity: faqItems });
  result = result.replace(/\$\{faqJson\}/g, faqJson);

  // Eyebrow
  result = result.replace(/\$\{eyebrowKey\}/g, config.eyebrowKey);
  result = result.replace(/\$\{eyebrowText\}/g, config.eyebrowText);

  // H1
  result = result.replace(/\$\{h1Key\}/g, config.h1Key);
  result = result.replace(/\$\{h1Text\}/g, config.h1Text);

  // Description
  result = result.replace(/\$\{descKey\}/g, config.descKey);
  result = result.replace(/\$\{descText\}/g, config.descText);

  // Related tools
  let relatedHtml = '';
  if (config.relatedTools && config.relatedTools.length > 0) {
    relatedHtml = '<div class="related-tools"><h3 data-i18n="tools.related">Related tools</h3><ul>';
    for (const t of config.relatedTools) {
      const label = t.i18n ? `data-i18n="${t.i18n}"` : `"${t.name}"`;
      relatedHtml += `<li><a href="${t.href}" ${label}>${t.name}</a> — ${t.desc || ''}</li>`;
    }
    relatedHtml += '</ul></div>';
  }
  result = result.replace(/\$\{relatedToolsHtml\}/g, relatedHtml);

  // Tool module import + setup
  const modulePath = config.toolModule;
  const initObj = config.toolInit;
  let initCode = '';
  if (initObj) {
    const entries = Object.entries(initObj).filter(([_, v]) => v !== null && v !== undefined);
    if (entries.length > 0) {
      const idPairs = entries.map(([k, v]) => `'${k}': ${JSON.stringify(v)}`).join(', ');
      initCode = `const toolInit = ${JSON.stringify(initObj)};\n      const initMap = { ${idPairs} };\n      // Apply initMap to tool DOM elements as needed`;
    }
  }
  // Default import statement
  const importStmt = `<script type="module" src="${modulePath}.js"></script>`;
  const defaultSetup = initCode ? initCode : `<script type="module"> setupStamp('stamp'); </script>`;

  result = result.replace(/\$\{toolModuleImport\}/g, importStmt);
  result = result.replace(/\$\{toolSetupCode\}/g, defaultSetup);

  return result;
}

async function main() {
  const args = process.argv.slice(2);
  const toolName = args[1] || 'rubberStamp';

  // Read template
  let template = fs.readFileSync(templatePath, 'utf-8');

  // Read config (CommonJS require)
  let config;
  const configPath = path.join(configDir, `${toolName}.config.js`);
  try {
    config = require(configPath).toolConfigs ? require(configPath).toolConfigs[toolName] : require(configPath);
  } catch (e) {
    console.error(`❌ Config not found: ${configPath}`);
    console.error(e);
    process.exit(1);
  }

  if (!config) {
    console.error(`❌ Config entry not found for: ${toolName}`);
    process.exit(1);
  }

  // Substitute
  const generated = substitute(template, config);

  // Write output
  const outPath = path.join(rootDir, `${toolName}.html`);
  fs.writeFileSync(outPath, generated);
  console.log(`✅ Generated: ${outPath}`);

  // Also update the original rubber-stamp-pdf.html (the pilot) from the same source
  // by copying; we'll just verify it matches
  console.log(`   Output: ${outPath}`);
}

main().catch(e => {
  console.error('❌ Generation failed:', e);
  process.exit(1);
});
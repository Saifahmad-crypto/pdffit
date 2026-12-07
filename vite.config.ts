import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/**
 * Inlines small shared HTML partials so the header lives in one file while
 * every page still ships fully static markup (good for first paint and SEO).
 */
function htmlPartials() {
  const headerPath = fileURLToPath(new URL('partials/header.html', import.meta.url));
  return {
    name: 'pdffit-html-partials',
    transformIndexHtml(html: string) {
      if (!html.includes('<!-- include:header -->')) return html;
      return html.replace('<!-- include:header -->', readFileSync(headerPath, 'utf8'));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [htmlPartials()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: page('index.html'),
        about: page('about.html'),
        privacy: page('privacy.html'),
        faq: page('faq.html'),
        tools: page('tools.html'),
      },
    },
  },
});

import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  base: './',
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
        'merge-pdf': page('merge-pdf.html'),
        'split-pdf': page('split-pdf.html'),
        'page-manager': page('page-manager.html'),
        'image-to-pdf': page('image-to-pdf.html'),
        'pdf-to-image': page('pdf-to-image.html'),
        'image-compressor': page('image-compressor.html'),
      },
    },
  },
});

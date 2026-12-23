import { defineConfig } from 'vite';

// Relative base keeps the build portable: it works at the domain root, under
// the GitHub Pages project sub-path (/sunrain-harbor/), and from local preview.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
});

import { resolve } from 'path';
export default {
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, target: 'es2022', rollupOptions: { input: { index: resolve(__dirname, 'index.html'), film: resolve(__dirname, 'film.html'), still: resolve(__dirname, 'still.html'), lookdev: resolve(__dirname, 'lookdev.html') } } },
  server: { port: 5199, host: true },
};

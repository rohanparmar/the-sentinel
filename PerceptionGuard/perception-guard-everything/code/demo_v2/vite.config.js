import { resolve } from 'path';
export default {
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, target: 'es2022', rollupOptions: { input: { index: resolve(__dirname, 'index.html'), film: resolve(__dirname, 'film.html'), still: resolve(__dirname, 'still.html'), lookdev: resolve(__dirname, 'lookdev.html'), sentinel: resolve(__dirname, 'sentinel.html') } } },
  server: { port: 5199, host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:8787', '/frames': 'http://127.0.0.1:8787', '/policy.json': 'http://127.0.0.1:8787' } },
};

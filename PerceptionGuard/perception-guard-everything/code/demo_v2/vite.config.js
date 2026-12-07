import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const rootDir = fileURLToPath(new URL('.', import.meta.url));
export default {
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, target: 'es2022', rollupOptions: { input: { index: resolve(rootDir, 'index.html'), film: resolve(rootDir, 'film.html'), still: resolve(rootDir, 'still.html'), lookdev: resolve(rootDir, 'lookdev.html'), sentinel: resolve(rootDir, 'sentinel.html') } } },
  server: { port: 5199, host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:8787', '/frames': 'http://127.0.0.1:8787', '/policy.json': 'http://127.0.0.1:8787' } },
};

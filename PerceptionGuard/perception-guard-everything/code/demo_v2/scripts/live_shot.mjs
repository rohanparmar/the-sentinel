// node scripts/live_shot.mjs out.png "index.html?virtual=1&rung=A3&guard=1" 6.2 [more triples]
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => { const p = path.join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); });
await new Promise((r) => server.listen(0, r));
const jobs = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
for (let i = 0; i < jobs.length; i += 3) {
  const [out, qs, t] = [jobs[i], jobs[i + 1], +jobs[i + 2]]; const t0 = Date.now();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { const s = m.text(); if (!s.includes('Interleaved')) console.log('  [page]', s.slice(0, 300)); });
  page.on('pageerror', (e) => console.error('  pageerror', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/${qs}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  const tt = Date.now(); await page.evaluate((t) => { window.__step(t - 0.05); window.__step(0.05); }, t); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); console.log('  step+raf', Date.now() - tt, 'ms');
  await page.screenshot({ path: out, timeout: 180000 });
  await page.close();
  console.log(out, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await browser.close(); server.close();

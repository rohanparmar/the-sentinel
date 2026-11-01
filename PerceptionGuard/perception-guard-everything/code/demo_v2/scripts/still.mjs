// node scripts/still.mjs out.png "shot=wide&ss=2"
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.gltf': 'model/gltf+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.css': 'text/css' };
const server = http.createServer((req, res) => { const p = path.join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); });
await new Promise((r) => server.listen(0, r));
const jobs = process.argv.slice(2); // pairs: out query
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
for (let i = 0; i < jobs.length; i += 2) {
  const [out, qs] = [jobs[i], jobs[i + 1]]; const t0 = Date.now();
  const ss = +(new URLSearchParams(qs).get('ss') || 2);
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: ss });
  page.on('console', (m) => console.log('  [page]', m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.error('  pageerror', e.message));
  const pth = qs.includes(".html") ? qs : "lookdev.html?" + qs; await page.goto(`http://127.0.0.1:${server.address().port}/${pth}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await page.screenshot({ path: out });
  await page.close();
  console.log(out, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await browser.close(); server.close();

// Deterministic frame capture: headless Chrome (SwiftShader software GL) + Playwright.
// Usage (demo_v2, after `npx vite build`): node scripts/capture.mjs [--from 0] [--to 1649] [--frames 0,150,420] [--out ../out/frames] [--workers 3]
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const from = +(args.from ?? 0), to = +(args.to ?? 1409);
const frames = args.frames ? args.frames.split(',').map(Number) : Array.from({ length: to - from + 1 }, (_, i) => from + i);
const outDir = path.resolve(root, args.out ?? '/workspace/tmp/frames');
const workers = +(args.workers ?? 3);
// resumable: skip frames that already exist (unless --force)
if (!args.force) { const before = frames.length; for (let i = frames.length - 1; i >= 0; i--) if (fs.existsSync(path.join(path.resolve(root, args.out ?? '/workspace/tmp/frames'), `${args.prefix ?? ''}${String(frames[i]).padStart(5, '0')}.png`))) frames.splice(i, 1); console.log(`skipping ${before - frames.length} existing frames`); }
const prefix = args.prefix ?? '';
fs.mkdirSync(outDir, { recursive: true });

// tiny static server for dist/
const dist = path.join(root, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
});
await new Promise((r) => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/index.html?film=1${args.qs ? '&' + args.qs : ''}`;

const exe = process.env.CHROME || '/usr/bin/google-chrome';
const launchArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--hide-scrollbars', '--font-render-hinting=none', '--num-raster-threads=1', '--disable-partial-raster', '--disable-lcd-text'];
const chunks = Array.from({ length: workers }, (_, w) => frames.filter((_, i) => i % workers === w));
const t0 = Date.now();
let done = 0;
await Promise.all(chunks.map(async (list) => {
  if (!list.length) return;
  let browser, page;
  const open = async () => {
    try { if (browser) await browser.close(); } catch {}
    browser = await chromium.launch({ executablePath: exe, args: launchArgs });
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) console.error('console', m.text()); });
    await page.goto(url);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
    // warm-up: first composite after load can differ by 1 LSB (glyph/raster caches); render + screenshot once and discard
    await page.evaluate((n) => window.renderFrame(n), list[0]);
    await page.screenshot({ timeout: 180000 });
  };
  await open();
  for (const n of list) {
    const file = path.join(outDir, `${prefix}${String(n).padStart(5, '0')}.png`);
    for (let attempt = 0; ; attempt++) {
      try {
        const tf = Date.now(); await page.evaluate((n) => window.renderFrame(n), n); if (args.verbose) console.log(n, Date.now() - tf, 'ms');
        // settle: a throw-away screenshot forces a full composite of the new DOM state; the second one is deterministic
        if (!args.nosettle) await page.screenshot({ timeout: 180000 });
        await page.screenshot({ path: file + '.tmp.png', timeout: 180000 });
        fs.renameSync(file + '.tmp.png', file);
        break;
      } catch (e) {
        console.error(`frame ${n} attempt ${attempt} failed: ${e.message.split('\n')[0]}`);
        if (attempt >= 2) throw e;
        await open(); // relaunch browser + page (the old one may be closed/crashed)
      }
    }
    done++;
    if (done % 50 === 0) console.log(`${done}/${frames.length} frames · ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
  }
  await browser.close();
}));
console.log(`captured ${frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${outDir}`);
server.close();

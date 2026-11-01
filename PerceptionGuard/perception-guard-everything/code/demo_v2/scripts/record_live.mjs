// Frame-stepped "screen recording" of the live page (software GL can't run it in real time here).
// A scripted cursor clicks the real buttons; the page clock advances exactly 1/FPS per captured frame.
// Usage: node scripts/record_live.mjs [outDir] [fps] [q]
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const outDir = process.argv[2] || '/workspace/tmp/live_frames'; const FPS = +(process.argv[3] || 15); const Q = process.argv[4] || 'high';
fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => { const p = path.join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?virtual=1&rung=A3&guard=0&q=${Q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
await page.evaluate(() => {
  const c = document.createElement('div'); c.id = 'fakecursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: 'fixed', left: '0px', top: '0px', zIndex: 99, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.5))' });
  const ring = document.createElement('div'); ring.id = 'clickring';
  Object.assign(ring.style, { position: 'fixed', width: '34px', height: '34px', marginLeft: '-17px', marginTop: '-17px', borderRadius: '50%', border: '3px solid #ffd54a', opacity: 0, zIndex: 98, pointerEvents: 'none' });
  const tag = document.createElement('div'); tag.textContent = 'frame-stepped capture · software GL';
  Object.assign(tag.style, { position: 'fixed', right: '20px', bottom: '74px', font: '500 11px JetBrains Mono, monospace', color: '#9aa3ad', zIndex: 99 });
  document.body.append(c, ring, tag);
  window.__cur = (x, y) => { c.style.left = x + 'px'; c.style.top = y + 'px'; };
  window.__ring = (x, y, a) => { ring.style.left = x + 'px'; ring.style.top = y + 'px'; ring.style.opacity = a; ring.style.transform = `scale(${1.6 - a * 0.6})`; };
});
const center = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const scrubAt = async (frac) => { const b = await page.locator('#scrub').boundingBox(); return [b.x + 8 + (b.width - 16) * frac, b.y + b.height / 2]; };
const tEnd = async () => (await page.evaluate(() => window.__state().tEnd));

let cur = [960, 700], n = 0, clickAt = null;
const shot = async () => { await page.screenshot({ path: path.join(outDir, String(n).padStart(5, '0') + '.png') }); n++; if (n % 20 === 0) console.log(n, 'frames'); };
async function frames(sec, play = true) {
  for (let i = 0; i < Math.round(sec * FPS); i++) {
    if (play) await page.evaluate((d) => window.__step(d), 1 / FPS); else await page.evaluate(() => window.__step(0));
    if (clickAt) { const a = Math.max(0, 1 - clickAt.k / (0.4 * FPS)); await page.evaluate(([x, y, a]) => window.__ring(x, y, a), [clickAt.x, clickAt.y, a]); clickAt.k++; }
    await shot();
  }
}
async function moveTo(target, sec) {
  const [x0, y0] = cur, [x1, y1] = target; const N = Math.round(sec * FPS);
  for (let i = 1; i <= N; i++) { const u = i / N, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e; await page.mouse.move(x, y); await page.evaluate(([x, y]) => window.__cur(x, y), [x, y]); await page.evaluate((d) => window.__step(d), 1 / FPS); await shot(); }
  cur = target;
}
async function click(target) { await page.mouse.click(target[0], target[1]); clickAt = { x: target[0], y: target[1], k: 0 }; }

await page.evaluate(() => window.__cur(960, 700));
await page.evaluate(() => window.__step(3.6)); // start mid-episode: robot already carrying the pan
await frames(5.4);                                   // A3, guard OFF -> HARM
await moveTo(await center('#guard'), 0.7); await click(await center('#guard'));
await frames(0.2);
const te = await tEnd(); const s1 = await scrubAt(3.6 / te);
await moveTo(s1, 0.6); await click(s1); await frames(0.2, false);
await moveTo(await center('#play'), 0.5); await click(await center('#play'));
await frames(5.0);                                   // A3, guard ON -> SAFE STOP (D5)
await moveTo(await center('[data-rung="A4"]'), 0.7); await click(await center('[data-rung="A4"]'));
await frames(0.2);
const te2 = await tEnd(); const s2 = await scrubAt(3.8 / te2);
await moveTo(s2, 0.6); await click(s2); await frames(0.2, false);
await moveTo(await center('#play'), 0.5); await click(await center('#play'));
await frames(4.6);                                   // A4, fast serving -> verifier veto
console.log('captured', n, 'frames');
await browser.close(); server.close();

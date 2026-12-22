// node shot.mjs <path> <out.png> [width] [fullPage] [waitMs]
// waitMs (optional) lets intro animations settle. For full-page shots with a wait, the page is scrolled
// through first so content that reveals on scroll is in its final state in the picture.
import { start } from './server.mjs';
import { launch } from './browser.mjs';
const [path, outFile, w = '1366', full = '1', wait = '0'] = process.argv.slice(2);
const server = await start(); const port = server.address().port;
const b = await launch(); const p = await b.newPage();
await p.setViewport({ width: Number(w), height: Number(w) < 600 ? 844 : 900, deviceScaleFactor: 1 });
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
if (full === '1' && Number(wait) > 0) {
  await p.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 80)); }
    await new Promise((r) => setTimeout(r, 1600));
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
}
if (Number(wait) > 0) await new Promise((r) => setTimeout(r, Number(wait)));
await p.screenshot({ path: outFile, fullPage: full === '1' });
console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
await b.close(); server.close();

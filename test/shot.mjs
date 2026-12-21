// node shot.mjs <path> <out.png> [width] [fullPage]
import { start } from './server.mjs';
import { launch } from './browser.mjs';
const [path, outFile, w = '1366', full = '1'] = process.argv.slice(2);
const server = await start(); const port = server.address().port;
const b = await launch(); const p = await b.newPage();
await p.setViewport({ width: Number(w), height: Number(w) < 600 ? 844 : 900, deviceScaleFactor: 1 });
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: outFile, fullPage: full === '1' });
console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
await b.close(); server.close();

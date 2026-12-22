// Records the 3D ball joint on the spare-parts home page at a steady 30 fps: intro assembly,
// swivel, a drag, take apart and put back. The page clock is stepped per frame (?frames=1),
// so the video is smooth even on a software renderer.
// Run: DEMO_DEPS=/path node record-parts-3d.mjs [out.mp4]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { start } from './server.mjs';
import { launch } from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || join(here, '..', 'ekran-goruntuleri', '61-yedekparca-3d-rotil.mp4');
const work = mkdtempSync(join(tmpdir(), 'rec-parts-'));
const FPS = 30;
const server = await start();
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 760, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${server.address().port}/parts/index.html?frames=1`, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => typeof window.__rotil3dStep === 'function');
await page.addStyleTag({ content: '.wa { display: none !important; }' }); // keep the floating button out of the clip
const clip = await (await page.$('.hero-fig')).boundingBox();
const region = { x: Math.floor(clip.x) - 1, y: Math.floor(clip.y) - 1, width: Math.ceil(clip.width) + 2, height: Math.ceil(clip.height) + 2 };
let n = 0;
const shoot = async () => { await page.screenshot({ path: join(work, `f${String(n++).padStart(5, '0')}.png`), clip: region }); };
const run = async (seconds, each) => { for (let i = 0; i < Math.round(seconds * FPS); i++) { if (each) await each(i); await page.evaluate((dt) => window.__rotil3dStep(dt), 1 / FPS); await shoot(); } };

await run(6.5);                                            // intro assembly, then the stud swivels
const box = await (await page.$('.hero3d-canvas')).boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await page.mouse.move(cx, cy); await page.mouse.down();
await run(1.2, async (i) => page.mouse.move(cx - i * 7, cy + Math.sin(i / 8) * 8));
await page.mouse.up();
await run(1.5);
await page.click('[data-hero3d-toggle]');
await run(3.2);
await page.click('[data-hero3d-toggle]');
await run(3.0);
await browser.close(); server.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(work, 'f%05d.png'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', out]);
console.log(`${n} frames at ${FPS} fps -> ${out}`);

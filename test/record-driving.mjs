// Records a short screen video of the driving demo's animations.
// Run: DEMO_DEPS=/path node record-driving.mjs [out.mp4]
// Desktop 1366x800: hero road ~4.5 s, scroll to packages, Teens -> Adults, scroll to pickup areas.
// Then 390x844 mobile: the road card and the sliding Call/Start bar. Frames come from the Chrome
// screencast with their real timestamps, so the video plays at true speed.
import { mkdtempSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { start } from './server.mjs';
import { launch } from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || join(here, '..', 'ekran-goruntuleri', '44-surucu-animasyon.mp4');
const work = mkdtempSync(join(tmpdir(), 'rec-driving-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await start();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

// Smooth, eased scroll driven by requestAnimationFrame (scroll-behavior on the page is bypassed).
const glide = (page, to, ms) => page.evaluate((to, ms) => new Promise((done) => {
  const from = window.scrollY; const target = typeof to === 'number' ? to : document.querySelector(to).getBoundingClientRect().top + window.scrollY - 90;
  const t0 = performance.now();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  (function step(now) { const t = Math.min(1, (now - t0) / ms); window.scrollTo({ top: from + (target - from) * ease(t), behavior: 'instant' }); if (t < 1) requestAnimationFrame(step); else done(); })(t0);
}), to, ms);

async function record(name, width, height, script) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(base + '/driving/', { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.removeItem('halvern-lang'); return document.fonts.ready; });
  await page.reload({ waitUntil: 'networkidle0' });
  const cdp = await page.createCDPSession();
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ data: f.data, t: f.metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* session closing */ }
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  const t0 = Date.now();
  await script(page);
  const wall = (Date.now() - t0) / 1000;
  await cdp.send('Page.stopScreencast');
  await page.close();
  // Write frames + a concat list holding each frame's real duration.
  const dir = join(work, name);
  execFileSync('mkdir', ['-p', dir]);
  let list = 'ffconcat version 1.0\n';
  frames.forEach((f, i) => {
    const file = join(dir, `f${String(i).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1] ? frames[i + 1].t : frames[0].t + wall;
    list += `file '${file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`;
  });
  list += `file '${join(dir, `f${String(frames.length - 1).padStart(5, '0')}.jpg`)}'\n`;
  writeFileSync(join(dir, 'list.txt'), list);
  console.log(`${name}: ${frames.length} frames over ${wall.toFixed(1)} s`);
  return join(dir, 'list.txt');
}

const desktop = await record('desktop', 1366, 800, async (page) => {
  await sleep(4500);                         // hero: car passes "Step 1 · Permit", step 1 lights up
  await glide(page, '#packages', 1500);
  await sleep(700);
  await page.click('#packages [data-audience-btn=adult]');
  await sleep(1400);
  await glide(page, '#areas', 1300);         // exit signs flip down into place
  await sleep(1500);
});
const mobile = await record('mobile', 390, 844, async (page) => {
  await sleep(300);
  await glide(page, '.route', 1200);         // Call/Start bar slides in as the hero buttons leave
  await sleep(2600);
});

const vf = 'setsar=1,fps=25,format=yuv420p';
const segD = join(work, 'd.mp4'); const segM = join(work, 'm.mp4');
const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p'];
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', desktop, '-vf', `scale=1366:800,${vf}`, ...enc, segD]);
// Mobile frames sit centred on a graphite 1366x800 canvas, scaled to full height.
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', mobile, '-vf', `scale=-2:800,pad=1366:800:(ow-iw)/2:0:color=0x1B1F24,${vf}`, ...enc, segM]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', segD, '-i', segM, '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]', '-map', '[v]', ...enc, '-movflags', '+faststart', out]);
await browser.close();
server.close();
rmSync(work, { recursive: true, force: true });
const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
console.log(`wrote ${out}: ${Number(dur).toFixed(1)} s, ${(statSync(out).size / 1048576).toFixed(2)} MB`);

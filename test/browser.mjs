// Headless Chromium for tests. Dependencies come from ./node_modules (npm install),
// or from the folder in DEMO_DEPS when node_modules can't live next to the tests.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const base = process.env.DEMO_DEPS ? join(process.env.DEMO_DEPS, 'x.js') : import.meta.url;
const req = createRequire(base);
const load = async (name) => (await import(pathToFileURL(req.resolve(name)).href)).default;
export async function launch() {
  const chromium = await load('@sparticuz/chromium');
  const puppeteer = await load('puppeteer-core');
  return puppeteer.launch({ args: [...chromium.args, '--font-render-hinting=none'], executablePath: await chromium.executablePath(), headless: true });
}

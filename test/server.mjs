// Tiny static server for local testing. Serves each demo's dist/ under its own path
// and a fake form backend at POST /api/quote and /api/contact (status chosen by ?status=).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
import { readdirSync, existsSync } from 'node:fs';
// Every top-level demo folder with a dist/ is served under /<folder>/.
const mounts = Object.fromEntries(readdirSync(root).filter((d) => existsSync(join(root, d, 'dist'))).map((d) => [`/${d}/`, `${d}/dist`]));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json', '.png': 'image/png' };
export const received = [];
export function start(port = 0) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      let size = 0; req.on('data', (c) => (size += c.length));
      req.on('end', () => {
        received.push({ path: url.pathname, size, type: req.headers['content-type'] });
        const status = Number(url.searchParams.get('status') || process.env.API_STATUS || 200);
        res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: status < 400 }));
      });
      return;
    }
    const mount = Object.keys(mounts).find((m) => url.pathname.startsWith(m));
    if (!mount) { res.writeHead(404); return res.end('not found'); }
    let file = join(root, mounts[mount], decodeURIComponent(url.pathname.slice(mount.length)));
    try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); } catch {}
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(body);
    } catch {
      try { const nf = await readFile(join(root, mounts[mount], '404.html')); res.writeHead(404, { 'content-type': types['.html'] }); res.end(nf); }
      catch { res.writeHead(404); res.end('not found'); }
    }
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}

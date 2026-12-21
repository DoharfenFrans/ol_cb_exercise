// Zero-dependency static file server. Usage: node server.js [port]  (PORT env also works)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const base = process.env.SERVE_SRC === '1' || !fs.existsSync(path.join(dist, 'index.html')) ? root : dist;
const port = Number(process.argv[2] || process.env.PORT || 5173);
const host = process.env.HOST || '127.0.0.1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const ALLOW_DIRS = base === root ? ['src', 'index.html'] : [''];

export function resolveFile(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath.split('?')[0]); } catch { return null; }
  if (p === '/' || p === '') p = '/index.html';
  const full = path.normalize(path.join(base, p));
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  if (base === root) {
    const rel = path.relative(root, full).split(path.sep)[0];
    if (!ALLOW_DIRS.includes(rel)) return null;
  }
  return full;
}

export const server = http.createServer((req, res) => {
  const file = resolveFile(req.url || '/');
  if (!file || req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(404).end('Not found'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(port, host, () => {
    console.log(`Exercise is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/  (serving ${path.relative(root, base) || 'source'})`);
    console.log('Press Ctrl+C to stop.');
  });
}

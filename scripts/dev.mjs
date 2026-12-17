// Local server: serves public/ and runs api/**/*.js handlers the way Vercel does (Web Request → Response).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3000);
// Same exact-path rewrites as Vercel (vercel.json), e.g. / → /traffic/. Re-read on each request.
const rewrites = () => JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).rewrites || [];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    for (const r of rewrites()) if (url.pathname === r.source) url.pathname = r.destination;
    if (url.pathname.startsWith('/api/')) {
      const file = path.join(root, url.pathname.replace(/\/+$/, '') + '.js');
      if (!file.startsWith(path.join(root, 'api') + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end('not found'); return; }
      const mod = await import(pathToFileURL(file).href + '?t=' + fs.statSync(file).mtimeMs);
      const handler = mod[req.method] || mod.default;
      const out = await handler(new Request(url, { method: req.method }));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, 'public', rel);
    if (!file.startsWith(path.join(root, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end(String(err));
  }
}).listen(PORT, () => console.log(`Channels on http://localhost:${PORT}/ (/traffic/, /sky/)`));

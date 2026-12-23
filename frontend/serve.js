// Zero-dependency static file server for the frontend (default http://localhost:5173).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.argv[2] ?? 5173);
const ROOT = import.meta.dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  const allowed = file.startsWith(ROOT) && TYPES[extname(file)] && !file.endsWith('serve.js');
  try {
    if (!allowed) throw new Error('not served');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] }).end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Frontend on http://localhost:${PORT}`));

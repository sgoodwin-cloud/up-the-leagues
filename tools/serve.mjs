// Serves the app the way GitHub Pages does, under /up-the-leagues/.
// To try the app on this computer: node tools/serve.mjs
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const BASE = '/up-the-leagues/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};

// change(file, body) can alter a file before it's sent, for testing updates.
export async function startServer({ port = 0, change = (file, body) => body } = {}) {
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = pathname === BASE ? 'index.html' : decodeURIComponent(pathname.slice(BASE.length));
    const path = resolve(root, file);
    try {
      if (!pathname.startsWith(BASE) || !path.startsWith(root + sep)) throw new Error('Outside the app');
      const body = change(file, await readFile(path));
      response.writeHead(200, {
        'content-type': TYPES[extname(path)] ?? 'text/plain; charset=utf-8',
        'cache-control': 'max-age=600',
      });
      response.end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  await new Promise((ready) => server.listen(port, '127.0.0.1', ready));
  return {
    url: `http://localhost:${server.address().port}${BASE}`,
    close: () => new Promise((closed) => {
      server.close(closed);
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await startServer({ port: 8000 });
  console.log(`Open ${url}`);
}

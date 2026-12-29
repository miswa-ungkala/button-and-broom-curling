// Tiny static server for local play: `node serve.ts`, then open the URL.
// Serves this directory only; the game needs no server and no network.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/plain',
};
const port = Number(process.env.PORT ?? 8080);
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]))
    .replace(/^(\.\.[/\\])+/, '');
  const rel = path === '/' || path === '/game' || path === '/game/' ? 'game/index.html' : path;
  try {
    const body = await readFile(join(here, rel));
    res.writeHead(200, { 'content-type': types[extname(rel)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}).listen(port, () => console.log(`BUTTON & BROOM at http://localhost:${port}/game/`));

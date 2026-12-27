// Servidor simples para testar no computador: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('.', import.meta.url));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arq = normalize(join(raiz, p.endsWith('/') ? p + 'index.html' : p));
    if (!arq.startsWith(raiz.endsWith(sep) ? raiz : raiz + sep)) throw 0;
    const corpo = await readFile(arq);
    res.writeHead(200, { 'Content-Type': `${TIPOS[extname(arq)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' }).end(corpo);
  } catch { res.writeHead(404).end('Não encontrado'); }
}).listen(5173, '127.0.0.1', () => console.log('http://localhost:5173'));

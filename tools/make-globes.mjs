#!/usr/bin/env node
// Render the snow globes behind the wish cards: node tools/make-globes.mjs [elf ...]
// Opens dev/globe.html in headless Chrome and saves assets/wish/<id>-<scene>-<thing>.jpg (1080x1920).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['elf', 'reindeer', 'santa', 'grouch'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const server = createServer(async (q, r) => {
  try {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
    const body = await readFile(join(root, p));
    r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(body);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => server.listen(8126, '127.0.0.1', r));
const profile = mkdtempSync(join(tmpdir(), 'globe-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--hide-scrollbars', '--remote-debugging-port=9336', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let url;
  for (let i = 0; i < 50 && !url; i++) { await sleep(200); try { url = (await (await fetch('http://127.0.0.1:9336/json')).json()).find((t) => t.type === 'page').webSocketDebuggerUrl; } catch { /* starting */ } }
  const ws = new WebSocket(url); await new Promise((r) => { ws.onopen = r; });
  let n = 0; const wait = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait.get(d.id)(d.result); else if (d.method === 'Runtime.exceptionThrown') console.error(d.params.exceptionDetails.exception?.description); };
  const send = (method, params = {}) => new Promise((ok) => { wait.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  await send('Runtime.enable'); await send('Page.enable');
  for (const id of ids) for (const scene of ['night', 'aurora', 'golden']) for (const thing of ['tree', 'cabin', 'mailbox', 'lantern']) {
    const query = `?c=${id}&s=${scene}&o=${thing}`;
    await send('Page.navigate', { url: `http://127.0.0.1:8126/dev/globe.html${query}` });
    for (let i = 0; i < 80; i++) { await sleep(250); if ((await ev('document.title')) === 'done' && (await ev('location.search')) === query) break; }
    const data = await ev("document.querySelector('canvas').toDataURL('image/jpeg', .9)");
    writeFileSync(join(root, 'assets/wish', `${id}-${scene}-${thing}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    console.log(`wrote assets/wish/${id}-${scene}-${thing}.jpg`, 'plate', await ev('JSON.stringify(plateAt)'));
  }
} finally { chrome.kill(); server.close(); await sleep(300); rmSync(profile, { recursive: true, force: true }); process.exit(); }

// Capture the exact server HTML a real browser receives (JavaScript disabled, so no hydration).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const [siteKey, origin, concArg] = process.argv.slice(2);
const CONC = Number(concArg || 3);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'mirror', siteKey);
const state = JSON.parse(fs.readFileSync(path.join(OUT, '_crawl-state.json'), 'utf8'));
const urls = Object.keys(state.done);

const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const browser = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });

import crypto from 'node:crypto';
function relFor(u) {
  const url = new URL(u);
  const p = url.pathname;
  let r = p.replace(/^\/+/, '');
  if (!r || r.endsWith('/')) r += 'index.html';
  else if (!/\.[a-z0-9]{1,8}$/i.test(r)) r += '/index.html';
  if (url.search) r = r.replace(/index\.html$/, '') + 'index__q' + crypto.createHash('sha1').update(url.search).digest('hex').slice(0, 10) + '.html';
  return path.join('_server', r);
}
const manifest = {};
let i = 0, ok = 0;
async function worker() {
  while (i < urls.length) {
    const u = urls[i++];
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: 1440, height: 900 });
    try {
      await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 40000 });
      const html = await page.content();
      const dest = path.join(OUT, relFor(u));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, html);
      manifest[u] = relFor(u).split(path.sep).join('/');
      ok++;
    } catch (e) { console.log('ERR', u, e.message.slice(0, 80)); }
    await page.close();
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
fs.writeFileSync(path.join(OUT, '_server-manifest.json'), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({ site: siteKey, saved: ok, total: urls.length }));
await browser.disconnect();

// Full-site mirror crawler: rendered DOM + every network response + screenshots.
// Usage: node crawl.mjs <siteKey> <origin> <seedFile> [concurrency]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';

const [siteKey, origin, seedFile, concArg] = process.argv.slice(2);
if (!siteKey || !origin || !seedFile) {
  console.error('usage: node crawl.mjs <siteKey> <origin> <seedFile> [concurrency]');
  process.exit(1);
}
const CONC = Number(concArg || 3);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'mirror', siteKey);
const SHOTS = path.join(ROOT, 'shots', siteKey);
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const host = new URL(origin).hostname;
const seeds = fs.readFileSync(seedFile, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);

const statePath = path.join(OUT, '_crawl-state.json');
let state = { done: {}, assets: {}, failed: {}, external: {}, api: [] };
if (fs.existsSync(statePath)) state = JSON.parse(fs.readFileSync(statePath, 'utf8'));

const saveState = () => fs.writeFileSync(statePath, JSON.stringify(state, null, 1));

function safePath(urlStr) {
  const u = new URL(urlStr);
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith('/')) p += 'index.html';
  else if (!/\.[a-z0-9]{1,8}$/i.test(p)) p += '/index.html';
  p = p.replace(/^\/+/, '');
  return p;
}
function extPath(urlStr) {
  const u = new URL(urlStr);
  let p = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  if (!p) p = 'index';
  if (u.search) p += '__' + crypto.createHash('sha1').update(u.search).digest('hex').slice(0, 10);
  return path.join('_ext', u.hostname, p);
}
function localFor(urlStr) {
  const u = new URL(urlStr);
  if (u.hostname === host || u.hostname === 'www.' + host) {
    const p = safePath(urlStr);
    if (u.search) return '/' + p + '__' + crypto.createHash('sha1').update(u.search).digest('hex').slice(0, 10);
    return '/' + p;
  }
  return '/' + extPath(urlStr).split(path.sep).join('/');
}

const contentTypeExt = (ct, url) => {
  ct = (ct || '').split(';')[0].trim().toLowerCase();
  const map = {
    'text/html': '.html', 'text/css': '.css', 'application/javascript': '.js', 'text/javascript': '.js',
    'application/json': '.json', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp',
    'image/avif': '.avif', 'image/svg+xml': '.svg', 'image/gif': '.gif', 'image/x-icon': '.ico',
    'font/woff2': '.woff2', 'font/woff': '.woff', 'font/ttf': '.ttf', 'application/font-woff2': '.woff2',
    'text/plain': '.txt', 'application/xml': '.xml', 'text/xml': '.xml', 'application/manifest+json': '.webmanifest',
    'video/mp4': '.mp4', 'application/pdf': '.pdf'
  };
  if (map[ct]) return map[ct];
  const m = new URL(url).pathname.match(/\.([a-z0-9]{1,8})$/i);
  return m ? '.' + m[1].toLowerCase() : '';
};

const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const browser = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });

const seedUrls = seeds.map(s => new URL(s, origin).href).filter(u => new URL(u).hostname === host || new URL(u).hostname === 'www.' + host);
const queue = [...seedUrls];
const seen = new Set(seedUrls);
state.failed = {};
const results = [];

async function saveResponse(resp) {
  const url = resp.url();
  if (!/^https?:/.test(url)) return;
  const status = resp.status();
  if (status >= 300 && status < 400) return;
  const req = resp.request();
  if (req.resourceType() === 'preflight') return;
  const headers = resp.headers();
  const ct = headers['content-type'] || '';
  let buf;
  try { buf = await resp.buffer(); } catch { return; }
  if (!buf || !buf.length) return;
  const isText = /text|javascript|json|xml|svg/.test(ct);
  let rel;
  const u = new URL(url);
  if (u.hostname === host || u.hostname === 'www.' + host) rel = safePath(url);
  else rel = extPath(url);
  // strip query from stored path for same-origin assets, keep hash suffix if query
  if (u.search && (u.hostname === host || u.hostname === 'www.' + host)) {
    const e = contentTypeExt(ct, url);
    rel = rel.replace(/(\/index\.html)?$/, '') + '__' + crypto.createHash('sha1').update(u.search).digest('hex').slice(0, 10) + e;
  }
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (isText) fs.writeFileSync(dest, buf.toString('utf8'));
  else fs.writeFileSync(dest, buf);
  state.assets[url] = { rel, ct, status, bytes: buf.length };
  if (u.hostname !== host && u.hostname !== 'www.' + host) state.external[u.hostname] = (state.external[u.hostname] || 0) + 1;
  const rt = req.resourceType();
  if ((rt === 'xhr' || rt === 'fetch') && !state.api.find(a => a.url === url)) {
    state.api.push({ url, method: req.method(), status, ct });
  }
}

async function crawlOne(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  const pending = new Set();
  page.on('response', r => { const p = saveResponse(r).catch(() => {}); pending.add(p); p.finally(() => pending.delete(p)); });
  let ok = false;
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
    ok = true;
  } catch (e) {
    console.error('goto1 fail', url, e.message);
    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); ok = true; } catch (e2) { console.error('goto2 fail', url, e2.message); }
  }
  if (!ok) { await page.close(); return { url, ok: false }; }
  await new Promise(r => setTimeout(r, 1200));
  // scroll to trigger lazy content
  try {
    await page.evaluate(async () => {
      const step = Math.round(window.innerHeight * 0.8);
      const max = Math.min(document.body.scrollHeight, 24000);
      for (let y = 0; y < max; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
    });
    await new Promise(r => setTimeout(r, 1500));
  } catch {}
  await Promise.allSettled([...pending]);
  const html = await page.content();
  const rel = safePath(url);
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html);
  // screenshot
  const shotName = (rel.replace(/\/index\.html$/, '').replace(/[^\w.-]+/g, '_') || 'home') + '.png';
  try {
    await page.screenshot({ path: path.join(SHOTS, shotName), fullPage: true, captureBeyondViewport: true });
  } catch {}
  // links
  let links = [];
  try {
    links = await page.evaluate((h) => {
      const out = new Set();
      for (const a of document.querySelectorAll('a[href]')) {
        let href = a.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) continue;
        try {
          const u = new URL(href, location.href);
          if (u.hostname === h || u.hostname === 'www.' + h) out.add(u.pathname + (u.search || ''));
        } catch {}
      }
      return [...out];
    }, host);
  } catch {}
  await page.close();
  return { url, ok: true, links, rel, shot: shotName };
}

async function worker() {
  while (queue.length) {
    const url = queue.shift();
    if (state.done[url]) continue;
    const r = await crawlOne(url).catch(e => ({ url, ok: false, err: String(e).slice(0, 200) }));
    if (r.ok) {
      state.done[url] = { rel: r.rel, shot: r.shot, at: new Date().toISOString() };
      for (const l of r.links || []) {
        const abs = new URL(l, origin).href.replace(/#.*$/, '');
        if (!seen.has(abs)) { seen.add(abs); queue.push(abs); }
      }
    } else {
      state.failed[url] = r.err || 'load_failed';
    }
    saveState();
    console.log(`[${siteKey}] ${r.ok ? 'OK ' : 'ERR'} ${url} (queue ${queue.length})`);
  }
}

await Promise.all(Array.from({ length: CONC }, worker));
saveState();
console.log(JSON.stringify({ site: siteKey, pages: Object.keys(state.done).length, failed: Object.keys(state.failed).length, assets: Object.keys(state.assets).length, api: state.api.length }, null, 1));
await browser.disconnect();

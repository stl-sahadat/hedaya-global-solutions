// Page-by-page sweep. mode=local: local only. mode=compare: remote vs local text/title.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const [siteKey, localBase, modeArg, concArg] = process.argv.slice(2);
const mode = modeArg || 'local';
const CONC = Number(concArg || 3);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const state = JSON.parse(fs.readFileSync(path.join(ROOT, 'mirror', siteKey, '_crawl-state.json'), 'utf8'));
const routes = Object.keys(state.done).map(u => {
  const p = new URL(u);
  return p.pathname + (p.search || '');
});
const remoteOrigin = siteKey === 'hgs' ? 'https://hgspro.com' : 'https://careguidebd.com';

const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const browser = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });

async function measure(url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.setCacheEnabled(false);
  const errs = [], bad = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  page.on('response', r => { if (r.status() >= 400 && !r.url().includes('/cdn-cgi/') && !r.url().includes('_rsc=')) bad.push({ s: r.status(), u: r.url().slice(0, 140) }); });
  let status = 0;
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 40000 });
    status = resp ? resp.status() : 0;
  } catch (e) { errs.push('NAV:' + e.message.slice(0, 80)); }
  await new Promise(r => setTimeout(r, 2200));
  const info = await page.evaluate(() => {
    const text = (document.body.innerText || '').replace(/\s+/g, ' ').trim();
    return {
      title: document.title,
      textLen: text.length,
      textHash: [...text].reduce((h, c) => ((h * 31 + c.charCodeAt(0)) | 0), 0),
      h1: [...document.querySelectorAll('h1')].map(h => h.innerText.trim()).slice(0, 2),
      imgs: document.querySelectorAll('img').length,
      broken: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length
    };
  }).catch(e => ({ error: String(e) }));
  await page.close();
  return { url, status, ...info, errors: errs.slice(0, 4), bad: bad.slice(0, 6), badCount: bad.length };
}

const results = [];
let idx = 0;
async function worker() {
  while (idx < routes.length) {
    const r = routes[idx++];
    const localUrl = localBase.replace(/\/$/, '') + r;
    const local = await measure(localUrl).catch(e => ({ url: localUrl, error: String(e) }));
    let remote = null;
    if (mode === 'compare') {
      remote = await measure(remoteOrigin + r).catch(e => ({ url: remoteOrigin + r, error: String(e) }));
    }
    const row = { route: r, local, remote, ok: !local.error && local.status === 200 && (local.errors || []).length === 0 };
    if (mode === 'compare' && remote) row.same = remote.textHash === local.textHash && remote.title === local.title;
    results.push(row);
    console.log(`${row.ok ? 'OK ' : 'BAD'} ${r} text=${local.textLen} err=${(local.errors || []).length} bad=${local.badCount}${mode === 'compare' ? ' same=' + row.same : ''}`);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
results.sort((a, b) => a.route.localeCompare(b.route));
const out = path.join(ROOT, 'shots', 'verify', `sweep-${siteKey}-${mode}.json`);
fs.writeFileSync(out, JSON.stringify(results, null, 1));
const bad = results.filter(r => !r.ok);
const diff = results.filter(r => r.same === false);
console.log(JSON.stringify({ site: siteKey, mode, pages: results.length, bad: bad.length, diff: diff.length, out }, null, 1));
await browser.disconnect();

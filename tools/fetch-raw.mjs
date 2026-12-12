// Fetch pristine server HTML for every crawled route (no JS), saved under _server/.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const [siteKey, origin] = process.argv.slice(2);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'mirror', siteKey);
const state = JSON.parse(fs.readFileSync(path.join(OUT, '_crawl-state.json'), 'utf8'));
const urls = Object.keys(state.done);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function relFor(u) {
  const p = new URL(u).pathname;
  let r = p.replace(/^\/+/, '');
  if (!r || r.endsWith('/')) r += 'index.html';
  else if (!/\.[a-z0-9]{1,8}$/i.test(r)) r += '/index.html';
  return path.join('_server', r);
}

let n = 0;
for (const u of urls) {
  const dest = path.join(OUT, relFor(u));
  if (fs.existsSync(dest)) { n++; continue; }
  try {
    const res = await fetch(u, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow' });
    const html = await res.text();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, html);
    n++;
    console.log('raw', res.status, u);
  } catch (e) {
    console.log('ERR', u, e.message);
  }
}
console.log(JSON.stringify({ site: siteKey, raw: n }));

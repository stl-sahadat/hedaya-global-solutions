// Rebuild a crawl into a self-contained local site under build/<site>/.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const [siteKey, originArg, shimFlag] = process.argv.slice(2);
const origin = originArg || 'https://hgspro.com';
const host = new URL(origin).hostname;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'mirror', siteKey);
const DST = path.join(ROOT, 'build', siteKey);
const state = JSON.parse(fs.readFileSync(path.join(SRC, '_crawl-state.json'), 'utf8'));
const useShim = shimFlag !== 'noshim';

fs.rmSync(DST, { recursive: true, force: true });
fs.mkdirSync(DST, { recursive: true });

// ---------- asset URL -> local path ----------
const same = new Map();   // pathname+search -> /local
const cross = new Map();  // absolute url      -> /local
const imageMap = {};      // /_next/image?query -> /local
const rscMap = {};        // pathname -> /local
for (const [url, meta] of Object.entries(state.assets)) {
  const u = new URL(url);
  const local = '/' + meta.rel.split(path.sep).join('/');
  if (u.hostname === host || u.hostname === 'www.' + host) {
    if (u.search) same.set(u.pathname + u.search, local);
    if (u.pathname === '/_next/image') imageMap[u.pathname + u.search] = local;
    if (u.search.includes('_rsc=')) { if (!rscMap[u.pathname]) rscMap[u.pathname] = local; }
  } else {
    cross.set(url, local);
    if (u.hostname === 'www.' + host) cross.set(u.href, local);
  }
}

// ---------- copy raw tree ----------
const copy = (from, to) => {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name === '_server' || e.name === '_crawl-state.json') continue;
    const s = path.join(from, e.name), d = path.join(to, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); }
    else { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(s, d); }
  }
};
copy(SRC, DST);

// ---------- root files that are never linked from pages ----------
for (const f of ['robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'favicon.ico', 'favicon.svg', '404.html']) {
  const dest = path.join(DST, f);
  if (fs.existsSync(dest)) continue;
  try {
    const r = await fetch(f === '404.html' ? origin + '/this-page-does-not-exist-xyz' : origin + '/' + f, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) continue;
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  } catch {}
}
if (!fs.existsSync(path.join(DST, '404.html'))) {
  try {
    const r = await fetch(origin + '/this-page-does-not-exist-xyz', { headers: { 'user-agent': 'Mozilla/5.0' } });
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 500) fs.writeFileSync(path.join(DST, '404.html'), buf);
  } catch {}
}

// ---------- fetch referenced URLs that the crawl never requested ----------
const extFor = (ct, u) => {
  ct = (ct || '').split(';')[0].trim().toLowerCase();
  const m = { 'text/html': '.html', 'text/css': '.css', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/svg+xml': '.svg', 'image/x-icon': '.ico', 'image/avif': '.avif', 'image/gif': '.gif', 'font/woff2': '.woff2', 'font/woff': '.woff', 'application/json': '.json', 'text/plain': '.txt' };
  if (m[ct]) return m[ct];
  const p = new URL(u, origin).pathname; const e = p.match(/\.([a-z0-9]{1,8})$/i); return e ? '.' + e[1].toLowerCase() : '';
};
const serverDir0 = path.join(SRC, '_server');
const refs = new Set();
walk(serverDir0, (p, name) => {
  if (!name.endsWith('.html')) return;
  const t = fs.readFileSync(p, 'utf8');
  for (const m of t.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) refs.add(m[1].replace(/&amp;/g, '&'));
});
let fetched = 0;
for (const ref of refs) {
  if (same.has(ref)) continue;
  const clean = ref.split('?')[0];
  const localFile = path.join(DST, clean.replace(/^\/+/, ''));
  if (fs.existsSync(localFile)) continue;
  try {
    const r = await fetch(origin + ref, { headers: { 'user-agent': 'Mozilla/5.0', accept: '*/*' } });
    if (!r.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || '';
    const hash = [...ref].reduce((h, c) => ((h * 33 + c.charCodeAt(0)) | 0), 0).toString(16).replace('-', 'm');
    const rel = '__extra/' + hash + extFor(ct, ref);
    const d = path.join(DST, rel);
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.writeFileSync(d, buf);
    same.set(ref, '/' + rel);
    fetched++;
  } catch {}
}
console.error('extra fetched', fetched);

// ---------- URL rewriting ----------
const esc = s => s.replace(/&/g, '&amp;');
const dec = s => s.replace(/&amp;/g, '&');
const originVariants = [origin, origin.replace('https://', 'http://'), '//' + host, 'https://www.' + host, 'http://www.' + host];

function rewriteUrls(text) {
  let out = text;
  // longest first to avoid partial overlap
  const pairs = [];
  for (const [k, v] of same) pairs.push([k, v]);
  for (const [k, v] of cross) pairs.push([k, v]);
  pairs.sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of pairs) {
    if (out.includes(from)) out = out.split(from).join(to);
    const e = esc(from);
    if (e !== from && out.includes(e)) out = out.split(e).join(to);
  }
  // exact absolute URLs that had no query but point at a saved file
  for (const o of originVariants) {
    if (out.includes(o)) out = out.split(o).join('');
  }
  return out;
}

function rewriteCss(css) {
  let out = css;
  const pairs = [...cross.entries()].sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of pairs) if (out.includes(from)) out = out.split(from).join(to);
  for (const [from, to] of same) if (out.includes(from)) out = out.split(from).join(to);
  // root-relative urls stay as-is (structure preserved)
  // url(/_next/image...) is unlikely but map it
  out = out.replace(/\/_next\/image\?[^)'"\s]+/g, (m) => imageMap[dec(m)] || m);
  for (const o of originVariants) if (out.includes(o)) out = out.split(o).join('');
  return out;
}

function walk(dir, fn) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, fn); else fn(p, e.name);
  }
}

// CSS first
walk(DST, (p, name) => {
  if (!name.endsWith('.css')) return;
  const css = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, rewriteCss(css));
});

// JS: rewrite absolute origin strings only
walk(DST, (p, name) => {
  if (!name.endsWith('.js')) return;
  const js = fs.readFileSync(p, 'utf8');
  let out = js;
  // route the site's API client to the local API stub
  out = out.split('https://api.careguidebd.com').join('/__api');
  // Cloudflare Turnstile: swap the production site key for Cloudflare's documented
  // always-pass test key so the widget can issue tokens on 127.0.0.1.
  out = out.split('0x4AAAAAAFinm8a4FlURP7EB').join('1x00000000000000000000AA');
  // NOTE: site-origin strings inside JS are left intact: they are displayed as text
  // (e.g. the contact "Website hgspro.com" line) and are not used for local fetches.
  if (out !== js) fs.writeFileSync(p, out);
});

// ---------- HTML from pristine server responses ----------
let pages = 0;
const serverDir = path.join(SRC, '_server');
if (fs.existsSync(serverDir)) {
  walk(serverDir, (p) => {
    const rel = path.relative(serverDir, p);
    if (!rel.endsWith('.html')) return;
    // Byte-identical server HTML: React hydration compares this against the RSC
    // flight data embedded in <script> tags, so any attribute edit risks #418/#412.
    // Every same-origin URL is resolved by the local server instead (query/image maps).
    let html = fs.readFileSync(p, 'utf8');
    if (process.env.REWRITE_HTML === '1') {
      html = html.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/i)
        .map((seg, i) => (i % 2 === 1 ? seg : rewriteUrls(seg))).join('');
    }
    if (useShim && process.env.INJECT_SHIM === '1') {
      const shim = '<script src="/__local/shim.js" defer></script>';
      html = html.includes('</body>') ? html.replace('</body>', shim + '</body>') : html + shim;
    }
    const dest = path.join(DST, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, html);
    pages++;
  });
}

// ---------- query-variant pages (?page=N) ----------
const pageQueryMap = {};
const manifestPath = path.join(SRC, '_server-manifest.json');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const [u, rel] of Object.entries(manifest)) {
    const url = new URL(u);
    if (!url.search) continue;
    pageQueryMap[url.pathname + url.search] = '/' + rel;
  }
}

// ---------- local support files ----------
const localDir = path.join(DST, '__local');
fs.mkdirSync(localDir, { recursive: true });
if (useShim) {
  fs.writeFileSync(path.join(localDir, 'shim.js'), `(function(){
  if (window.__localShim) return; window.__localShim = 1;
  document.addEventListener('click', function(e){
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:|data:)/i.test(href)) return;
    var u; try { u = new URL(a.href); } catch(_) { return; }
    if (u.origin !== location.origin) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download')) return;
    e.preventDefault(); e.stopPropagation();
    location.assign(u.pathname + u.search + u.hash);
  }, true);
  var origFetch = window.fetch;
  window.fetch = function(input, init){
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (url.indexOf('/api/') === 0 || url.indexOf('/wp-json') === 0) {
        return Promise.resolve(new Response(JSON.stringify({ok:true, local:true}), {status:200, headers:{'content-type':'application/json'}}));
      }
    } catch(_) {}
    return origFetch.apply(this, arguments);
  };
})();`);
}
function sniffType(file, ct) {
  if (ct && ct !== 'application/octet-stream' && !ct.startsWith('binary/')) return ct;
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(64);
    const n = fs.readSync(fd, buf, 0, 64, 0);
    const b = buf.subarray(0, n);
    const hex = b.toString('hex');
    if (hex.startsWith('89504e47')) return 'image/png';
    if (hex.startsWith('ffd8ff')) return 'image/jpeg';
    if (b.subarray(0, 4).toString() === 'GIF8') return 'image/gif';
    if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
    if (b.subarray(0, 4).toString() === 'wOF2') return 'font/woff2';
    if (b.subarray(0, 4).toString() === 'wOFF') return 'font/woff';
    if (hex.startsWith('00000100')) return 'image/x-icon';
    if (hex.startsWith('1f8b')) return 'application/gzip';
    const head = b.toString('utf8');
    if (head.trimStart().startsWith('<svg')) return 'image/svg+xml';
    if (head.trimStart().startsWith('<?xml')) return 'application/xml';
    if (/^\s*<!doctype html/i.test(head) || /^\s*<html/i.test(head)) return 'text/html; charset=utf-8';
    if (head.trimStart().startsWith('{"') || head.trimStart().startsWith('[{')) return 'application/json';
    if (!b.includes(0)) {
      if (/\.css$/i.test(file)) return 'text/css; charset=utf-8';
      if (/\b(function|const |let |var |import |export |self\.|window\.|=>)/.test(head)) return 'text/javascript; charset=utf-8';
      return 'text/plain; charset=utf-8';
    }
  } catch {}
  finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  return ct || 'application/octet-stream';
}

const types = {};
for (const [url, meta] of Object.entries(state.assets)) {
  const key = '/' + meta.rel.split(path.sep).join('/');
  const abs = path.join(DST, meta.rel);
  types[key] = fs.existsSync(abs) ? sniffType(abs, meta.ct) : meta.ct;
}
for (const [k, v] of same) types[v] = types[v] || '';
fs.writeFileSync(path.join(localDir, 'types.json'), JSON.stringify(types));
const queryMap = {};
for (const [key, local] of same) {
  let meta = state.assets[origin + key];
  if (!meta) { const e = Object.entries(state.assets).find(([u]) => u.endsWith(key)); meta = e && e[1]; }
  queryMap[key] = { file: local, ct: meta ? meta.ct : '' };
}
fs.writeFileSync(path.join(localDir, 'query-map.json'), JSON.stringify(queryMap));
fs.writeFileSync(path.join(localDir, 'page-query-map.json'), JSON.stringify(pageQueryMap));
fs.writeFileSync(path.join(localDir, 'image-map.json'), JSON.stringify(imageMap));
fs.writeFileSync(path.join(localDir, 'rsc-map.json'), JSON.stringify(rscMap));
fs.writeFileSync(path.join(DST, '__local', 'site.json'), JSON.stringify({ host, origin, pages }, null, 1));

console.log(JSON.stringify({ site: siteKey, pages, assets: state.assets ? Object.keys(state.assets).length : 0, images: Object.keys(imageMap).length, rsc: Object.keys(rscMap).length, cross: cross.size, shim: useShim }, null, 1));

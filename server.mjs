// Local static host for a rebuilt mirror. Usage: node server.mjs <buildDir> <port>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [buildDirArg, portArg] = process.argv.slice(2);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.resolve(ROOT, buildDirArg || 'build/hgs');
const PORT = Number(portArg || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
  '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm',
  '.map': 'application/json'
};

const imageMap = readJson(path.join(BUILD, '__local', 'image-map.json'), {});
const rscMap = readJson(path.join(BUILD, '__local', 'rsc-map.json'), {});
const queryMap = readJson(path.join(BUILD, '__local', 'query-map.json'), {});
const typesMap = readJson(path.join(BUILD, '__local', 'types.json'), {});
const pageQueryMap = readJson(path.join(BUILD, '__local', 'page-query-map.json'), {});
function readJson(p, d) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } }

function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, rel));
  if (!p.startsWith(base)) return null;
  return p;
}

function send(res, file, status = 200, extra = {}) {
  const ext = path.extname(file).toLowerCase();
  const key = '/' + path.relative(BUILD, file).split(path.sep).join('/');
  const type = typesMap[key] || MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(file);
  const headers = {
    'content-type': type,
    'cache-control': ext === '.html' ? 'no-store' : (key.startsWith('/_next/static/') ? 'public, max-age=31536000, immutable' : 'no-cache'),
    ...extra
  };
  // Stream HTML progressively: Next.js streaming SSR expects the Suspense fallback
  // to reach the parser before the hidden resolved chunks, or React reports #418.
  const streamHtml = ext === '.html' && process.env.STREAM !== '0';
  if (!streamHtml) headers['content-length'] = stat.size;
  res.writeHead(status, headers);
  if (streamHtml) {
    const html = fs.readFileSync(file, 'utf8');
    const n = 16, size = Math.ceil(html.length / n);
    let i = 0;
    const tick = () => {
      if (i >= n) return res.end();
      res.write(html.slice(i * size, (i + 1) * size));
      i++;
      setTimeout(tick, 15);
    };
    return tick();
  }
  fs.createReadStream(file).pipe(res);
}

const SITE = readJson(path.join(BUILD, '__local', 'site.json'), {}).host || 'hgspro.com';
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

function readBody(req) {
  return new Promise((resolve) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 2e6) req.destroy(); });
    req.on('end', () => resolve(d));
    req.on('error', () => resolve(''));
  });
}
function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), 'access-control-allow-origin': '*' });
  res.end(body);
}
function logSubmission(kind, body) {
  const rec = { at: new Date().toISOString(), site: SITE, kind, body };
  fs.appendFileSync(path.join(DATA_DIR, 'submissions.jsonl'), JSON.stringify(rec) + '\n');
}

async function handleApi(req, res, pathname) {
  const raw = await readBody(req);
  let body = {};
  try { body = raw ? JSON.parse(raw) : {}; } catch { body = { raw }; }
  const p = pathname.replace(/\/$/, '');
  const method = req.method;
  if (method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }).end(); return; }
  if (method === 'POST' && (p === '/api/contact' || p === '/__api/contact')) {
    logSubmission('contact', body);
    return json(res, 200, { success: true, message: 'Thanks! Your message has been received. We will get back to you within one business day.' });
  }
  if (method === 'POST' && (p === '/api/newsletter' || p === '/__api/mailing')) {
    logSubmission('newsletter', body);
    return json(res, 200, { success: true, message: 'Subscribed!' });
  }
  if (method === 'POST' && p === '/__api/food-orders') {
    logSubmission('food-order', body);
    return json(res, 201, { success: true, orderId: 'LOCAL-' + Date.now(), message: 'Order submitted successfully!' });
  }
  if (method === 'POST' && p.startsWith('/__api/auth/')) {
    return json(res, 401, { success: false, message: 'This local replica is not connected to an authentication backend.', detail: 'auth_disabled_locally' });
  }
  if (method === 'GET' && p === '/__api/faq') return json(res, 200, { faqs: [] });
  if (method === 'GET' && p === '/__api/blog/sidebar') return json(res, 200, { blogs: [] });
  if (method === 'GET' && p === '/__api/food') return json(res, 200, { foods: [], items: [] });
  if (method === 'GET' && p === '/__api/food/categories') return json(res, 200, { categories: [] });
  return json(res, 404, { success: false, message: 'No local handler for ' + method + ' ' + pathname });
}

const server = http.createServer((req, res) => {
  const earlyUrl = (() => { try { return new URL(req.url, 'http://localhost'); } catch { return null; } })();
  if (earlyUrl && (earlyUrl.pathname.startsWith('/__api') || earlyUrl.pathname.startsWith('/api/'))) {
    handleApi(req, res, earlyUrl.pathname).catch(() => json(res, 500, { success: false }));
    return;
  }
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400).end(); return; }
  let pathname = decodeURIComponent(url.pathname);

  // Cloudflare-injected endpoints (RUM/speculation) are inert locally
  if (pathname.startsWith('/cdn-cgi/')) { res.writeHead(204).end(); return; }

  // paginated / filtered variants of a page captured during the crawl
  const pq = pageQueryMap[pathname + url.search];
  if (pq) {
    const f = safeJoin(BUILD, pq);
    if (f && fs.existsSync(f)) return send(res, f);
  }

  // exact URL (with query) captured during the crawl, e.g. /icon?<hash>
  const qm = queryMap[pathname + url.search];
  if (qm) {
    const f = safeJoin(BUILD, qm.file);
    if (f && fs.existsSync(f)) return send(res, f, 200, qm.ct ? { 'content-type': qm.ct } : {});
  }

  // Next image optimizer emulation
  if (pathname === '/_next/image') {
    const key = pathname + url.search;
    const mapped = imageMap[key];
    if (mapped) {
      const f = safeJoin(BUILD, mapped);
      if (f && fs.existsSync(f)) return send(res, f);
    }
    const src = url.searchParams.get('url');
    if (src) {
      const f = safeJoin(BUILD, decodeURIComponent(src));
      if (f && fs.existsSync(f)) return send(res, f);
    }
    res.writeHead(404).end('no image');
    return;
  }

  // RSC payload for client-side navigation
  // Captured RSC payloads are router-state prefetches, not full route trees; serving
  // them makes the client wait on an incomplete stream. Off by default: failed
  // prefetches make Next fall back to a normal full-page navigation, which works.
  const wantsRsc = req.headers['rsc'] === '1' || url.searchParams.has('_rsc');
  if (wantsRsc && process.env.SERVE_RSC !== '1') {
    // Fail prefetches fast: a hanging prefetch blocks the browser's per-host
    // connection pool. Next.js falls back to a full navigation on prefetch failure.
    res.writeHead(404, { 'content-type': 'text/x-component; charset=utf-8', 'content-length': 0, 'cache-control': 'no-store' });
    return res.end();
  }
  const isRsc = process.env.SERVE_RSC === '1' && wantsRsc;
  if (isRsc) {
    const mapped = rscMap[pathname] || rscMap[pathname.replace(/\/$/, '')] || rscMap[pathname + '/'];
    if (mapped) {
      const f = safeJoin(BUILD, mapped);
      if (f && fs.existsSync(f)) {
        return send(res, f, 200, { 'content-type': 'text/x-component; charset=utf-8', vary: 'RSC, Next-Router-State-Tree, Next-Router-Prefetch' });
      }
    }
  }

  let rel = pathname.replace(/^\/+/, '');
  if (rel === '') rel = 'index.html';
  let file = safeJoin(BUILD, rel);
  if (!file) { res.writeHead(403).end(); return; }

  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  } else if (!fs.existsSync(file) && !path.extname(file)) {
    const withIndex = path.join(file, 'index.html');
    if (fs.existsSync(withIndex)) file = withIndex;
    else if (fs.existsSync(file + '.html')) file = file + '.html';
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    const nf = path.join(BUILD, '404.html');
    if (fs.existsSync(nf)) return send(res, nf, 404);
    res.writeHead(404, { 'content-type': 'text/plain' }).end('404 ' + pathname);
    return;
  }
  send(res, file);
});

server.listen(PORT, () => {
  console.log(`serving ${BUILD} at http://localhost:${PORT}`);
});

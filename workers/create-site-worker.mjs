/**
 * Shared Cloudflare Worker handler for Hedaya Global Solutions & Care Guide BD replicas.
 * Mirrors the routing, query/image resolution, RSC fallback, and API stubs from server.mjs.
 */

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

function jsonResponse(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

async function handleApi(request, pathname) {
  const p = pathname.replace(/\/$/, '');
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  let body = {};
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    const raw = await request.text().catch(() => '');
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = { raw };
    }
  }

  if (method === 'POST' && (p === '/api/contact' || p === '/__api/contact')) {
    console.log(JSON.stringify({ event: 'contact_submission', body }));
    return jsonResponse(200, {
      success: true,
      message: 'Thanks! Your message has been received. We will get back to you within one business day.',
    });
  }

  if (method === 'POST' && (p === '/api/newsletter' || p === '/__api/mailing')) {
    console.log(JSON.stringify({ event: 'newsletter_submission', body }));
    return jsonResponse(200, { success: true, message: 'Subscribed!' });
  }

  if (method === 'POST' && p === '/__api/food-orders') {
    console.log(JSON.stringify({ event: 'food_order', body }));
    return jsonResponse(201, {
      success: true,
      orderId: 'CF-' + Date.now(),
      message: 'Order submitted successfully!',
    });
  }

  if (method === 'POST' && p.startsWith('/__api/auth/')) {
    return jsonResponse(401, {
      success: false,
      message: 'This replica is not connected to an authentication backend.',
      detail: 'auth_disabled',
    });
  }

  if (method === 'GET' && p === '/__api/faq') return jsonResponse(200, { faqs: [] });
  if (method === 'GET' && p === '/__api/blog/sidebar') return jsonResponse(200, { blogs: [] });
  if (method === 'GET' && p === '/__api/food') return jsonResponse(200, { foods: [], items: [] });
  if (method === 'GET' && p === '/__api/food/categories') return jsonResponse(200, { categories: [] });

  return jsonResponse(404, { success: false, message: `No handler for ${method} ${pathname}` });
}

async function fetchAsset(env, origin, assetPath, request, typesMap, overrideContentType, statusOverride) {
  const cleanPath = assetPath.startsWith('/') ? assetPath : '/' + assetPath;
  const assetUrl = new URL(cleanPath, origin);
  const res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: request.method === 'HEAD' ? 'HEAD' : 'GET' }));
  if (!res.ok && res.status !== 304 && !statusOverride) {
    return res;
  }

  const headers = new Headers(res.headers);
  const mappedType = overrideContentType || typesMap[cleanPath];
  if (mappedType) {
    headers.set('content-type', mappedType);
  }

  if (cleanPath.endsWith('.html') || headers.get('content-type')?.includes('text/html')) {
    headers.set('cache-control', 'no-store');
  } else if (cleanPath.startsWith('/_next/static/')) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  }

  return new Response(res.body, {
    status: statusOverride || res.status,
    headers,
  });
}

export function createSiteWorker({ imageMap = {}, queryMap = {}, pageQueryMap = {}, typesMap = {} }) {
  // Build fallback indexes for /_next/image so any requested width (w=384, 640, 828, etc.) resolves cleanly
  const imageByUrl = new Map();
  const imageByBaseUrl = new Map();
  for (const [k, v] of Object.entries(imageMap)) {
    try {
      const u = new URL(k, 'http://localhost');
      const inner = u.searchParams.get('url');
      if (inner) {
        if (!imageByUrl.has(inner)) imageByUrl.set(inner, v);
        const base = inner.split('?')[0];
        if (!imageByBaseUrl.has(base)) imageByBaseUrl.set(base, v);
      }
    } catch {
      // ignore malformed key
    }
  }

  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        return new Response('Bad Request', { status: 400 });
      }

      if (pathname.startsWith('/__api') || pathname.startsWith('/api/')) {
        return handleApi(request, pathname);
      }

      if (pathname.startsWith('/cdn-cgi/')) {
        return new Response(null, { status: 204 });
      }

      const fullKey = pathname + url.search;

      // 1. Paginated / filtered variants captured during crawl
      const pq = pageQueryMap[fullKey];
      if (pq) {
        const res = await fetchAsset(env, url.origin, pq, request, typesMap);
        if (res.ok) return res;
      }

      // 2. Exact URL with query captured during crawl
      const qm = queryMap[fullKey];
      if (qm) {
        const res = await fetchAsset(env, url.origin, qm.file, request, typesMap, qm.ct);
        if (res.ok) return res;
      }

      // 3. Next.js image optimizer emulation (exact -> any width -> base URL -> local/remote fallback)
      if (pathname === '/_next/image') {
        const src = url.searchParams.get('url') || '';
        const mapped =
          imageMap[fullKey] ||
          imageByUrl.get(src) ||
          imageByBaseUrl.get(src.split('?')[0]);
        if (mapped) {
          const res = await fetchAsset(env, url.origin, mapped, request, typesMap);
          if (res.ok) return res;
        }
        if (src) {
          try {
            const decoded = decodeURIComponent(src);
            if (decoded.startsWith('/')) {
              const res = await fetchAsset(env, url.origin, decoded, request, typesMap);
              if (res.ok) return res;
            } else if (decoded.startsWith('https://')) {
              const extRes = await fetch(decoded, { cf: { cacheEverything: true } });
              if (extRes.ok) return extRes;
            }
          } catch {
            // ignore malformed src
          }
        }
        return new Response('no image', { status: 404 });
      }

      // 4. Fast-fail uncaptured RSC prefetches so Next.js falls back to full navigation
      const wantsRsc = request.headers.get('rsc') === '1' || url.searchParams.has('_rsc');
      if (wantsRsc) {
        return new Response(null, {
          status: 404,
          headers: {
            'content-type': 'text/x-component; charset=utf-8',
            'cache-control': 'no-store',
          },
        });
      }

      // 5. Direct static asset / clean URL resolution
      const candidates = [];
      if (pathname === '/') {
        candidates.push('/index.html');
      } else {
        candidates.push(pathname);
        if (!pathname.endsWith('/')) {
          const noSlash = pathname;
          candidates.push(`${noSlash}/index.html`);
          if (!noSlash.split('/').pop()?.includes('.')) {
            candidates.push(`${noSlash}.html`);
          }
        } else {
          candidates.push(`${pathname}index.html`);
        }
      }

      for (const candidate of candidates) {
        const res = await fetchAsset(env, url.origin, candidate, request, typesMap);
        if (res.ok || res.status === 304) {
          return res;
        }
      }

      // 6. Custom 404.html fallback
      const notFoundRes = await fetchAsset(env, url.origin, '/404.html', request, typesMap, 'text/html; charset=utf-8', 404);
      if (notFoundRes.status === 404 && notFoundRes.body) {
        return notFoundRes;
      }

      return new Response(`404 ${pathname}`, {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    },
  };
}

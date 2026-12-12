# Deployment Guide

## Platform Overview

- **Source Control:** GitHub (`stl-sahadat/hedaya-global-solutions`)
- **Production Hosting:** Cloudflare Pages (`hedaya-global-solutions.pages.dev`)
- **Build Output:** `build/hgs` (no remote build step required; prebuilt static output + `_worker.js`)

---

## Deploying to Cloudflare Pages

### CLI Deployment
```bash
npx wrangler pages deploy ./build/hgs --project-name=hedaya-global-solutions
```

### GitHub Integration Settings (if connected in Cloudflare Dashboard)
- **Production branch:** `main`
- **Build command:** *(leave empty)*
- **Build output directory:** `build/hgs`

---

## Caching & Routing Rules

- HTML documents: `Cache-Control: no-store`
- `_next/static/*` chunks: `Cache-Control: public, max-age=31536000, immutable`
- `/cdn-cgi/*`: Returns `204 No Content` locally/at edge when intercepted

---

## Post-Deployment Verification Checklist

1. `GET /` returns `200 text/html; charset=utf-8`
2. `GET /about` returns `200 text/html; charset=utf-8`
3. `GET /manifest.webmanifest` returns `200 application/manifest+json`
4. `GET /_next/image?url=...&w=640&q=75` returns `200 image/webp`
5. `POST /api/contact` returns `200 {"success":true,...}`

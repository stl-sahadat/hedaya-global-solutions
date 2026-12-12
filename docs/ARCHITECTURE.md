# Architecture Specification

## System Topology

```
Client Browser
   |
   v
Cloudflare Pages Edge Network
   |
   +--> build/hgs/_worker.js (workers/create-site-worker.mjs)
           |-- /api/* or /__api/*   --> JSON API responses + structured logs
           |-- /_next/image         --> imageMap (exact -> widthless -> base URL -> fetch)
           |-- queryMap / pageQuery --> resolved static asset via env.ASSETS
           |-- rsc=1 / _rsc         --> 404 fast-fail (triggers full navigation fallback)
           |-- Clean URLs           --> index.html / .html / 404.html via env.ASSETS
```

---

## Frontend & Edge Subsystems

### 1. Static Presentation Layer (`build/hgs/`)
- Built from Next.js App Router with React 19 and Turbopack chunks.
- Includes 3D Spline hero canvas and 54 prerendered routes.
- All `_next/static/` assets are served with `Cache-Control: public, max-age=31536000, immutable`.

### 2. Edge Routing Layer (`build/hgs/_worker.js`)
- Wraps `workers/create-site-worker.mjs` with pre-bundled JSON lookup tables from `build/hgs/__local/`.
- Handles extensionless files and MIME overrides via `types.json`.
- Serves `/manifest.webmanifest` from `manifest.webmanifest/index.html` with `application/manifest+json`.

### 3. Local Development Server (`server.mjs`)
- Zero-dependency Node.js HTTP server (`node >= 20`).
- Streams HTML in 16 chunks (15 ms interval) to match original Next.js Suspense streaming.

---

## Technology Stack Matrix

| Layer | Technology |
|---|---|
| Frontend | Next.js App Router, React 19, Tailwind CSS, Spline 3D |
| Edge Hosting | Cloudflare Pages + `_worker.js` |
| Local Runtime | Node.js ESM (`server.mjs`) |
| Verification | Puppeteer CDP (`tools/sweep.mjs`) |

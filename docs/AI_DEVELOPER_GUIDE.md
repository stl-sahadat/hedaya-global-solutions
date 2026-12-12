# AI Developer Guide

## Principal Stakeholder Profile

- **Name:** Md Sahadat Hossain
- **GitHub Username:** `stl-sahadat`
- **Preferred Address:** Sahadat vai or Sir
- **Communication Languages:** English and Bengali (respond in Bengali when addressed in Bengali)

---

## Constitutional Rules

1. **Zero-Emoji Policy:** Never place emojis in UI copy, headings, code comments, or documentation.
2. **Targeted Code Reading:** Locate symbols with `rg`/`grep` and inspect minimal line ranges before editing.
3. **Preserve Build Integrity:** Do not rewrite `build/hgs/**/*.html` inline RSC flight payloads manually; length-framed flight chunks will break React hydration if altered without framing recalculation.
4. **Contributor Attribution:** Always credit **Md Sahadat Hossain (`stl-sahadat`)** as project owner and contributor.

---

## Architectural Map

| Path | Responsibility |
|---|---|
| `build/hgs/` | Static Next.js App Router output (1,372 files, 54 routes) |
| `build/hgs/_worker.js` | Cloudflare Pages worker entrypoint |
| `build/hgs/__local/` | JSON resolution maps (`image-map`, `query-map`, `page-query-map`, `types`) |
| `workers/create-site-worker.mjs` | Shared Cloudflare Worker request router and API handler |
| `server.mjs` | Local Node.js HTTP server with chunked HTML streaming |
| `tools/` | Crawl, rebuild, and verification utilities |

---

## High-Frequency Workflows

### Updating Edge Routing or API Behavior
1. Edit `workers/create-site-worker.mjs`.
2. Test locally or run `npx wrangler pages deploy ./build/hgs --project-name=hedaya-global-solutions`.
3. Verify `GET /`, `GET /about`, `GET /manifest.webmanifest`, `/_next/image?...`, and `POST /api/contact`.

### Fresh Session Checklist for AI Collaborators
1. Read `README.md` and this file first.
2. Inspect `workers/create-site-worker.mjs` before modifying routing.
3. Never commit `mirror/`, `shots/`, or `node_modules/` directories.

# Reverse-engineering report — hgspro.com & careguidebd.com

তারিখ: ২০২৬-১২-১২ · ওয়ার্কস্পেস: `Hedaya agensy site rea` · পদ্ধতি: REA (v7.0.0) + headless Chrome CDP + Puppeteer crawler

---

## 1. Target identification (observed)

| | hgspro.com | careguidebd.com |
|---|---|---|
| Server | Cloudflare (`server: cloudflare`, `cf-ray`) | Cloudflare + Caddy (`via: 1.1 Caddy`) |
| Framework | Next.js App Router, Turbopack chunks, React 19 | Next.js App Router, Turbopack chunks, React 19 |
| Rendering | SSR + streaming (Suspense boundaries) | SSR + streaming, `x-nextjs-prerender: 1` |
| CSS | 1 bundled CSS (`/_next/static/chunks/1bgon1sx49iw2.css`) | theme.css + tailwind.css + bootstrap-icons + font-faces + 4 Next CSS |
| 3D | Spline (`prod.spline.design`, `unpkg` runtime) | — |
| Forms | `/api/contact`, `/api/newsletter` | `https://api.careguidebd.com` (`/contact/`, `/mailing`, `/food-orders`, `/auth/*`) + Cloudflare Turnstile |
| Sitemap | 54 URLs | 43 URLs (crawl discovered 67 routes) |

REA Evidence (session-local IDs):
- `ev_b1226b2f…` — `inspect_web_page` on https://hgspro.com/ (DOM 2318 nodes, 29 scripts, 27 resources)
- `ev_ed737fcc…` — `analyze_web_bundle` on hgspro.com (18 scripts analyzed, 2 routes, 3 endpoint candidates, 8 inferences)
- `ev_f1f03670…` — `capture_web_screenshot` (1440×900 viewport, PNG 984,505 bytes)

---

## 2. Method

1. **Route discovery** — `sitemap.xml` + `robots.txt` + iterative in-page link discovery from rendered DOM.
2. **Full capture** — headless Chrome (CDP 9333) per route: rendered DOM, every network response (HTML/CSS/JS/fonts/images/JSON/RSC), full-page screenshot, console + failed-request log.
3. **Pristine server HTML** — second pass with JavaScript disabled to capture the exact bytes a browser receives (needed because the sites stream Suspense fallbacks).
4. **Rebuild** — copy the captured tree, resolve query-variant assets (`?v=`, `?_rsc=`, `/_next/image`), add local API stubs, keep HTML byte-identical for hydration fidelity.
5. **Verification** — per-page remote↔local render: title, full body text hash, console/page errors, failed requests, broken images.

---

## 3. Route inventory

### hgspro.com — 54 routes (all 200, all verified)

```
/  /about  /services  /portfolio  /process  /mvp-cost-calculator  /carexport-os
/team  /careers  /blog  /contact  /privacy  /terms
/services/{custom-software, web-development, mobile-development, erp-development,
           saas-development, ai-development, cloud-devops, ui-ux-design, qa-testing,
           it-consulting, maintenance-support}
/portfolio/{car-export-os, miya-group-bd, mgb-holdings, mgb-travels, mgb-it-solutions,
            mgb-consultancy, mgb-visa-system, mgb-automation, mgb-pipeline, mgb-payments,
            mgb-shopping}
/blog/{21 posts incl. why-we-chose-nextjs-15, row-level-security-in-production, q1-2026-quarterly-update}
```

### careguidebd.com — 67 routes (all 200, all verified)

```
/  /about/  /service/  /team/  /nusrat-shova/  /contact/  /career/  /blog/  /faq/
/testimonial/  /privacy-policy/  /terms-and-conditions/  /disclaimer/
/food-menu/  /login/  /register/  /forgot-password/
/service/{web-development, digital-marketing, back-office-support, image-video-editing, seo}/
/career/{23 job pages}/
/blog/{31 posts}/  + /blog/?page=2..4 (query variants)
```

---

## 4. Asset inventory

| | hgs | care |
|---|---|---|
| Total files in build | 1,372 | 1,621 |
| Build size | 31 MB | 42 MB |
| HTML pages | 56 | 74 |
| `_next` chunks/media | 59 | 50 |
| Images/fonts | 88 | 78 |
| RSC payloads captured | 37 | 29 |
| Query-variant assets | 1,325 mapped | 1,608 mapped |
| Cross-origin assets mirrored | 10 | 112 |

---

## 5. API contracts (observed from bundles)

### HGS
```http
POST /api/contact      {"name","email","company","service_interest","message"}
  → 200 {"success":true,"message":"..."}     # client checks .success, shows .message
POST /api/newsletter   {"email"}
  → 200 {"success":true}
```

### Care Guide (base `https://api.careguidebd.com`, header `X-API-Key: …`)
```http
POST /contact/         {name,email,phone,preferredCallTime,helpWith,message}
POST /mailing          {email}
POST /food-orders      {name,ext,department,items[]}   (auth)
GET  /faq              → {faqs:[…]}
GET  /blog/sidebar     → {blogs:[…]}
POST /auth/login|register|forgot-password
POST /auth/google
```

Local mapping: `https://api.careguidebd.com` → `/__api` (JS-level rewrite), handlers in `server.mjs`; writes appended to `data/submissions.jsonl`.

---

## 6. Local adaptations (deliberate, documented)

| Adaptation | Reason |
|---|---|
| Streaming HTML (16 chunks, 15 ms apart) | Next.js streaming SSR; delivering the whole file at once makes React report #418 hydration mismatch |
| HTML kept byte-identical (no attribute rewriting) | RSC flight data is length-framed; editing inline flight data breaks the stream (#412 "Connection closed") |
| `/_next/image` + `?v=` resolved server-side | keeps HTML pristine while all assets stay local |
| Turnstile production key → `1x00000000000000000000AA` | Cloudflare's always-pass test key; production key cannot mint tokens on 127.0.0.1 |
| `/cdn-cgi/*` → 204 | Cloudflare RUM/speculation endpoints are inert locally |
| RSC prefetch answered 404 | captured payloads are router-state prefetches, not full route trees; a fast failure makes Next fall back to full navigation instead of hanging the connection pool |
| API stubs | no backend exists locally; forms still demonstrate full UI flow |

---

## 7. Verification results

`tools/sweep.mjs` (mode `compare`) — every route loaded remotely and locally, 1440×900, cache disabled:

| Site | Routes | HTTP 200 | Console/page errors | Title+text identical |
|---|---|---|---|---|
| hgspro.com | 54 | 54 | **0** | **54 / 54** |
| careguidebd.com | 67 | 67 | **0** | 65 / 67 |

Remaining 2 differences are third-party widget text only:
- `/login/` — Turnstile status line ("Running security check…" vs "Sign In" once the test key passes instantly).
- `/food-menu/` — Google One Tap button label localized by Google (bn vs en).

Reports: `shots/verify/sweep-hgs-compare.json`, `shots/verify/sweep-care-compare.json`.

Interactive checks performed:
- HGS contact form → success state + stored submission ✅
- HGS newsletter → success ✅
- Care newsletter (with Turnstile test key, focus-triggered) → success + stored ✅
- Care contact API stub → success + stored ✅
- Client navigation (click nav links) → correct URL + content, no errors ✅

---

## 8. Unknowns / not covered

- `/dashboard/` and `/api/` are disallowed by careguidebd.com/robots.txt and are not part of the public site.
- No server-side database, auth, payment or email delivery exists locally (stubs only).
- Analytics (GTM, Clarity, FB Pixel) and Spline 3D runtime still fetch from their CDNs when online.
- Some Cloudinary images keep absolute URLs in HTML to preserve hydration; local copies exist but are only used if the HTML is rewritten (opt-in `REWRITE_HTML=1`).
- Google/Facebook widget language can vary with the visitor's geo/locale.

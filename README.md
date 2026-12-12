# Hedaya Global Solutions

Full reverse-engineered web application and Cloudflare Pages edge runtime for **Hedaya Global Solutions** (`hgspro.com`), structured under the NI10 modular specification standard.

---

## Executive Summary

This repository contains the complete 54-route Next.js App Router production build of Hedaya Global Solutions (`build/hgs/`), a standalone Node.js local runtime (`server.mjs`), and a Cloudflare Pages edge worker (`build/hgs/_worker.js`) that handles clean-URL resolution, `/_next/image` optimization mapping, query-variant assets, React Server Component (RSC) prefetch fallbacks, and contact/newsletter API endpoints.

---

## Technical Documentation Index

| Document | Responsibility |
|---|---|
| [docs/AI_DEVELOPER_GUIDE.md](docs/AI_DEVELOPER_GUIDE.md) | Principal stakeholder profile, rules, architectural map, and AI onboarding |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System topology, edge routing, asset resolution, and stack matrix |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | JSON mapping tables, form submission schemas, and persistence model |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | GitHub integration, Cloudflare Pages deployment, and verification |
| [docs/SECURITY_SPECS.md](docs/SECURITY_SPECS.md) | Origin boundaries, CORS policy, input limits, and privacy posture |

---

## Key Architectural Highlights

- **54 Verified Routes:** Home, About, Services (11 subpages), Portfolio (11 case studies), Process, MVP Cost Calculator, CarExport OS, Team, Careers, Blog (21 articles), Contact, Privacy, and Terms.
- **Zero-Dependency Runtime:** Both local (`server.mjs`) and edge (`build/hgs/_worker.js`) runtimes operate without external npm dependencies.
- **Responsive Image Resolution:** `/_next/image` requests at any viewport width (`w=384`, `w=640`, `w=750`, etc.) automatically resolve to cached local `.webp` assets via `__local/image-map.json` with base-URL fallback.
- **Edge-Ready Cloudflare Pages:** Preconfigured with `_worker.js` and `wrangler.hgs.jsonc` for instant deployment.

---

## Repository Directory Tree

```
hedaya-global-solutions/
|-- README.md
|-- REPORT.md
|-- package.json
|-- server.mjs
|-- start.mjs
|-- wrangler.hgs.jsonc
|-- .gitignore
|-- docs/
|   |-- AI_DEVELOPER_GUIDE.md
|   |-- ARCHITECTURE.md
|   |-- DATABASE_SCHEMA.md
|   |-- DEPLOYMENT_GUIDE.md
|   |-- SECURITY_SPECS.md
|-- workers/
|   |-- create-site-worker.mjs
|   |-- hgs-worker.mjs
|-- build/
|   |-- hgs/
|       |-- _worker.js
|       |-- _next/
|       |-- __local/
|       |-- index.html
|-- tools/
|-- seeds/
|-- data/
```

---

## Quick Start

### Prerequisites
- Node.js `>= 20`
- Wrangler CLI (for Cloudflare Pages / Workers deployment)

### Local Development
```bash
npm run hgs
# Serves build/hgs at http://127.0.0.1:4173
```

### Cloudflare Pages Deployment
```bash
npx wrangler pages deploy ./build/hgs --project-name=hedaya-global-solutions
```

---

## Deployment Overview

- **GitHub Repository:** `stl-sahadat/hedaya-global-solutions`
- **Cloudflare Pages Project:** `hedaya-global-solutions`
- **Build Output Directory:** `build/hgs`
- **Edge Worker Entry:** `build/hgs/_worker.js`

---

## Contributors & Ownership

- **Md Sahadat Hossain** (`@stl-sahadat`) - Project Owner, Maintainer & Lead Contributor

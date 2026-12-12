# Database & Data Schema Specification

## Storage Layer Hierarchy

1. **Static Lookup Maps (`build/hgs/__local/*.json`):**
   Read-only JSON indexes bundled into the edge worker at deploy time.
2. **Local Form Log (`data/submissions.jsonl`):**
   Append-only JSON Lines log used by `server.mjs` during local runs.
3. **Edge Telemetry (`console.log`):**
   Structured JSON logs emitted by `_worker.js` on Cloudflare Pages for `/api/contact` and `/api/newsletter`.

---

## Entity & Map Schemas

### Image Map (`build/hgs/__local/image-map.json`)
```json
{
  "/_next/image?url=%2Fasset%2Flogo%2Fhedaya-global-solutions.jpg&w=48&q=75": "/_next/image__3b6322bd2b.webp"
}
```

### Query Map (`build/hgs/__local/query-map.json`)
```json
{
  "/?_rsc=1RpmAqYJEMFF4n7A": {
    "file": "/index.html__1dd05cefe6",
    "ct": "text/x-component"
  }
}
```

### Contact Form Submission (`POST /api/contact`)
```json
{
  "name": "string",
  "email": "string",
  "company": "string",
  "service_interest": "string",
  "message": "string"
}
```

### Newsletter Subscription (`POST /api/newsletter`)
```json
{
  "email": "string"
}
```

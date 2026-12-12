# Security Specifications

## Path Traversal & Asset Isolation

- `server.mjs` validates all resolved paths with `path.normalize` and enforces prefix containment within `build/hgs`.
- `build/hgs/_worker.js` delegates static reads exclusively to Cloudflare Pages `env.ASSETS.fetch(...)`, preventing arbitrary host filesystem access.

---

## API & Input Boundaries

- Request bodies in `server.mjs` are capped at `2 MB` (`2e6` bytes).
- Malformed JSON payloads fall back safely without throwing unhandled exceptions.
- CORS headers (`Access-Control-Allow-Origin: *`) are scoped to `/api/*` and `/__api/*` JSON handlers.

---

## Authentication & Secret Posture

- Hedaya Global Solutions is a public marketing and agency showcase site with no user authentication endpoints or stored credentials.
- No API keys, OAuth secrets, or `.env` credentials are committed to the repository.
